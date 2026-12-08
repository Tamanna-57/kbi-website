import os
import secrets

from flask import (Flask, render_template, request, jsonify,
                   render_template_string, redirect, url_for, session, g)
from flask_mail import Mail, Message
from flask_cors import CORS
from datetime import datetime, timedelta
from dotenv import load_dotenv

import auth
from content_store import get_store, COLLECTIONS
from image_store import get_image_store, UnsupportedImageError

app = Flask(__name__)

CORS(app)  # Enable CORS for frontend requests

load_dotenv()

# --- Session / admin auth configuration ---------------------------------
# A signing key is required for the shared-admin login session. In production
# set SECRET_KEY; locally a random per-process key is fine (logs out on restart).
app.secret_key = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(days=7)
# Cap uploads at 8 MB to keep image handling sane.
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024


# --- Speed: caching ------------------------------------------------------
# Files linked through url_for('static', ...) get a ?v=<mtime> stamp, so the
# browser may keep them for a year and still picks up a changed file at
# once. Other /static paths (images saved in content JSON) are cached for a
# day. Admins read content fresh, everyone else via the store's short cache.
_STATIC_DIR = os.path.join(app.root_path, 'static')


@app.url_defaults
def _static_version(endpoint, values):
    if endpoint == 'static' and 'filename' in values and 'v' not in values:
        try:
            values['v'] = int(os.stat(os.path.join(_STATIC_DIR, values['filename'])).st_mtime)
        except OSError:
            pass


@app.before_request
def _serve_webp():
    """Old content (e.g. items saved in the cloud bucket) still links the
    large original PNG/JPG photos. When a compressed .webp copy sits next to
    the file and the browser supports WebP, send that instead."""
    path = request.path
    if not path.startswith('/static/pics/'):
        return None
    base, ext = os.path.splitext(path[len('/static/'):])
    if ext.lower() not in ('.png', '.jpg', '.jpeg'):
        return None
    if 'image/webp' not in request.headers.get('Accept', ''):
        return None
    webp = base + '.webp'
    if not os.path.isfile(os.path.join(_STATIC_DIR, webp)):
        return None
    resp = app.send_static_file(webp)
    resp.headers['Vary'] = 'Accept'
    return resp


@app.before_request
def _content_freshness():
    get_store().set_fresh(auth.is_admin())


@app.after_request
def _cache_headers(resp):
    if request.path.startswith('/static/') and resp.status_code in (200, 304):
        if request.args.get('v'):
            resp.headers['Cache-Control'] = 'public, max-age=31536000, immutable'
        else:
            resp.headers['Cache-Control'] = 'public, max-age=86400'
    return resp


@app.context_processor
def inject_admin_flag():
    """Expose ``is_admin`` to every template so pages can show edit controls."""
    return {"is_admin": auth.is_admin()}


def block_value(key, default=""):
    """Return the saved override for an editable block, else its default.

    Templates call this (via the ``editable.html`` macros) to render any
    page text/image so it can be edited in place. Blocks are loaded once per
    request and cached on ``flask.g``.
    """
    if not hasattr(g, "_blocks"):
        try:
            g._blocks = get_store().get_blocks()
        except Exception:
            g._blocks = {}
    val = g._blocks.get(key)
    return val if (val is not None and val != "") else default


app.jinja_env.globals["block_value"] = block_value

app.config['MAIL_SERVER'] = 'smtp.gmail.com'  # Change based on your email provider
app.config['MAIL_PORT'] = 587
app.config['MAIL_USE_TLS'] = True
app.config['MAIL_USERNAME'] = os.environ.get('EMAIL_USERNAME')  # Your email
app.config['MAIL_PASSWORD'] = os.environ.get('EMAIL_PASSWORD')  # Your email password/app password
app.config['MAIL_DEFAULT_SENDER'] = os.environ.get('EMAIL_USERNAME')

# Initialize Flask-Mail
mail = Mail(app)

