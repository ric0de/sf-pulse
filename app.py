from flask import Flask, jsonify, request
from flask_cors import CORS
from google.cloud import bigquery
from datetime import datetime
from dateutil import parser as date_parser
import hashlib, json

app = Flask(__name__)
CORS(app)

client = bigquery.Client.from_service_account_json('interview-credentials.json')

TABLE = '`bigquery-public-data.san_francisco_311.311_service_requests`'


def run_query(query, params):
    """Run a BigQuery query with caching based on query + params hash."""
    cache_key = hashlib.md5(
        (query + json.dumps([(p.name, p.value) for p in params], sort_keys=True)).encode()
    ).hexdigest()
    cached = _query_cache.get(cache_key)
    if cached is not None:
        return cached
    job_config = bigquery.QueryJobConfig(query_parameters=params)
    rows = list(client.query(query, job_config=job_config).result())
    _query_cache[cache_key] = rows
    # Cap cache size at 50 entries
    if len(_query_cache) > 50:
        oldest = next(iter(_query_cache))
        del _query_cache[oldest]
    return rows

_query_cache = {}


def validate_dates(start_date, end_date):
    """Validate and return parsed dates, or raise ValueError."""
    if not start_date or not end_date:
        return None, 'start_date and end_date are required'
    try:
        date_parser.parse(start_date)
        date_parser.parse(end_date)
    except ValueError:
        return None, 'Invalid date format. Use YYYY-MM-DD'
    return True, None


def date_params(start_date, end_date):
    """Return standard BigQuery date parameters."""
    return [
        bigquery.ScalarQueryParameter('start', 'STRING', start_date),
        bigquery.ScalarQueryParameter('end', 'STRING', end_date),
    ]


@app.route('/')
def index():
    return jsonify({
        'message': 'SF 311 Service Requests API',
        'endpoints': [
            'GET /api/health',
            'GET /api/categories',
            'GET /api/complaints?start_date=&end_date=&category=&granularity=week',
            'GET /api/districts?start_date=&end_date=',
            'GET /api/composition?start_date=&end_date=&granularity=week&top_n=5',
        ]
    })


@app.route('/api/health')
def health():
    """Test BigQuery connection."""
    try:
        query = f'SELECT COUNT(*) as total FROM {TABLE}'
        rows = client.query(query).result()
        for row in rows:
            return jsonify({'status': 'ok', 'total_requests': row.total})
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500


@app.route('/api/categories')
def categories():
    """Return distinct complaint categories for filter dropdowns."""
    query = f"""
        SELECT DISTINCT category
        FROM {TABLE}
        WHERE category IS NOT NULL AND category != ''
        ORDER BY category
    """
    rows = client.query(query).result()
    return jsonify({'categories': [row.category for row in rows]})


@app.route('/api/complaints')
def complaints():
    """
    Complaint timeline grouped by time period.

    Query params:
        start_date  (required) – YYYY-MM-DD
        end_date    (required) – YYYY-MM-DD
        category    (optional) – exact category name
        granularity (optional) – day | week | month  (default: week)
    """
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    category = request.args.get('category')
    granularity = request.args.get('granularity', 'week').upper()

    valid, err = validate_dates(start_date, end_date)
    if not valid:
        return jsonify({'error': err}), 400

    if granularity not in ('DAY', 'WEEK', 'MONTH'):
        return jsonify({'error': 'granularity must be day, week, or month'}), 400

    category_clause = ''
    params = date_params(start_date, end_date)
    if category:
        category_clause = 'AND category = @category'
        params.append(bigquery.ScalarQueryParameter('category', 'STRING', category))

    query = f"""
        SELECT
            TIMESTAMP_TRUNC(created_date, {granularity}) AS period,
            COUNT(*) AS count
        FROM {TABLE}
        WHERE created_date >= TIMESTAMP(@start)
          AND created_date < TIMESTAMP(@end)
          {category_clause}
        GROUP BY period
        ORDER BY period
    """

    rows = run_query(query, params)

    data = []
    total = 0
    for row in rows:
        count = row.count
        total += count
        data.append({
            'period': row.period.isoformat(),
            'count': count,
        })

    return jsonify({
        'data': data,
        'meta': {
            'start_date': start_date,
            'end_date': end_date,
            'granularity': granularity.lower(),
            'category': category,
            'total': total,
        }
    })


