# KBI — Khandelwal Busar Industries website

Company website for **Khandelwal Busar Industries** (precision sheet-metal, fabrication and cable-input components, est. 1981).
It is a Flask app served with gunicorn on Google Cloud Run. Text, images and listings can be edited in place by a logged-in admin. No database is needed: content lives in JSON files, locally or in a Cloud Storage bucket.

---

## Contents

- [Repositories and the test site](#repositories-and-the-test-site)
- [Pages](#pages)
- [Tech stack](#tech-stack)
- [Project layout](#project-layout)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [Admin editing](#admin-editing)
- [Content storage](#content-storage)
- [Header and menu](#header-and-menu)
- [Home page sections](#home-page-sections)
- [Products page](#products-page)
- [Processes page](#processes-page)
- [Customers, Machines, Certifications and Contact](#customers-machines-certifications-and-contact)
- [Speed](#speed)
- [Deploying](#deploying)
- [Maintenance scripts](#maintenance-scripts)

---

## Repositories and the test site

| | Repository | Cloud Run service |
|---|---|---|
| **Live site** | `dnayashoffice-debug/kbi-website` | `kbi-web-global` (us-central1) |
| **Test site** | `Tamanna-57/kbi-website` (this repo) | `kbi-web-tamanna-test` (us-central1) |

Both services are in the Google Cloud project `arched-elixir-464218-j8`. This repo is for testing: changes are tried here before they go into the live repo. Merging a pull request does **not** redeploy anything, because the services are deployed by hand from source.

### Bring changes over from the live repo

New work usually lands on a branch of the live repo first (for example `claude/nice-curie-m66fia`). To test it here, merge that branch into a branch of this repo and open a pull request:

```bash
git remote add live https://github.com/dnayashoffice-debug/kbi-website.git
```

```bash
git fetch live && git checkout -b sync-from-live origin/main && git merge live/<branch>
```

```bash
git push -u origin sync-from-live
```

The two repos share history, so the merge only carries the new commits. After the pull request is merged, redeploy the test service.

### Redeploy the test service

In Cloud Shell, run the deploy from **inside the repo folder**. `--source .` uploads the current folder, so running it from the home folder (`~`) fails with "Build failed".

```bash
cd ~/kbi-website && git checkout main && git pull
```

```bash
gcloud run deploy kbi-web-tamanna-test --source . --region us-central1 --project arched-elixir-464218-j8
```

A redeploy without `--set-env-vars` keeps the service's existing settings. The live service `kbi-web-global` is not touched.

### Content is per service, not in git

Team members, news, products and every text or image edited in Admin mode are stored in each service's own bucket (its `GCS_BUCKET` setting), not in this repo. So admin edits made on the live site don't appear on the test site. To copy them over, find both buckets:

```bash
gcloud run services describe kbi-web-global --region us-central1 --project arched-elixir-464218-j8 --format='yaml(spec.template.spec.containers[0].env)'
```

Then copy the collection you need, for example the team list and the edited text and images (`blocks.json`):

```bash
gcloud storage cp gs://<live-bucket>/content/team.json gs://<test-bucket>/content/team.json
```

```bash
gcloud storage cp gs://<live-bucket>/content/blocks.json gs://<test-bucket>/content/blocks.json
```

Copying replaces what the test bucket had for that file. Reload the page to see it; no redeploy is needed.

## Pages

| Route | Template | Page |
|---|---|---|
| `/` | `index_kbi.html` | Home |
| `/about_us` | — | Redirects (301) to `/#story`; the About page was merged into Home |
| `/products` | `products.html` | Products |
| `/processes` | `processes.html` | Processes |
| `/customers` | `customers.html` | Customers |
| `/machines` | `machines.html` | Machines |
| `/certifications` | `certifications.html` | Certifications |
| `/contact_us` | `contact_us.html` | Contact (form posts to `/submit-contact`) |
| `/admin/login`, `/admin/logout` | `admin_login.html` | Shared admin login |

Shared partials: `navigation.html`, `footer.html`, `logo.html`, `admin_bar.html`, `editable.html` (edit-in-place macros).

## Tech stack

- **Backend:** Python 3.12, Flask 3, Flask-Mail (contact form), Flask-CORS
- **Frontend:** Jinja templates with plain CSS and vanilla JavaScript (no build step). Fonts are Inter and IBM Plex Mono from Google Fonts (Caveat for the handwritten notes in Inside KBI).
- **Storage:** local JSON files in development, Google Cloud Storage in production (Firestore is optional)
- **Hosting:** Docker image on Cloud Run, served by gunicorn

## Project layout

```
app.py              Flask app: page routes, contact form, admin + content API
auth.py             Shared-password admin session (login_required decorator)
content_store.py    Content backends: local JSON / GCS JSON / Firestore
image_store.py      Image upload backends: static/uploads/ locally, GCS in prod
seed_gcs.py         One-time upload of content/*.json into a bucket
migrate_*.py        One-off data migrations against a running service
content/            Seed content per collection (machines, products, …)
templates/          Jinja page templates and partials
static/             Per-page CSS/JS, style_kbi.css + scripts.js (home), pics/
Dockerfile          Production image (gunicorn on $PORT)
DEPLOY_TEST.md      Step-by-step Cloud Run deployment of a test service
```

## Run locally

```bash
python3 -m venv .venv && source .venv/bin/activate
```

```bash
pip install -r requirements.txt
```

```bash
PORT=8080 python3 app.py
```

Open <http://localhost:8080>. Without `GCS_BUCKET` set, the app reads and writes `content/*.json` and saves uploads under `static/uploads/`, so no cloud credentials are needed.

To run it the same way as production:

```bash
docker build -t kbi-web . && docker run -p 8080:8080 kbi-web
```

## Environment variables

Put these in a local `.env` file, which `.gitignore` already excludes, or in the Cloud Run service settings.

| Variable | Purpose |
|---|---|
| `PORT` | Port to listen on (default `8080`; Cloud Run sets it) |
| `SECRET_KEY` | Signs the admin session. Keep it stable in production, or admins are logged out on every deploy. A random key is generated if unset. |
| `ADMIN_PASSWORD` | Shared admin password. If unset, a development default is used, so **always set it in production**. |
| `GCS_BUCKET` | When set, content and uploaded images are stored in this bucket instead of local files |
| `USE_FIRESTORE` | Set to `1` to use Firestore for content instead (optional) |
| `CONTENT_CACHE_SECONDS` | How long each instance keeps content from the bucket in memory (default `30`). Admins always read fresh content. |
| `EMAIL_USERNAME` / `EMAIL_PASSWORD` | Gmail SMTP account (use an app password) for contact-form emails |

## Admin editing

1. Open the footer and click **Admin**, then log in with `ADMIN_PASSWORD`.
2. Turn on **Edit mode** in the bottom admin bar.
3. Click any editable text to change it. Hover an image to delete it or upload a replacement. On Machines, Products and Processes, use **+ Add**, **Save** and **Delete** on the cards.

Changes are saved immediately through the JSON API (`/api/<collection>`, `/api/block`, `/api/upload`). All write endpoints require the admin session.

### Making new text or images editable

Import the macros in a template, then wrap content with a unique, stable key in the form `page.section.field`:

```jinja
{% import 'editable.html' as e with context %}

{{ e.text('home.hero.title', 'Default title', tag='h1', cls='hero-title') }}
{{ e.rich('home.wecare.title', 'Line one<br>line two', tag='h2') }}
{{ e.image('home.wecare.pill1.img', url_for('static', filename='pics/x.webp'), alt='…') }}
```

The default is shown until an admin edits it. Saved overrides go into `content/blocks.json`, which is git-ignored, or into the bucket in production.

## Content storage

Collections: `machines`, `products`, `processes`, `certifications`, `awards`, `customers`, `team`, `news`.

- **Local:** `content/<collection>.json`
- **Production:** `gs://$GCS_BUCKET/content/<collection>.json`, with uploads under `gs://$GCS_BUCKET/uploads/`

The JSON files in `content/` are the seed data. After a bucket is seeded, the live site is edited through the admin UI and the bucket becomes the source of truth.

## Header and menu

`templates/navigation.html` holds the header and menu for every page, styled by `static/brand.css` and `static/site-chrome.css`.

- **Header:** a floating bar with the logo, links to About (`/#story`), Products, Processes, Customers, Machines and Certifications, a **Contact** button and a **Menu** button. It sits over the hero on the home page and on pages with a dark hero.
- **Menu:** a full-screen menu that opens from the Menu button, with a photo preview for each page.
- There is no site search.

## Home page sections

The home page uses `templates/index_kbi.html`. Styles: `static/brand.css` (tokens, type, layout primitives), `static/site-chrome.css` (header, menu, footer, page transitions), `static/style_kbi.css` + `static/home_about.css` (older sections) and `static/home_v2.css` (home layout and the newer sections, loaded last). Scripts: `static/scripts.js`, `static/home_about.js` and `static/home_v2.js`. The sections that came from the old About page keep editable keys starting with `about.`, so content edited there carries over.

Colours: beige `#f5f0e8`, white and navy `#132240`, with gold `#b8860b` as a small accent. Type: Inter (700/300 headline pairs, tight tracking) and IBM Plex Mono for kickers and labels.

### Layout protocol

Every section, the header bar, the menu and the footer share one content column and one rhythm. The tokens live in `brand.css`:

- `.kbi-wrap`: the content column, `min(100% − 2 × --kbi-gutter, --kbi-content)`, so 1200px max with a gutter of 20–56px. Its width is computed rather than padded, so nested grids line up edge to edge.
- `.kbi-section`: `padding-block: --kbi-sy` (72–112px).
- `.kbi-head`: the heading block, with the title on the left and the lede or controls on the right, bottoms aligned. It is followed by `--kbi-head-gap`.
- `--kbi-h2-size`: the one section-title size.
- Layout is flex or grid with `gap`. Content has no fixed heights. Stacked states (captions, journey panels, logos) share one grid cell, so the box is as tall as the longest item.

| Section | id | Notes |
|---|---|---|
| Hero | `#hero` | Full-screen plant video (`static/pics/plant_floor_3x2.mp4`, the footage with its black side bars removed), split headline, 4-sector strip and a pause button |
| Our Story | `#story` | Founding story with a tall photo and two stacked photos |
| Inside KBI | `#inside-kbi` | Values, mission and key numbers grid (see below) |
| We Care | `#weCare` | Approach-style list (see below) |
| Our Technologies | `#technologies` | Editorial numbered list of six capabilities (see below) |
| Products | `#our-products` | Catalogue cards from the `products` collection with sector filters. Two rows show (as many cards as the grid has columns); the rest are on `/products` |
| Our Journey | `#journey` | Odometer timeline (see below) |
| Customers ticker | `#customers-ticker` | Logo marquee |
| Newsroom | `#news` | The latest `news` item leads as a large photo story; the next three sit beside it with a thumbnail. Each item can have a photo (`image`) and a one-line `summary`, edited in place; items without a photo get a default plant photo. Certifications follow as a row of credentials |
| Our Team | `#leadership` | Portrait panels from the `team` collection (see below) |
| Contact | `#contact` | Quick-enquiry form that posts to `/submit-contact` |

### Our Journey

There is one milestone at a time:
- A large year whose digits roll like an odometer to the next date.
- The milestone title and text.
- A white plate with the partner logo or photo.

Below it is a ruler of all years. The active segment fills as a progress line, then moves to the next milestone.

- **Controls:** click a year, use the arrow buttons, or press ←/→/Home/End on the ruler.
- **Pausing:** autoplay pauses on hover or focus, while the section is off screen, in admin Edit mode and for reduced motion.
- **Timing:** `--jr-dur` on `.jr` in `home_v2.css` (default `6s`).
- **Editing:** the milestones are listed in `index_kbi.html`. Editable keys are `about.journey.m<year>.title`, `.desc` and `.img`, and the ruler labels follow the titles.
- **Phones:** the ruler scrolls sideways and keeps the active year in view.

### Our Team

Full-height portraits sit side by side. The hovered or focused panel widens, brightens and shows the bio. Portraits share one monochrome treatment, so photos of different quality still match. On phones, and in admin Edit mode, the panels become stacked cards with every bio visible. Admins add, edit and delete members here.

### "We Care" section

The left side is a 4:3 image card. The right side is a list of three items: **Sustainability**, **Innovation** and **Our Impact**. Each title has an arrow in a circle on the right and a divider line below it.

- **Opening:** the active item opens to show about two lines of description, with a figure and a small caption on the right. Its arrow circle turns navy, and a navy progress line fills under it. When the line is full, the next item opens.
- **Selecting:** mouse movement over an item, a click or tap, or keyboard focus with Enter/Space selects it. Items are **not links**, so selecting one never leaves the page. Hover switching is briefly locked while an item opens or closes, so rows don't flicker as the heights change.
- **Pausing:** auto-advance pauses while the pointer is over the list, while the section is off screen, and in admin Edit mode.
- **Timing:** change `DURATION` in `static/scripts.js` (milliseconds per item, default `5000`).
- **Look:** colour tokens `--wc-bg`, `--wc-ink`, `--wc-muted`, `--wc-rule`, `--wc-accent` (navy, set in `home_v2.css`), `--wc-circle-bg` and `--wc-circle-rule` live on `.we-care-banner` in `style_kbi.css`.
- **Editable keys:** `home.wecare.pill{1,2,3}.label`, `.detail` (description), `.stat` (figure), `.statlabel` (caption) and `.img`. The default images are `static/pics/wecare_*.webp`, cropped to 4:3.
- **Layout:** below 1200px the figure sits under the description, and below 900px the image stacks above the list.

### Our Technologies list

A large "Technologies" title with a count on the right, a hairline, a short intro and six numbered rows (Tooling, Machining, Press Operations, Welding, Cutting, Fabrication & Assembly). Each row links to `/processes`.

- **Hover / keyboard focus:** a navy bar grows down from the top of the row and the text turns pale gold. It lifts back up when the pointer leaves.
- **Editable keys:** `home.tech.title`, `home.tech.count`, `home.tech.intro` and `home.tech.item1`–`item6`. In Edit mode the rows don't navigate and the bar is switched off, so names can be edited.
- **Look:** tokens `--tl-bg`, `--tl-ink`, `--tl-rule`, `--tl-bar` and `--tl-hi` on `.tl` in `style_kbi.css`, under `OUR TECHNOLOGIES`.

### "Inside KBI" grid

This section (`#inside-kbi` on the home page) replaces the old "Our Identity, Vision and Values" cards and the Mission & Vision cards. It sits on a beige background with navy text and gold accents, inside an 8 × 3 grid of square cells with faint lines.

- **Left half:** six white value cards in a zig-zag, joined by hand-drawn arrows with handwritten notes. They cover quality, safety, precision, environment, trust, delivery, workforce, innovation, heritage, sectors and vision. Four of the cards fade between two facts every few seconds.
- **Right half:** four key numbers that count up when the section scrolls into view: 45+ years, 30+ OEM clients, 2 plants and 3 ISO certifications.
- **Arrows:** they draw themselves in on scroll. The SVG paths sit in the overlay `.kd-arrows`, which uses `viewBox="0 0 800 300"` with one cell = 100 units.
- **Editable keys:** `about.kd.*`, covering every card title, subtitle and value, each note, and each number with its suffix and label. In admin Edit mode the cards stop switching and show both facts, so both can be edited.
- **Look and behaviour:** styles are in `static/home_about.css` under `INSIDE KBI`. The colour tokens `--kd-bg`, `--kd-rule`, `--kd-ink`, `--kd-arrow` and `--kd-gold` are on `.kd`. The JS is in `static/home_about.js`.
- **Phones:** below 900px the cards form two columns, the numbers form a 2 × 2 block, and the arrows and notes are hidden.

### Newsroom

This is the single place for company news. It replaced the home page's old "Updates & Notices" block and the old About page's "Latest News" section. Its markup is the `#news` section in `templates/index_kbi.html`, and its styles are in `home_v2.css` under `NEWSROOM`. The older `NEWSROOM` block in `style_kbi.css` is from the previous design.

- **Lead story:** the newest item in the `news` collection is a large photo story with its headline and summary.
- **Latest updates:** the next three sit beside it, each with a thumbnail, date and headline.
- **Photos and summaries:** each item can have a photo (`image`) and a one-line `summary`, both edited in place. Items without a photo use a default plant photo.
- **Certifications:** a row of credentials from the `certifications` collection, linking to `/certifications`.
- **Editing news:** in Edit mode, "+ Add news" adds a story and each item can be edited or deleted. Stories beyond the fourth are hidden from visitors but shown in Edit mode.

## Products page

`/products` uses `templates/products.html`, `static/products.css` and `static/products.js`.

- **Hero:** the copy sits on the left. On the right a product stage fades through every product, with a counter and a progress line. It pauses on hover, off screen and when the visitor has reduced motion turned on. Clicking a slide jumps to that product. Editable keys: `products.hero.eyebrow`, `.title_b`, `.title_l` and `.desc`.
- **Categories:** the range section has a heading ("Browse by category.") and, under it, a tab bar with one tab per product category plus "All". Each tab shows how many products it holds. Picking a tab filters the grid, and a status line names the category, gives its one-line description and shows the count. The arrow keys move between tabs.
- **Category list:** the order, names and descriptions are in `PRODUCT_CATEGORIES` in `app.py` (Axles, Cabin Assembly, Pedals, Tubular, Towing Hooks, Car Parts, Excavator, Tractor, Cable Accessories). A category with no products is hidden until a product is tagged with it. A tag that is not in the list gets its own tab at the end, named from the tag.
- **Editable text:** `products.range.kicker`, `.title_b`, `.title_l` and `.desc`.
- **Links:** `/products?cat=<tag>` opens that category and scrolls to the range. `/products#p-<id>` jumps to a product, switching to "All" if needed, which is what the home page cards use.
- **Editing:** cards keep the usual `data-edit-*` markup. Each card's "Categories" field sets its tags, and the tabs update after the page reloads. In edit mode every card is shown, whatever tab is picked.

## Processes page

`/processes` uses `templates/processes.html`, `static/processes.css` and `static/processes.js`.

- **Hero:** a light, typographic opener. The production line below it lists the processes in order as stops on one line, and each stop links to its chapter. Editable keys: `processes.hero.eyebrow`, `.title_b`, `.title_l` and `.desc`.
- **Chapters:** a navy section with a sticky photo on the left that changes as each process scrolls through the middle of the screen on the right. Each chapter shows its number, name, description, capabilities (the `features` list) and equipment. Below 1000px, and in Edit mode, the sticky photo is hidden and each chapter shows its own photo, so that photo can be replaced.
- **Quality and numbers:** four protocols (`processes.quality{1-4}.title`, `.sub`, `.body`, heading `processes.quality.heading_b` / `_l`, intro `processes.quality.sub`) and five figures (`processes.stat{1-5}.num` and `.label`), followed by links to Machines and Products.

## Customers, Machines, Certifications and Contact

These pages keep their layouts. Each stylesheet ends with a `DESIGN-SYSTEM ALIGNMENT` block that applies the site system: headings on the shared content column, Inter 700/300 headings with IBM Plex Mono kickers, the beige, white and navy palette, home-style filter chips and rounded tiles instead of ruled grids. The contact hero no longer has the chevron and wave decorations.

## Speed

- **Images:** every large photo has a compressed `.webp` copy in `static/pics`, and the templates link the WebP files. Older content saved in the bucket may still name the original `.png` or `.jpg` file. `app.py` then serves the WebP copy instead when the browser supports it (`_serve_webp`). To add a new large photo, save a WebP copy next to it, at most 2000px wide and around quality 80.
- **Browser cache:** files linked with `url_for('static', ...)` get a `?v=<modified time>` stamp and are cached for a year. Other `/static` files are cached for a day.
- **Content cache:** in production `GCSJsonStore` keeps each collection in memory for `CONTENT_CACHE_SECONDS` (default 30). Before this, every page view made several Cloud Storage requests in a row. Saves clear the cache on the instance that made them, and admins always read fresh content, so edits show at once.
- **Images below the fold** load lazily (`e.image(...)` takes `lazy=False` for hero images).
- **Page changes** fade between pages in browsers that support cross-document view transitions.

## Deploying

The production service is **`kbi-web-global`** on Cloud Run, built from the `Dockerfile`, and the test service is `kbi-web-tamanna-test` (see [Repositories and the test site](#repositories-and-the-test-site)). Always run deploys from the repo folder. Follow [`DEPLOY_TEST.md`](DEPLOY_TEST.md) for the complete steps: create a bucket, seed it with `seed_gcs.py`, grant access and run `gcloud run deploy --source .`. That guide deploys a separate *test* service, so you can try changes without touching the live site.

Summary:

```bash
GCS_BUCKET=<bucket> python3 seed_gcs.py <bucket>
```

```bash
gcloud run deploy <service> --source . --region <region> --allow-unauthenticated \
  --set-env-vars "GCS_BUCKET=<bucket>,ADMIN_PASSWORD=<password>,SECRET_KEY=<key>"
```

`seed_gcs.py` skips collections that already exist in the bucket. Pass `--force` only if you mean to overwrite live edits.

## Maintenance scripts

Run these against a deployed service. Each logs in as admin and calls the content API.

```bash
python3 migrate_machines.py https://<service-url> <admin-password>
```

```bash
python3 migrate_sectors.py https://<service-url> <admin-password>
```

- `migrate_machines.py` pushes `content/machines.json` to the live store.
- `migrate_sectors.py` sets the `sector` field on customer records.
