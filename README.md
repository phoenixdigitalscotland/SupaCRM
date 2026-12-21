# SiteReach (automated CRM + website builder)

SiteReach is a self-hosted **CRM, demo-website generator, outreach tool, client review portal, and PHP export pipeline** for agencies. It lets you turn a local-business lead into a hosted demo website, send it to the prospect, collect approvals/change requests, and export the final site as a standalone PHP package.

> Product name in the UI: **SiteReach**. The `package.json` name is currently `nextjs-postgresql-template`.

---

## What it does

- **CRM for local businesses** — add businesses manually or import from CSV/TSV, track status (`lead` → `demo_ready` → `contacted` → `replied` → `won`/`lost`), keep notes and an activity timeline.
- **Automatic demo website generation** — builds a full, self-contained site model from a template matched to the business category (services, hours, contact details, images, theme, SEO).
- **Hosted demo sites** — each demo is served by the same Next.js app at a path URL or optional wildcard subdomain. Hosted demos are **noindex**.
- **Live content editor** — edit copy, sections, images, SEO, theme, and module options with autosave (1s debounce).
- **Add-on modules** — enable per-site modules (booking, payments placeholder, quote generator, chatbot, advanced forms, blog, newsletter). Module changes autosave immediately on the client demo.
- **Client customization dialog** — a floating “Customize my site” dialog on demo/published sites lets clients request branding/features and toggle modules.
- **Publish / go-live / rollback** — snapshot the draft for review, mark live (immutable snapshot), and roll back to a saved version.
- **Email outreach** — send demo/live/changes-applied/follow-up emails via SMTP, with an outbox log, open tracking, and failure details.
- **Automated follow-ups** — cron endpoint sends follow-ups to eligible leads on a configurable cadence.
- **Client approval portal** — send a signed 30-day magic review link; clients can approve, request changes, or ask a question. Approvals reset automatically when the site changes.
- **PHP export** — download a deployable ZIP (static HTML + PHP handlers + MySQL schema/config) for hosting on a regular PHP/Apache server.

---

## Tech stack

- **Next.js 16** (App Router, Server Components/Server Actions), React 19, TypeScript 5
- **PostgreSQL** + `pg` + **Drizzle ORM / Drizzle Kit**
- **Nodemailer** for SMTP
- **JSZip** for export bundles
- **Tailwind CSS 4**
- Node.js **20.9+** required (Next.js 16 requirement)

No automated test suite is currently included; use `npm run typecheck`, `npm run lint`, and manual flows.

---

## Project structure

```text
.
├── .env.example
├── drizzle.config.json          # Drizzle config (edit DB URL to match your DB)
├── next.config.ts               # standalone output, Pexels images, security headers
├── package.json
└── src/
    ├── app/
    │   ├── (crm)/               # CRM pages: dashboard, businesses, import, templates,
    │   │                        # outbox, requests, export, settings
    │   ├── api/                 # health, cron, export, review submit, module autosave,
    │   │                        # customize submit, view beacon
    │   ├── review/[token]/      # public client review portal
    │   ├── sites/[slug]/        # hosted demo site + OG image
    │   └── sites/preview/[templateId]/
    ├── components/              # CRM UI, forms, review bar/panel
    ├── db/                      # Drizzle schema + Postgres pool
    ├── lib/                     # signed tokens, action result type
    ├── modules/                 # business logic (demos, email, reviews, settings, etc.)
    ├── site-renderer/           # Site renderer, sections, modules band, customize dialog, CSS
    ├── templates/               # template registry, module catalogue, types
    └── proxy.ts                 # subdomain rewrite + optional CRM Basic auth
```

Key files:
- `src/db/schema.ts` — database schema
- `src/db/index.ts` — Postgres pool / Drizzle client
- `src/modules/demos/service.ts` — generate/publish/go-live/rollback/view counting
- `src/modules/reviews/service.ts` — review links, decisions, reset-on-change
- `src/modules/email/service.ts` + `compose.ts` — SMTP and email templates
- `src/templates/modules.ts` — add-on module catalogue
- `src/app/api/export/[slug]/route.tsx` — PHP ZIP export