@app.route('/api/districts')
def districts():
    """
    District scorecard: ranks supervisor districts by volume, resolution rate,
    and median response time.

    The "distinguishing category" is the top category excluding
    Street and Sidewalk Cleaning, which dominates every district uniformly.

    Query params:
        start_date (required) – YYYY-MM-DD
        end_date   (required) – YYYY-MM-DD
    """
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')

    valid, err = validate_dates(start_date, end_date)
    if not valid:
        return jsonify({'error': err}), 400

    params = date_params(start_date, end_date)

    query = f"""
        WITH base AS (
            SELECT
                supervisor_district,
                category,
                status,
                TIMESTAMP_DIFF(closed_date, created_date, HOUR) AS resolution_hours
            FROM {TABLE}
            WHERE created_date >= TIMESTAMP(@start)
              AND created_date < TIMESTAMP(@end)
              AND supervisor_district IS NOT NULL
        ),
        district_stats AS (
            SELECT
                supervisor_district                             AS district,
                COUNT(*)                                        AS total_requests,
                COUNTIF(status = 'Closed')                      AS resolved_count,
                SAFE_DIVIDE(COUNTIF(status = 'Closed'), COUNT(*)) AS resolution_rate,
                APPROX_QUANTILES(
                    IF(status = 'Closed', resolution_hours, NULL),
                    100 IGNORE NULLS
                )[OFFSET(50)]                                   AS median_resolution_hours
            FROM base
            GROUP BY supervisor_district
        ),
        top_cats AS (
            SELECT
                supervisor_district AS district,
                category,
                COUNT(*) AS cat_count,
                ROW_NUMBER() OVER (PARTITION BY supervisor_district ORDER BY COUNT(*) DESC) AS rn
            FROM base
            WHERE category IS NOT NULL
              AND category != ''
              AND category != 'Street and Sidewalk Cleaning'
            GROUP BY supervisor_district, category
        )
        SELECT
            d.*,
            tc.category,
            tc.cat_count,
            tc.rn
        FROM district_stats d
        LEFT JOIN top_cats tc ON d.district = tc.district AND tc.rn <= 3
        ORDER BY d.total_requests DESC, d.district, tc.rn
    """

    rows = run_query(query, params)

    # Group top categories per district
    district_map = {}
    for row in rows:
        dist = row.district
        if dist not in district_map:
            district_map[dist] = {
                'district': dist,
                'total_requests': row.total_requests,
                'resolved_count': row.resolved_count,
                'resolution_rate': round(row.resolution_rate, 3) if row.resolution_rate else 0,
                'median_resolution_hours': row.median_resolution_hours,
                'top_issues': [],
            }
        if row.category and row.cat_count:
            district_map[dist]['top_issues'].append({
                'category': row.category,
                'count': row.cat_count,
            })

    # Filter top_issues: only keep categories within 50% of the top one's count
    data = []
    for dist in district_map.values():
        issues = dist['top_issues']
        if issues:
            top_count = issues[0]['count']
            dist['top_issues'] = [
                iss for iss in issues
                if iss['count'] >= top_count * 0.5
            ]
            # Keep the top one as distinguishing_category for backward compatibility
            dist['distinguishing_category'] = issues[0]['category']
            dist['distinguishing_category_count'] = issues[0]['count']
        else:
            dist['distinguishing_category'] = None
            dist['distinguishing_category_count'] = None
        data.append(dist)

    # Sort by total_requests descending
    data.sort(key=lambda d: d['total_requests'], reverse=True)

    return jsonify({
        'data': data,
        'meta': {
            'start_date': start_date,
            'end_date': end_date,
            'total_districts': len(data),
        }
    })