# Email template for form submission
EMAIL_TEMPLATE = """
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #f4f4f4; padding: 20px; text-align: center; }
        .content { padding: 20px; }
        .field { margin-bottom: 15px; }
        .field strong { display: inline-block; width: 120px; }
        .footer { background-color: #f4f4f4; padding: 10px; text-align: center; font-size: 12px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h2>New Contact Form Submission</h2>
        </div>
        <div class="content">
            <div class="field">
                <strong>Name:</strong> {{ first_name }} {{ last_name }}
            </div>
            <div class="field">
                <strong>Email:</strong> {{ email }}
            </div>
            {% if phone %}
            <div class="field">
                <strong>Phone:</strong> {{ phone }}
            </div>
            {% endif %}
            {% if company %}
            <div class="field">
                <strong>Company:</strong> {{ company }}
            </div>
            {% endif %}
            <div class="field">
                <strong>Subject:</strong> {{ subject }}
            </div>
            <div class="field">
                <strong>Message:</strong><br>
                {{ message }}
            </div>
            <div class="field">
                <strong>Submitted:</strong> {{ timestamp }}
            </div>
        </div>
        <div class="footer">
            <p>This email was sent from your website contact form.</p>
        </div>
    </div>
</body>
</html>
"""

@app.route('/')
def index():
    store = get_store()
    return render_template('index_kbi.html', active_page='home',
                           news=store.list_items('news'),
                           certifications=store.list_items('certifications')[:3],
                           team=store.list_items('team'),
                           products=store.list_items('products'))

# The About page was merged into the home page; keep old links working.
@app.route('/about_us')
def about_us():
    return redirect(url_for('index') + '#story', code=301)

# --- Category helpers ---------------------------------------------------
# Base (always-shown) categories per filterable page. Admins can add more
# from the edit UI; any extra value present in the data is appended below.
SECTOR_LABELS = {
    'passenger':  'Passenger Vehicles',
    'offroad':    'Offroad Vehicles',
    'commercial': 'Commercial Vehicles',
    'defence':    'Defence Vehicles',
    'power':      'Power Sector',
}
MACHINE_LABELS = {
    'presses':   'Presses',
    'welding':   'Welding',
    'cutting':   'Cutting',
    'machining': 'Machining',
    'drilling':  'Drilling',
    'Finishing': 'Finishing',
}


def _prettify(value):
    """Turn a raw category value (e.g. 'heat_treatment') into a label."""
    return value.replace('_', ' ').replace('-', ' ').strip().title()


def _build_categories(items, base, key, label_key=None):
    """Ordered list of {value,label}: the base set first (always shown),
    then any extra distinct values found in the data."""
    out, seen = [], set()
    for value, label in base.items():
        out.append({'value': value, 'label': label})
        seen.add(value)
    for it in items:
        value = (it.get(key) or '').strip()
        if value and value not in seen:
            label = (it.get(label_key) or '').strip() if label_key else ''
            out.append({'value': value, 'label': label or _prettify(value)})
            seen.add(value)
    return out


@app.route('/customers')
def customers():
    items = get_store().list_items('customers')
    return render_template('customers.html', active_page='customers', customers=items,
                           sectors=_build_categories(items, SECTOR_LABELS, 'sector'))

# Products page: every product is shown under one industry. A product's
# filter tags decide where it goes (first match in PRODUCT_SECTOR_ORDER);
# anything that matches none lands in "More components".
PRODUCT_SECTORS = [
    {'key': 'agriculture', 'title': 'Agriculture', 'sub': 'Tractors & farm equipment',
     'tags': ('tractor', 'axles', 'pedals', 'cabin_assembly'),
     'desc': "Axles, chassis, pedals and cabin brackets for India\u2019s tractor makers."},
    {'key': 'automotive', 'title': 'Automotive', 'sub': 'Passenger vehicles',
     'tags': ('car',),
     'desc': 'Pressed brackets and panels for passenger-car body and cabin assemblies.'},
    {'key': 'construction', 'title': 'Construction', 'sub': 'Excavators & earthmovers',
     'tags': ('excavator', 'tubular'),
     'desc': 'Formed tubes and elbows for hydraulic and exhaust systems.'},
    {'key': 'power', 'title': 'Power & telecom', 'sub': 'Cable armouring',
     'tags': ('wires', 'towing_hooks'),
     'desc': 'Galvanised steel tape, wire and strip for power and telecom cables.'},
]
PRODUCT_SECTOR_ORDER = ('power', 'construction', 'automotive', 'agriculture')