---

## Requirements

- **Node.js 20.9+** and npm
- **PostgreSQL** (local or hosted)
- An **SMTP** account for sending emails (optional for local UI work; required for outreach/review emails)
- For the **exported** PHP site only: PHP 8+ (tested target PHP 8.3), Apache with `.htaccess`/mod_rewrite support, MySQL/MariaDB, and a writable web root

---

## Installation (from GitHub)

### 1. Clone and install

```bash
git clone git@github.com:phoenixdigitalscotland/SupaCRM.git
cd SupaCRM
npm install
```

(Or use the HTTPS clone URL for your fork.)

### 2. Create a PostgreSQL database

Example with Homebrew PostgreSQL on macOS:

```bash
brew services start postgresql@16
createdb app_db
```

Or create the DB/user you prefer and put the connection string in `DATABASE_URL`.

### 3. Configure environment variables

Create `.env.local` (or `.env`) from the example:

```bash
cp .env.example .env.local
```

Minimum local config:

```env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
PUBLIC_BASE_URL=http://localhost:3000

# Recommended locally, REQUIRED in production
ADMIN_PASSWORD=replace-with-strong-password
CRON_SECRET=replace-with-random-secret
DEMO_MODULES_SECRET=replace-with-random-secret
REVIEW_TOKEN_SECRET=replace-with-random-secret
UNSUBSCRIBE_TOKEN_SECRET=replace-with-random-secret
```