@app.route('/api/composition')
def composition():
    """
    Complaint composition over time: shows how the mix of complaint categories
    shifts across time periods. Returns the top N categories by volume, with
    everything else grouped as "Other".

    Similar to Rise's "Spending Mix" view from Ascend/Scan.

    Query params:
        start_date  (required) – YYYY-MM-DD
        end_date    (required) – YYYY-MM-DD
        granularity (optional) – day | week | month  (default: week)
        top_n       (optional) – number of top categories to show (default: 5)
    """
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    granularity = request.args.get('granularity', 'week').upper()
    top_n = request.args.get('top_n', '5')

    valid, err = validate_dates(start_date, end_date)
    if not valid:
        return jsonify({'error': err}), 400

    if granularity not in ('DAY', 'WEEK', 'MONTH'):
        return jsonify({'error': 'granularity must be day, week, or month'}), 400

    try:
        top_n = int(top_n)
        top_n = max(1, min(top_n, 10))
    except ValueError:
        top_n = 5

    params = date_params(start_date, end_date)
    params.append(bigquery.ScalarQueryParameter('top_n', 'INT64', top_n))

    query = f"""
        WITH filtered AS (
            SELECT
                TIMESTAMP_TRUNC(created_date, {granularity}) AS period,
                category
            FROM {TABLE}
            WHERE created_date >= TIMESTAMP(@start)
              AND created_date < TIMESTAMP(@end)
              AND category IS NOT NULL
              AND category != ''
        ),
        top_categories AS (
            SELECT category
            FROM filtered
            GROUP BY category
            ORDER BY COUNT(*) DESC
            LIMIT @top_n
        ),
        labeled AS (
            SELECT
                period,
                CASE
                    WHEN category IN (SELECT category FROM top_categories) THEN category
                    ELSE 'Other'
                END AS category
            FROM filtered
        )
        SELECT
            period,
            category,
            COUNT(*) AS count
        FROM labeled
        GROUP BY period, category
        ORDER BY period, count DESC
    """

    rows = run_query(query, params)

    # Build structured response: list of periods, each w/ category breakdown
    periods = {}
    all_categories = set()
    for row in rows:
        p = row.period.isoformat()
        if p not in periods:
            periods[p] = {}
        periods[p][row.category] = row.count
        all_categories.add(row.category)

    # Sort categories: top N by total volume, then "Other" last
    cat_totals = {}
    for p_data in periods.values():
        for cat, count in p_data.items():
            cat_totals[cat] = cat_totals.get(cat, 0) + count

    sorted_cats = sorted(
        [c for c in all_categories if c != 'Other'],
        key=lambda c: cat_totals.get(c, 0),
        reverse=True
    )
    if 'Other' in all_categories:
        sorted_cats.append('Other')

    data = []
    for period in sorted(periods.keys()):
        entry = {'period': period}
        for cat in sorted_cats:
            entry[cat] = periods[period].get(cat, 0)
        data.append(entry)

    return jsonify({
        'data': data,
        'categories': sorted_cats,
        'meta': {
            'start_date': start_date,
            'end_date': end_date,
            'granularity': granularity.lower(),
            'top_n': top_n,
        }
    })


@app.route('/api/sources')
def sources():
    """
    Breakdown of how 311 requests are submitted (phone, web, mobile, etc.).

    Query params:
        start_date (required) – YYYY-MM-DD
        end_date   (required) – YYYY-MM-DD
    """
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')

    valid, err = validate_dates(start_date, end_date)
    if not valid:
        return jsonify({'error': err}), 400

    params = date_params(start_date, end_date)

    query = f"""
        SELECT
            COALESCE(source, 'Unknown') AS source,
            COUNT(*) AS count
        FROM {TABLE}
        WHERE created_date >= TIMESTAMP(@start)
          AND created_date < TIMESTAMP(@end)
        GROUP BY source
        ORDER BY count DESC
    """

    rows = run_query(query, params)

    data = []
    total = 0
    for row in rows:
        data.append({'source': row.source, 'count': row.count})
        total += row.count

    return jsonify({
        'data': data,
        'meta': {'start_date': start_date, 'end_date': end_date, 'total': total}
    })