def _layout_classes(n, flip):
    """Bento classes for n products in one industry block."""
    if n == 1:
        return ['wide']
    if n == 2:
        return ['half-s', 'half-l'] if flip else ['half-l', 'half-s']
    if n == 4 and not flip:
        return ['half-l', 'half-s', 'half-s', 'half-l']
    out = ['lead', 'side', 'side']
    rest = n - 3
    while rest >= 3 and rest != 4:
        out += ['third'] * 3
        rest -= 3
    if rest == 4:
        out += ['half-l', 'half-s', 'half-s', 'half-l']
    elif rest == 2:
        out += ['half-s', 'half-l'] if flip else ['half-l', 'half-s']
    elif rest == 1:
        out += ['wide']
    return out


def _group_products(items):
    by_key = {s['key']: s for s in PRODUCT_SECTORS}
    buckets = {s['key']: [] for s in PRODUCT_SECTORS}
    extra = []
    for it in items:
        tags = [t.strip() for t in (it.get('category') or '').split(',') if t.strip()]
        home = next((k for k in PRODUCT_SECTOR_ORDER
                     if any(t in by_key[k]['tags'] for t in tags)), None)
        (buckets[home] if home else extra).append(it)
    groups = [dict(s, items=buckets[s['key']]) for s in PRODUCT_SECTORS if buckets[s['key']]]
    if extra:
        groups.append({'key': 'more', 'title': 'More components', 'sub': 'Made to drawing',
                       'desc': 'Other pressed, welded and machined parts we build to order.',
                       'items': extra})
    for i, g in enumerate(groups):
        for it in g['items']:
            it['sector_title'] = g['title']
        g['flip'] = bool(i % 2)
        g['layout'] = _layout_classes(len(g['items']), g['flip'])
    return groups


@app.route('/products')
def products():
    items = get_store().list_items('products')
    groups = _group_products(items)
    return render_template('products.html', active_page='products', products=items,
                           groups=groups, stage=[p for g in groups for p in g['items']])

@app.route('/machines')
def machines():
    items = get_store().list_items('machines')
    return render_template('machines.html', active_page='machines', machines=items,
                           categories=_build_categories(items, MACHINE_LABELS,
                                                        'category', 'category_label'))

@app.route('/certifications')
def certifications():
    return render_template('certifications.html', active_page='certifications',
                           certifications=get_store().list_items('certifications'),
                           awards=get_store().list_items('awards'))

@app.route('/processes')
def processes():
    items = get_store().list_items('processes')
    return render_template('processes.html', active_page='processes', processes=items)

@app.route('/contact_us')
def contact():
    return render_template('contact_us.html', active_page='contact')

@app.route('/submit-contact', methods=['POST'])
def submit_contact():
    """
    Handles the contact form submission by extracting data from the POST request,
    formatting an email message, and sending it. Responds with a JSON indicating
    the success or failure of the email sending process.
    """
    try:
        print("submit_contact route was hit!")
        data = request.get_json()
        first_name = data.get('firstName')
        last_name = data.get('lastName')
        email = data.get('email')
        phone = data.get('phone')
        company = data.get('company')
        subject = data.get('subject')
        message = data.get('message')
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        print(f"Received data: {data}")

        try:
            msg = Message(subject=subject, recipients=[app.config['MAIL_USERNAME']])
            msg.html = render_template_string(EMAIL_TEMPLATE, first_name=first_name, last_name=last_name,
                                               email=email, phone=phone, company=company,
                                               subject=subject, message=message, timestamp=timestamp)
            mail.send(msg)
            print("Email sent successfully!")

        except Exception as e:
            print(f"Error sending email: {e}")
            return jsonify({'success': False, 'message': f'Failed to send message: {str(e)}'}), 500

        return jsonify({'success': True, 'message': 'Message sent successfully!'})

    except Exception as e:
        print(f"Failed to send email: {e}")
        return jsonify({'success': False, 'message': str(e) or 'Failed to send message. Please try again.'}), 500