For full-capacity local/production setup, also configure SMTP, agency details, base URL, auth, and follow-up settings (see [Environment variables](#environment-variables)).

### 4. Create database tables

Use Drizzle migrations (recommended):

```bash
npm run db:migrate
```

For quick local-only prototyping you can still use:

```bash
npm run db:push
```

Do **not** use `db:push` for production deploys.

This creates/updates tables such as `businesses`, `demo_sites`, `site_reviews`, `email_logs`, `customization_requests`, `site_versions`, `settings`, etc. Built-in template categories are seeded lazily on first use.

### 5. Start the app

```bash
npm run dev
```

Open http://localhost:3000.

Production build:

```bash
npm run build
npm run start
```

### 6. Verify the install

Health check (confirms the app can reach Postgres):

```bash
curl http://localhost:3000/api/health
# {"ok":true}
```

You should also be able to load the dashboard at `/` and create a business.

---

## Environment variables

### Core

| Variable | Required | Purpose |
|---|---:|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string. The app throws on startup if missing. |
| `DATABASE_POOL_MAX` | No | Postgres pool max connections (default `25`). |
| `DATABASE_POOL_MIN` | No | Postgres pool min connections (default `2`). |
| `PUBLIC_BASE_URL` | Recommended | Public base URL of this app (e.g. `https://crm.example.com`). Used for demo links, export fallback, and some emails. |
| `SITES_ROOT_DOMAIN` | No | Wildcard root domain for per-demo subdomains (e.g. `demos.example.com`). Must be set as an env var (the proxy reads `process.env`). |
| `ADMIN_PASSWORD` | Recommended in production | Enables HTTP Basic auth for the CRM. Any username is accepted; the password must match this value. Demo/review/health endpoints stay public. |

### Security / tokens

| Variable | Required | Purpose |
|---|---:|---|
| `CRON_SECRET` | Recommended / required for cron | Bearer token for `GET /api/cron/followups`. Also used as a fallback signing secret. |
| `DEMO_MODULES_SECRET` | Recommended | Signs the short-lived token used by demo module autosave (`/api/site-modules`). Falls back to `CRON_SECRET`. |
| `REVIEW_TOKEN_SECRET` | Recommended | Signs client review magic links. Falls back to `DEMO_MODULES_SECRET` → `CRON_SECRET`. In production, a review secret must resolve. |
| `UNSUBSCRIBE_TOKEN_SECRET` | Optional | Signs the one-click unsubscribe links included in client emails. Falls back to `REVIEW_TOKEN_SECRET` (already required in production). Set it separately if you want to rotate unsubscribe links independently, and keep it stable so old emails stay unsubscribable. |
| `EMAIL_OPEN_TOKEN_SECRET` | Optional | Signs the 1×1 open-tracking pixel URLs. Falls back to `REVIEW_TOKEN_SECRET` → `DEMO_MODULES_SECRET` → `CRON_SECRET`. Keep it stable so old emails keep tracking correctly. |

### SMTP / outreach

| Variable | Required for email | Purpose |
|---|---:|---|
| `SMTP_HOST` | Yes | SMTP host. |
| `SMTP_PORT` | No | SMTP port (default `587`). |
| `SMTP_USER` | Depends | SMTP username. |
| `SMTP_PASS` | Depends | SMTP password. |
| `SMTP_SECURE` | No | `true`/`false` (`true` or port `465` uses secure SMTP). |
| `MAIL_FROM` | Yes | From address, e.g. `"Acme Web <hello@acme.com>"`. |
| `AGENCY_NAME` | Recommended | Agency name used in emails and the demo banner. |
| `AGENCY_EMAIL` | Recommended | Reply-to / agency notification address. |
| `AGENCY_PHONE` | No | Agency phone. |

SMTP is considered configured when both `SMTP_HOST` and `MAIL_FROM` are present.

### Follow-ups

| Variable | Default | Purpose |
|---|---:|---|
| `FOLLOWUP_AFTER_DAYS` | `6` | Days after last update before the first follow-up. |
| `FOLLOWUP_INTERVAL_DAYS` | `4` | Minimum days between later follow-ups. |
| `FOLLOWUP_MAX` | `3` | Maximum follow-ups per business. |

### Settings precedence

Most app settings can be set in **Settings** (`/settings`) or via env vars. Resolution order is:

1. Value saved in the `settings` DB table
2. Environment variable
3. Built-in default

Settings saved in the UI are cached (60s). `SITES_ROOT_DOMAIN` should be set as an env var because the proxy cannot read DB settings.

---

## How to use the software

### 1. Configure settings

Go to **Settings** (`/settings`) and fill in:

- Agency name / reply-to email / phone
- SMTP details and From address
- Public base URL
- Optional wildcard sites domain
- Email subject/body template
- Follow-up cadence (via env vars/defaults; cadence values are also supported as settings)

Use **Test SMTP connection** / **Send test email** before real outreach.

Email template tokens:
- `{{business}}`
- `{{contact}}`
- `{{agency}}`
- `{{link}}`
- `{{city}}` (supported by composer)

### 2. Add or import businesses

**Manual:** `Businesses` → `Add business` (`/businesses/new`).

Fields include name, category, contact, email, phone, website, address, city/region/postcode/country, tagline, description, services (one per line), hours, social links, and notes.

**Import:** `Import` (`/import`).

- Upload a CSV/TSV/TXT file or paste rows.
- Delimiter is auto-detected (comma/tab/semicolon).
- Common headers are recognized (`name/company`, `email`, `phone`, `category/type/industry`, `contact/owner`, `website`, `address`, `city`, `postcode/zip`, `services`, etc.).
- If no header row is present, the importer assumes: `name, category, email, phone, city`.
- Categories are matched to known template categories; unknown categories fall back to `general`.
- Click **Review import** first: the CRM checks for existing matches by email, then name + town/city, name + website, and finally name alone, plus duplicates within the file.
- For each flagged row you can skip it, fill only empty fields, overwrite imported fields, or add it as a new business. In-file duplicates can be skipped or added as new.
- Cells with several email addresses are flagged so you can choose which one to use (or choose no email). Quote cells containing commas and separate addresses with semicolons.
- Invalid emails are ignored with a warning. Opted-out businesses keep their consent flag after an update.
- Nothing is written until you click **Confirm import**.

### 3. Generate a demo website

From the businesses list or a business detail page:

- **Generate / Regenerate** creates a demo site for the business.
- Regenerating keeps the same slug/link.
- The business moves from `lead` to `demo_ready` on first generation.

Demo URL format:

- Default (path-based): `http://localhost:3000/sites/<slug>`
- Wildcard subdomain mode (when `SITES_ROOT_DOMAIN` is set): `https://<slug>.<SITES_ROOT_DOMAIN>`

Slugs are generated as `<slugified-business-name>-<random>`.

### 4. Preview and share the demo

Open the demo link from the business row/detail page. You can copy the link from the list or the demo panel.

Hosted demo behavior:
- Demos render from the saved site model.
- Views are counted via a small beacon (`POST /api/sites/[slug]/view`) and buffered in memory before DB flush.
- Hosted site pages are set to `noindex,nofollow` and are also disallowed in `robots.txt`.
- The demo bar shows the agency name and “This is a free demo…” on demo-status sites.

### 5. Customize content (CRM editor)

On a business detail page, use **Edit site content** (`/businesses/[id]/content`).

The editor autosaves changes after 1 second. It supports:
- Theme colors and fonts
- Hero (eyebrow/headline/subheadline/image/CTAs)
- Trust items
- Services (JSON)
- About section
- Gallery (JSON)
- Testimonials (JSON)
- FAQs (JSON)
- CTA
- Opening hours (JSON)
- SEO (title/description/keywords)
- Business details
- Add-on modules (enabled state, order, options)

Saves are patch-based (`contentPatch`) and bump `contentVersion` only when content actually changes.

### 6. Use add-on modules

Available add-ons (from the module catalogue):

| Module | What it does | Main options |
|---|---|---|
| Booking | Booking CTA/section | title, button label, booking link, duration minutes |
| Payments / checkout | Payment CTA/config placeholder | title, amount, currency, provider (`none`/`stripe`/`paypal`), button label |
| Quote generator | Instant quote calculator | title, service/quantity/location labels and lists, location price adjustments, base price, price per unit, currency, button label |
| Chatbot | Simple guided chat widget/section | title, greeting, position |
| Advanced forms | Multi-step enquiry/request form | title, steps, payments toggle, provider, amount, currency, submit label |
| Blog | Recent posts section | title, posts to show, category filter |
| Newsletter | Email signup section | title, button label, success message |

Notes:
- Core sections (hero/services/about/gallery/contact/FAQ/testimonials structure) are fixed; modules are add-ons.
- Enabled modules render as their own sections (before CTA/contact).
- On demo/published sites, module changes made in the client customize dialog autosave immediately.
- The export includes selected module config; quote/newsletter/advanced-forms have functional PHP handlers. Payments is a UI/config placeholder in export.

### 7. Client customization dialog (on the demo site)

On **demo** or **published** sites, visitors see a floating **Customize my site** button.

They can:
- Upload a logo (max 500 KB)
- Pick primary/accent colors
- Pick heading/body fonts
- Toggle core features (contact form, gallery, testimonials, FAQ)
- Toggle/configure add-on modules (autosaved immediately)
- Send extra notes/requests

Branding/feature requests are submitted to `/api/customize` and appear in **Requests** (`/requests`). Module toggles are saved through `/api/site-modules` using a signed demo token.

### 8. Publish, go live, rollback

On the business detail page:

- **Mark as demo / Mark as published** sets demo status.
- **Publish snapshot** resolves the current draft into the model, clears the patch, bumps `contentVersion`, stores a `site_versions` snapshot, and sets status to `published`.
- **Go live** does the same but also stores `liveModel`, sets status to `live`, and marks the business as `won` (unless already won/lost).
- **Rollback** restores a previous version’s model/patch (from `site_versions`).

Important: hosted Next.js demo/live pages still use `noindex` metadata. Use the PHP export for a publicly indexable deployment.

### 9. Send emails

From a business detail page you can send:
- **Demo email** (generates demo if needed)
- **Live email**
- **Changes applied** email
- **Follow-up** email
- **Contract & invoice** email (manual; attaches two generated PDFs)

The **Emails** page (`/emails`) edits the wording of all six client-facing messages plus the contract and invoice document templates. Available placeholders are shown beside each field. Internal agency notifications (review responses, customization requests) do not use these templates and never contain an unsubscribe link.

Every customer-facing email includes the shared Phoenix Digital Scotland HTML signature, followed by a one-click unsubscribe link and a `List-Unsubscribe` header. Internal notifications and the SMTP test email also carry the signature but never gain an unsubscribe section. Clicking unsubscribe marks the business as opted out, logs the consent change on its activity timeline, and blocks all further automated and manual client emails. An admin can re-enable email from the business detail page. Set `UNSUBSCRIBE_TOKEN_SECRET` in production so old links stay valid across deploys.

Client-facing HTML emails also contain a signed 1×1 open-tracking pixel (`/api/email/open/[token]`). The first open is timestamped on the email log and subsequent opens are counted; the status appears as **Opened** in Outbox, the dashboard, and the business detail page. Tracking is best-effort (image blocking or privacy proxies can prevent it) and never blocks delivery. Set `EMAIL_OPEN_TOKEN_SECRET` in production so old tracking links stay valid.

Bulk actions from the business list:
- Generate demos
- Generate & email demos
- Send follow-ups

All sends are logged in **Outbox** (`/outbox`) with delivery status, open time/count, and error details.

### 10. Handle requests

**Requests** (`/requests`) lists client customization requests (from the demo dialog and from review “changes requested”).

A request detail page lets you:
- Update request status (pending/in progress/done)
- Check off requested features
- Apply branding/module changes to the site
- Send a “changes applied” email

### 11. Client review / approval portal

On the business detail page (Client review panel):

1. Generate a demo first.
2. Click **Send review request** (emails the client if they have a valid email and SMTP is configured) or copy the private review link.
3. The client opens `/review/<signed-token>`.
4. They can **Approve website**, **Request changes**, or **Ask a question** (name + email required; comment required for changes/questions).
5. The agency gets an email notification (when SMTP is configured) and the decision is stored in `site_reviews` / activity / email logs.
6. A “changes requested” review also creates a customization request and sets the business to `replied`.

Review behavior:
- Links expire after **30 days**.
- Tokens are signed and bound to the site ID + slug.
- Review page renders the current draft.
- If content/modules change after approval or a requested-changes decision, review status resets to **pending** so the new version can be reviewed again.

### 12. Export a standalone PHP site

Go to **Export** (`/export`) and download a ZIP:

- **Download ZIP (bundled images)** — fetches remote image assets into `assets/images/` (recommended for portability).
- **Download ZIP (remote images)** — keeps remote image URLs.

API route: `GET /api/export/[slug]?bundleImages=1&baseUrl=https://your-domain.com`

The ZIP contains (typical):
- `index.php` (rendered site)
- `config.sample.php` (copy to `config.php`)
- `contact.php`
- `views.php`
- `includes/` (`db.php`, `security.php`, `modules.php`)
- `modules/<id>/...` for enabled modules
- `assets/site.css` (+ bundled images when requested)
- `site.json`
- `install.sql` (optional; tables also auto-create)
- `.htaccess`, `robots.txt`, `sitemap.xml`, `README.txt`

#### Deploying the exported ZIP

1. Upload/extract the ZIP to your PHP web root.
2. Copy `config.sample.php` to `config.php`.
3. Set the DB values in `config.php`. `mail_to` is pre-filled from the business email in the CRM; that is where form leads are sent. Change it only if the client asks for a different inbox:
   ```php
   return [
     'db_host' => '127.0.0.1',
     'db_port' => 3306,
     'db_name' => 'website_db',
     'db_user' => 'website_user',
     'db_pass' => 'change-me',
     'db_charset' => 'utf8mb4',
     'table_prefix' => 'site_',
     'mail_to' => 'business@example.com',
   ];
   ```
4. Ensure PHP can write to `data/` (rate limiting/views state).
5. Visit the site. On first DB-connected request, tables are created automatically (`install.sql` is also included).

Exported PHP behavior:
- Contact form posts to `contact.php` (PDO + prepared statements + CSRF + honeypot + rate limit) and emails the business address, never the Phoenix Digital agency inbox.
- Quote/newsletter/advanced-form/booking module handlers store submissions and send `mail()` notifications to the same business address.
- Payments module is a placeholder (no live payment capture).
- `.htaccess` blocks access to `config.php`, `site.json`, `includes/`, `data/`, etc. (Apache).

---

## Automated follow-ups (cron)

Endpoint:

```text
GET /api/cron/followups
Authorization: Bearer <CRON_SECRET>
```

Example:

```bash
curl -fsS \
  -H "Authorization: Bearer $CRON_SECRET" \
  https://your-app.example.com/api/cron/followups
```

Behavior:
- Only runs when the bearer token matches `CRON_SECRET`.
- Selects businesses in `lead/demo_ready/contacted/replied` with an email.
- Sends the first follow-up after `FOLLOWUP_AFTER_DAYS` since last update.
- Sends later follow-ups every `FOLLOWUP_INTERVAL_DAYS`.
- Stops at `FOLLOWUP_MAX` per business.
- Sends sequentially with a small delay and returns a JSON summary.

Example crontab (daily 09:00):

```cron
0 9 * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://your-app.example.com/api/cron/followups
```

---

## Security / operational notes

- **CRM auth**: set `ADMIN_PASSWORD` to require HTTP Basic auth for CRM pages. Demo sites, review pages/APIs, and `/api/health` remain public.
- **Noindex demos**: hosted demo/preview/review pages are marked noindex and disallowed by `robots.txt`; `sitemap.xml` is intentionally empty.
- **Signed tokens**: module autosave uses short-lived signed tokens; review links use signed 30-day tokens.
- **Rate limiting**: review submissions and module autosave endpoints have in-memory per-process rate limits.
- **Honeypots**: public customize/review forms (and exported PHP forms) include honeypot handling.
- **Patch safety**: content/module patches are whitelisted and normalized (no arbitrary module JSON).
- **View counting**: buffered in memory per process; counts can be delayed/lost on abrupt process exit or across multiple instances.

For multi-instance production, consider shared rate limiting and durable view flushing/analytics.

---

## Production / VPS deployment (Docker)

Configured for: `https://yoursite.phoenixdigitalscotland.co.uk` (internal agency use).

Included:
- `Dockerfile` (multi-stage, Next standalone)
- `docker-compose.prod.yml` (app + Postgres + persistent volume)
- `drizzle/` SQL migrations + `src/db/migrate.mjs`

### Required production env vars (`.env.production`, do not commit)

```env
NODE_ENV=production
PUBLIC_BASE_URL=https://yoursite.phoenixdigitalscotland.co.uk

# REQUIRED (fail-closed in production)
ADMIN_PASSWORD=replace-with-very-strong-password
CRON_SECRET=replace-with-random-secret
DEMO_MODULES_SECRET=replace-with-random-secret
REVIEW_TOKEN_SECRET=replace-with-random-secret
# Optional (falls back to REVIEW_TOKEN_SECRET)
UNSUBSCRIBE_TOKEN_SECRET=replace-with-random-secret

# App DB connection (db = compose service name)
DATABASE_URL=postgresql://postgres:replace-with-db-password@db:5432/app_db
DATABASE_POOL_MAX=25
DATABASE_POOL_MIN=2

# Postgres container
POSTGRES_DB=app_db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=replace-with-db-password

# Optional
SITES_ROOT_DOMAIN=

# SMTP / agency defaults (can also be set in CRM Settings UI)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_SECURE=false
MAIL_FROM="Phoenix Digital <hello@phoenixdigitalscotland.co.uk>"
AGENCY_NAME="Phoenix Digital"
AGENCY_EMAIL=hello@phoenixdigitalscotland.co.uk
AGENCY_PHONE=
AGENCY_WEBSITE=https://phoenixdigitalscotland.co.uk
```

### Deploy steps

1. Point DNS for `yoursite.phoenixdigitalscotland.co.uk` to the VPS.
2. Install Docker + Docker Compose plugin.
3. Copy repo to server and create `.env.production`.
4. Start:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

5. Migrations run automatically on container start (`node src/db/migrate.mjs && node server.js`).
6. Put Nginx/Caddy/Traefik in front with HTTPS and proxy to `http://127.0.0.1:3000`.
7. Verify:
   - `GET /api/health` returns `{ "ok": true }`
   - CRM asks for Basic Auth
   - Demo/review/customize public flows work
   - `/api/export/[slug]` requires auth

### Follow-up cron

```cron
0 9 * * * curl -fsS -H "Authorization: Bearer YOUR_CRON_SECRET" https://yoursite.phoenixdigitalscotland.co.uk/api/cron/followups >> /var/log/supacrm-cron.log 2>&1
```

### Backups

Nightly `pg_dump` + off-VPS copy; test restores periodically.

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production exec -T db pg_dump -U postgres app_db > /backups/supacrm-$(date +%F).sql
```

## Troubleshooting

### App won’t start / `DATABASE_URL is required`
- Ensure `.env.local` (or environment) contains a valid `DATABASE_URL`.
- `src/db/index.ts` throws if it is missing.

### `/api/health` returns 500
- Postgres is not running or credentials are wrong.
- Confirm the DB exists and `DATABASE_URL` points to it.

### “relation … does not exist” / schema errors
- Run `npx drizzle-kit push`.
- Make sure `drizzle.config.json` points to the same DB as `DATABASE_URL`.

### Port 3000 already in use
- Stop the existing Next.js process, or run on another port:
  ```bash
  PORT=3001 npm run dev
  ```
- If a stale `.next/dev/lock` causes issues, stop all Next dev processes before restarting.

### SMTP not configured / emails fail
- Set `SMTP_HOST` and `MAIL_FROM` (in Settings or env).
- Use **Test SMTP connection** in Settings.
- Check **Outbox** (`/outbox`) for the exact error.
- Demo generation can still succeed even if sending fails.

### Review link is invalid or expired
- Links expire after 30 days.
- The token is bound to the site ID and slug.
- If `REVIEW_TOKEN_SECRET` (or fallback secrets) changed, old links become invalid.
- In production, set a stable `REVIEW_TOKEN_SECRET`.

### Module autosave fails (401/403)
- The signed module token may be expired (7-day TTL) or the secret changed.
- Module autosave only works for `demo` or `published` sites (not `live`/`archived`).

### Demo URL points to localhost/wrong domain
- Set `PUBLIC_BASE_URL` to your real app URL.
- Behind a proxy, ensure `x-forwarded-host` / `x-forwarded-proto` are forwarded.

### Subdomain demos do not work
- Set `SITES_ROOT_DOMAIN` as an environment variable.
- Add wildcard DNS (`*.demos.example.com`) pointing to the app.
- Ensure your reverse proxy forwards the `Host` header.

### Exported PHP site shows errors / cannot save forms
- Copy `config.sample.php` to `config.php` and set real DB credentials.
- Ensure PHP PDO MySQL extension is enabled.
- Make sure the web server can write to `data/`.
- Check Apache `.htaccess`/mod_rewrite support. Nginx needs equivalent deny rules for protected paths.
- For email delivery from export, the PHP host must have working `mail()` (or you can adapt the handler).

### Changes don’t appear immediately after direct DB edits
- `getSettings` is cached (~60s) and demo lookups are cached (up to ~5 minutes) with tag revalidation. Use the app UI/actions where possible, or wait/restart.

### Build fails with `.next` lock/permission issues
- Stop running `next dev` / `next build` processes.
- Remove stale lock only when safe: `.next/dev/lock`.
- Re-run `npm run build`.

---

## Useful commands

```bash
npm run dev        # start dev server
npm run build      # production build
npm run start      # run production server
npm run lint       # ESLint
npm run typecheck  # TypeScript check (tsc --noEmit)
npx drizzle-kit push   # push schema to the DB configured in drizzle.config.json
```

---

## Notes / known caveats

- `drizzle.config.json` contains a hardcoded local DB URL; keep it in sync with your target DB before running `drizzle-kit push`.
- There is no migration history in the repo (schema push workflow).
- The content editor has a small “View site” link issue in the current UI (`/sites/` instead of the actual demo slug); use the demo link from the business page/demo panel when in doubt.
- Hosted “published/live” sites remain `noindex` in the Next.js app by design; export the PHP ZIP for an indexable public deployment.
- Payments are configuration/placeholders (no live payment processing). Exported PHP quote/newsletter/advanced-form handlers are functional.
- SMTP passwords/settings saved through the UI are stored in the app database settings table.