@app.route('/api/summary')
def summary():
    """
    Dashboard summary stats with prior-period comparison.
    Computes current period totals, prior period totals (same-length window
    immediately before start_date), and resolution rate by category.

    Query params:
        start_date (required) – YYYY-MM-DD
        end_date   (required) – YYYY-MM-DD
    """
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')

    valid, err = validate_dates(start_date, end_date)
    if not valid:
        return jsonify({'error': err}), 400

    # Compute prior period: same-length window immediately before start_date
    start_dt = date_parser.parse(start_date)
    end_dt = date_parser.parse(end_date)
    period_days = (end_dt - start_dt).days
    prior_start = (start_dt - __import__('datetime').timedelta(days=period_days)).strftime('%Y-%m-%d')
    prior_end = start_date

    params = [
        bigquery.ScalarQueryParameter('start', 'STRING', start_date),
        bigquery.ScalarQueryParameter('end', 'STRING', end_date),
        bigquery.ScalarQueryParameter('prior_start', 'STRING', prior_start),
        bigquery.ScalarQueryParameter('prior_end', 'STRING', prior_end),
    ]

    query = f"""
        WITH current_period AS (
            SELECT
                COUNT(*) AS total_requests,
                COUNTIF(status = 'Closed') AS resolved_count,
                SAFE_DIVIDE(COUNTIF(status = 'Closed'), COUNT(*)) AS resolution_rate
            FROM {TABLE}
            WHERE created_date >= TIMESTAMP(@start)
              AND created_date < TIMESTAMP(@end)
        ),
        prior_period AS (
            SELECT
                COUNT(*) AS total_requests,
                COUNTIF(status = 'Closed') AS resolved_count,
                SAFE_DIVIDE(COUNTIF(status = 'Closed'), COUNT(*)) AS resolution_rate
            FROM {TABLE}
            WHERE created_date >= TIMESTAMP(@prior_start)
              AND created_date < TIMESTAMP(@prior_end)
        ),
        category_rates AS (
            SELECT
                category,
                COUNT(*) AS total_requests,
                COUNTIF(status = 'Closed') AS resolved_count,
                SAFE_DIVIDE(COUNTIF(status = 'Closed'), COUNT(*)) AS resolution_rate,
                APPROX_QUANTILES(
                    IF(status = 'Closed',
                       TIMESTAMP_DIFF(closed_date, created_date, HOUR),
                       NULL),
                    100 IGNORE NULLS
                )[OFFSET(50)] AS median_resolution_hours
            FROM {TABLE}
            WHERE created_date >= TIMESTAMP(@start)
              AND created_date < TIMESTAMP(@end)
              AND category IS NOT NULL
              AND category != ''
            GROUP BY category
            HAVING COUNT(*) >= 100
            ORDER BY total_requests DESC
            LIMIT 15
        )
        SELECT
            'current' AS period_type,
            c.total_requests,
            c.resolved_count,
            c.resolution_rate,
            NULL AS category,
            NULL AS median_resolution_hours
        FROM current_period c
        UNION ALL
        SELECT
            'prior' AS period_type,
            p.total_requests,
            p.resolved_count,
            p.resolution_rate,
            NULL AS category,
            NULL AS median_resolution_hours
        FROM prior_period p
        UNION ALL
        SELECT
            'category' AS period_type,
            cr.total_requests,
            cr.resolved_count,
            cr.resolution_rate,
            cr.category,
            cr.median_resolution_hours
        FROM category_rates cr
    """

    rows = run_query(query, params)

    current = {}
    prior = {}
    category_rates = []

    for row in rows:
        if row.period_type == 'current':
            current = {
                'total_requests': row.total_requests,
                'resolved_count': row.resolved_count,
                'resolution_rate': round(row.resolution_rate, 4) if row.resolution_rate else 0,
            }
        elif row.period_type == 'prior':
            prior = {
                'total_requests': row.total_requests,
                'resolved_count': row.resolved_count,
                'resolution_rate': round(row.resolution_rate, 4) if row.resolution_rate else 0,
            }
        elif row.period_type == 'category':
            category_rates.append({
                'category': row.category,
                'total_requests': row.total_requests,
                'resolved_count': row.resolved_count,
                'resolution_rate': round(row.resolution_rate, 4) if row.resolution_rate else 0,
                'median_resolution_hours': row.median_resolution_hours,
            })

    # Compute changes
    def pct_change(current_val, prior_val):
        if not prior_val or prior_val == 0:
            return None
        return round((current_val - prior_val) / prior_val * 100, 1)

    changes = {
        'total_requests': pct_change(current.get('total_requests', 0), prior.get('total_requests', 0)),
        'resolution_rate': round(
            (current.get('resolution_rate', 0) - prior.get('resolution_rate', 0)) * 100, 1
        ) if prior.get('resolution_rate') is not None else None,
    }

    return jsonify({
        'current': current,
        'prior': prior,
        'changes': changes,
        'category_rates': category_rates,
        'meta': {
            'start_date': start_date,
            'end_date': end_date,
            'prior_start': prior_start,
            'prior_end': prior_end,
            'period_days': period_days,
        }
    })