# ════════════════════════════════════════════════════════════════════════
#  ADMIN  —  shared-login auth + content management API
# ════════════════════════════════════════════════════════════════════════

# Editable fields per content type, used to validate/whitelist incoming data.
# Phase 1 implements "machines"; the others are listed for when they're wired up.
EDITABLE_FIELDS = {
    'machines': {'category', 'category_label', 'name', 'description',
                 'image', 'features', 'quantity', 'details'},
    'products': {'category', 'category_label', 'name', 'description', 'image'},
    'processes': {'num', 'name', 'description', 'image', 'features', 'equipment'},
    'certifications': {'badge', 'heading', 'body', 'image', 'tags'},
    'awards': {'year', 'title', 'org', 'description'},
    'customers': {'name', 'tag', 'image', 'sector'},
    'team': {'name', 'role', 'image', 'bio'},
    'news': {'title', 'date', 'summary', 'image', 'body'},
}


def _clean_payload(collection, data):
    """Keep only whitelisted, non-id fields for the given collection."""
    allowed = EDITABLE_FIELDS.get(collection, set())
    return {k: v for k, v in (data or {}).items() if k in allowed}


@app.route('/admin/login', methods=['GET', 'POST'])
def admin_login():
    next_url = request.values.get('next') or url_for('index')
    if auth.is_admin():
        return redirect(next_url)
    if request.method == 'POST':
        if auth.check_password(request.form.get('password')):
            auth.login()
            return redirect(next_url)
        return render_template('admin_login.html',
                               error='Incorrect password.', next_url=next_url), 401
    return render_template('admin_login.html', next_url=next_url)


@app.route('/admin/logout')
def admin_logout():
    auth.logout()
    return redirect(url_for('index'))


# --- Content CRUD API (admin only) --------------------------------------
@app.route('/api/<collection>', methods=['GET'])
def api_list(collection):
    if collection not in COLLECTIONS:
        return jsonify({'error': 'unknown collection'}), 404
    return jsonify(get_store().list_items(collection))


@app.route('/api/<collection>', methods=['POST'])
@auth.login_required
def api_create(collection):
    if collection not in COLLECTIONS:
        return jsonify({'error': 'unknown collection'}), 404
    payload = _clean_payload(collection, request.get_json(silent=True))
    item = get_store().add_item(collection, payload)
    return jsonify(item), 201


@app.route('/api/<collection>/<item_id>', methods=['PUT', 'PATCH'])
@auth.login_required
def api_update(collection, item_id):
    if collection not in COLLECTIONS:
        return jsonify({'error': 'unknown collection'}), 404
    payload = _clean_payload(collection, request.get_json(silent=True))
    item = get_store().update_item(collection, item_id, payload)
    if item is None:
        return jsonify({'error': 'not found'}), 404
    return jsonify(item)


@app.route('/api/<collection>/<item_id>', methods=['DELETE'])
@auth.login_required
def api_delete(collection, item_id):
    if collection not in COLLECTIONS:
        return jsonify({'error': 'unknown collection'}), 404
    if not get_store().delete_item(collection, item_id):
        return jsonify({'error': 'not found'}), 404
    return jsonify({'deleted': item_id})


@app.route('/api/block', methods=['POST', 'PUT'])
@auth.login_required
def api_block():
    """Save one editable text/image block: {key, value}."""
    data = request.get_json(silent=True) or {}
    key = data.get('key')
    if not key or not isinstance(key, str):
        return jsonify({'error': 'missing key'}), 400
    value = data.get('value', '')
    result = get_store().update_block(key, value)
    return jsonify(result)


@app.route('/api/upload', methods=['POST'])
@auth.login_required
def api_upload():
    file = request.files.get('image') or request.files.get('file')
    if file is None or not file.filename:
        return jsonify({'error': 'no file provided'}), 400
    try:
        url = get_image_store().save(file)
    except UnsupportedImageError as exc:
        return jsonify({'error': str(exc)}), 400
    return jsonify({'url': url})


if __name__ == '__main__':
    server_port = os.environ.get('PORT', '8080')
    app.run(debug=False, port=server_port, host='0.0.0.0')