@app.route('/api/neighborhoods')
def neighborhoods():
    """
    Neighborhood-level breakdown for a specific supervisor district.
    Click-to-drill from the district scorecard.

    Query params:
        start_date (required) – YYYY-MM-DD
        end_date   (required) – YYYY-MM-DD
        district   (required) – supervisor district number
    """
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    district = request.args.get('district')

    valid, err = validate_dates(start_date, end_date)
    if not valid:
        return jsonify({'error': err}), 400

    if not district:
        return jsonify({'error': 'district is required'}), 400

    try:
        district = int(district)
    except ValueError:
        return jsonify({'error': 'district must be an integer'}), 400

    params = date_params(start_date, end_date)
    params.append(bigquery.ScalarQueryParameter('district', 'INT64', district))

    query = f"""
        WITH base AS (
            SELECT
                COALESCE(neighborhood, 'Unknown') AS neighborhood,
                category,
                status,
                TIMESTAMP_DIFF(closed_date, created_date, HOUR) AS resolution_hours
            FROM {TABLE}
            WHERE created_date >= TIMESTAMP(@start)
              AND created_date < TIMESTAMP(@end)
              AND supervisor_district = @district
        ),
        hood_stats AS (
            SELECT
                neighborhood,
                COUNT(*) AS total_requests,
                COUNTIF(status = 'Closed') AS resolved_count,
                SAFE_DIVIDE(COUNTIF(status = 'Closed'), COUNT(*)) AS resolution_rate,
                APPROX_QUANTILES(
                    IF(status = 'Closed', resolution_hours, NULL),
                    100 IGNORE NULLS
                )[OFFSET(50)] AS median_resolution_hours
            FROM base
            GROUP BY neighborhood
        ),
        top_cats AS (
            SELECT
                neighborhood,
                category,
                COUNT(*) AS cat_count,
                ROW_NUMBER() OVER (PARTITION BY neighborhood ORDER BY COUNT(*) DESC) AS rn
            FROM base
            WHERE category IS NOT NULL
              AND category != ''
              AND category != 'Street and Sidewalk Cleaning'
            GROUP BY neighborhood, category
        )
        SELECT
            h.*,
            t.category AS distinguishing_category,
            t.cat_count AS distinguishing_category_count
        FROM hood_stats h
        LEFT JOIN top_cats t ON h.neighborhood = t.neighborhood AND t.rn = 1
        ORDER BY h.total_requests DESC
    """

    rows = run_query(query, params)

    data = []
    for row in rows:
        data.append({
            'neighborhood': row.neighborhood,
            'total_requests': row.total_requests,
            'resolved_count': row.resolved_count,
            'resolution_rate': round(row.resolution_rate, 3) if row.resolution_rate else 0,
            'median_resolution_hours': row.median_resolution_hours,
            'distinguishing_category': row.distinguishing_category,
            'distinguishing_category_count': row.distinguishing_category_count,
        })

    return jsonify({
        'data': data,
        'meta': {
            'start_date': start_date,
            'end_date': end_date,
            'district': district,
        }
    })


@app.route('/api/source_categories')
def source_categories():
    """
    Top categories for a specific submission source.
    Used by the Detailed Source Analysis panel.

    Query params:
        start_date (required) – YYYY-MM-DD
        end_date   (required) – YYYY-MM-DD
        source     (required) – source name (e.g. 'Mobile/Open311')
    """
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    source = request.args.get('source')

    valid, err = validate_dates(start_date, end_date)
    if not valid:
        return jsonify({'error': err}), 400

    if not source:
        return jsonify({'error': 'source is required'}), 400

    params = date_params(start_date, end_date)
    params.append(bigquery.ScalarQueryParameter('source', 'STRING', source))

    query = f"""
        SELECT
            category,
            COUNT(*) AS count
        FROM {TABLE}
        WHERE created_date >= TIMESTAMP(@start)
          AND created_date < TIMESTAMP(@end)
          AND source = @source
          AND category IS NOT NULL
          AND category != ''
        GROUP BY category
        ORDER BY count DESC
        LIMIT 10
    """

    rows = run_query(query, params)

    data = [{'category': row.category, 'count': row.count} for row in rows]

    return jsonify({
        'data': data,
        'meta': {'start_date': start_date, 'end_date': end_date, 'source': source}
    })


if __name__ == '__main__':
    app.run(debug=True)
