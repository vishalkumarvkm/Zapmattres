# Zapmattress.com — Project Handoff for AI Agent / Operator

This document is a complete, self-contained brief for running this project — a Next.js
e-commerce site plus its authenticated admin console — in a **local development environment**
and on a **production VPS**. It is written so an LLM agent (or a human) with no prior context
on this codebase can execute the setup correctly.

---

## 1. What this project is

**Zapmattress** is a multi-brand mattress e-commerce site with:
- A customer-facing storefront (home, catalogue, product detail, cart, checkout, order
  confirmation, order tracking, about, FAQ, delivery-pincode checker).
- An authenticated **Admin Console** at `/admin` with three modules: **Catalog Manager**,
  **Inventory**, **Orders**.
- "Lira" — a voice-agent UI shell present on every storefront page (UI only; no STT/TTS/LLM
  wired in yet — see `LIRA_INTEGRATION.md`).

It is built and owned by **ThinkMindLabs** for client **Zapmattress.com**, live at
`https://zapmattress.com/`.

---

## 2. Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14.2.35 (App Router), React 18.3.1, TypeScript 5.5.3 |
| Styling | Tailwind CSS 3.4.4 (custom tokens in `tailwind.config.js`) |
| Data store | **PostgreSQL 16**, self-hosted on the same VPS as the app (`pg` driver, connection pool in `lib/db.ts`). See §4 and §7. |
| CSV/Excel parsing | `papaparse`, `xlsx` (used by the admin bulk-upload feature) |
| Auth | Custom cookie-session auth for `/admin` (no third-party auth provider) — see §6 |
| Process manager (prod) | PM2 |
| Reverse proxy (prod) | Nginx |
| TLS (prod) | Certbot / Let's Encrypt |
| Hosting | Hostinger VPS, Ubuntu 24.04 |

No external API keys and no paid services are required to run this project. It does require
a PostgreSQL server (self-hosted — see §4 and `DEPLOYMENT.md` §1a for setup), which is the
one dependency beyond Node.js itself.

---

## 3. Repository layout

```
app/
  page.tsx                     Home
  catalogue/page.tsx           Product listing + filters
  product/[slug]/page.tsx      Product detail page (PDP)
  cart/, checkout/, order-confirmation/, track-order/
  about/, faq/, delivery-check/
  admin/
    login/page.tsx             Admin login screen
    page.tsx                   Admin console shell (Catalog/Inventory/Orders tabs)
  api/
    catalog/route.ts           GET — public catalog read (storefront)
    orders/route.ts            POST — place an order (checkout)
    orders/lookup/route.ts     GET — order lookup by order_id or phone (track-order)
    delivery-check/route.ts    GET — pincode ETD check
    admin/
      login/route.ts           POST — admin login, sets session cookie
      logout/route.ts          POST — clears session cookie
      products/route.ts        GET (list all) / POST (create product)
      products/[id]/route.ts   PATCH (status / inventory / full edit)
      orders/route.ts          GET — list all orders (admin)
      orders/[id]/route.ts     PATCH — update order status
      catalog/upload/route.ts  POST — bulk CSV/Excel upsert (admin)
  sitemap.ts, robots.ts, llms.txt/route.ts     SEO + AI-SEO

components/
  Header.tsx, Footer.tsx, ProductCard.tsx, PDPClient.tsx,
  DeliveryCheckWidget.tsx, LiraWidget.tsx, SiteChrome.tsx (storefront chrome,
    hidden on /admin routes)
  admin/
    AdminShell.tsx, ProductFormModal.tsx, CatalogTab.tsx, InventoryTab.tsx, OrdersTab.tsx

lib/
  types.ts            Product, PaymentOption, CsvRow types
  order-types.ts       Order, OrderStatus, PaymentMode types (client-safe, no fs import)
  db.ts                Postgres connection: lazy `pg.Pool` stashed on `global` (survives
                       Next.js dev hot-reload), plus a `query<T>()` helper. Reads
                       `DATABASE_URL`; throws a clear error if unset.
  catalog-store.ts     Data layer: Postgres-backed (see db/schema.sql), CSV upsert logic,
                       admin CRUD helpers (createAdminProduct, updateAdminProduct,
                       updateProductStatus, updateProductInventory, generateProductId).
                       Every exported function is `async` — callers must `await`.
  orders.ts            Data layer: Postgres-backed order store. Every exported function is
                       `async` — callers must `await`.
  admin-auth.ts        Login verification + session token (Web Crypto, Edge-compatible)
  delivery.ts          Pincode → zone → ETA lookup
  cart.ts              Client-side cart (browser storage)

middleware.ts          Protects /admin/* and /api/admin/* — redirects/blocks without
                       a valid session cookie. Runs on Next.js Edge runtime.

scripts/
  run-schema.js        Applies db/schema.sql to DATABASE_URL (`npm run db:schema`)
  migrate-to-postgres.js  One-time loader: db/catalog.json + db/orders.json → Postgres
                       (`npm run db:migrate`). Upserts by primary key — safe to re-run.

data/
  CATALOG_SCHEMA.md    Full column-by-column catalog schema reference
  sample-catalog.csv   Template file matching the schema

db/
  schema.sql           PostgreSQL schema — products + orders tables, JSONB columns for
                       embedded arrays (variants, image_urls, faq_block, order items),
                       CHECK constraints for enum fields, indexes. Source of truth for the
                       data model — see the file's header comment for design rationale.
  catalog.json         Original seed data (6 products) — one-time migration source only;
                       NOT read by the running app. See scripts/migrate-to-postgres.js.
  orders.json          Original seed data (empty `[]`) — same as above.

admin_prototype.html   Standalone HTML/JS demo of the admin UI (NOT part of the Next.js
                       app — kept only as a design reference; do not deploy this file)

README.md, DEPLOYMENT.md, LIRA_INTEGRATION.md     Human-readable docs (this file
                       supersedes them for agent/automation purposes, but they have
                       more prose detail if needed)
```

---

## 4. Data model — PostgreSQL (`db/schema.sql`)

The database has two tables, `products` and `orders`. Embedded arrays (variants, image
URLs, FAQ blocks, order line items) are stored as **JSONB columns** rather than normalized
into child tables — a deliberate simplification: the app always reads/writes these as a
single unit per product/order, never joins or filters across rows of them, so normalizing
would add join complexity with no real benefit at this scale. Scalar columns (status,
category, brand, created_at, etc.) are plain columns so SQL can filter/index on them
directly. Full rationale is in the comment header of `db/schema.sql`.

### `products` table (maps to `Product` in `lib/types.ts`)

Key columns: `product_id` (`TEXT PRIMARY KEY`, auto-generated, format
`ZM-<CATEGORY>-<code>-<num>`), `brand_sku`, `product_name`, `brand`, `slug` (`UNIQUE`),
`category`, `short_description`, `long_description`, `variants` (`JSONB` array — admin UI
only edits `variants[0]`: `size_label`, `dimensions_in`, `thickness_in`, `mrp`,
`discount_percent` [auto-calculated], `selling_price`, `inventory_count`), `firmness`,
`material_layers`, `cover_fabric`, `warranty_years`, `recommended_for` (`JSONB` string
array), `image_urls` (`JSONB`), `video_url`, `meta_title`, `meta_description`, `faq_block`
(`JSONB` `{q, a}[]`), `status` (`TEXT` with `CHECK` — **`'live' | 'draft' | 'pause'`** —
only `'live'` products appear on the storefront), `payment_options` (`JSONB`
**`('cod' | 'prepay' | 'call')[]`** — controls which payment methods checkout offers for
that product), `created_at`, `updated_at` (`TIMESTAMPTZ`).

### `orders` table (maps to `Order` in `lib/order-types.ts`)

Key columns: `order_id` (`TEXT PRIMARY KEY`), `items` (`JSONB`), `total_amount`,
`customer_name`, `customer_phone`, `delivery_address`, `pincode`, `delivery_mode`,
`payment_mode` (`TEXT` with `CHECK` — **`'Cash on Delivery' | 'Pre-Payment' | 'Call to
Order'`**), `status` (`TEXT` with `CHECK` — one of the 7-stage pipeline: **`Order Accepted →
Packing → Shipping → In-transit → Payment Pending → Payment Completed → Order Delivered`**,
`ORDER_STATUSES` constant), `eta_hours`, `created_at`.

`lib/catalog-store.ts` and `lib/orders.ts` are the only files that query these tables
directly (through `lib/db.ts`'s shared `pg.Pool`). Every exported function in those two
files is `async`; every caller in `app/` already `await`s them.

**`db/catalog.json` and `db/orders.json` are now one-time migration source files only** —
consumed by `npm run db:migrate` (`scripts/migrate-to-postgres.js`), not read by the running
app. The live data is in Postgres. Back up the database (not the JSON files) before any
deploy that could affect it — see `DEPLOYMENT.md` §1a for a cron-based `pg_dump` example.

---

## 5. Environment variables

| Variable | Default if unset | Purpose |
|---|---|---|
| `ADMIN_USERNAME` | `admin` | Admin console login username |
| `ADMIN_PASSWORD` | `zapmattress2026` | Admin console login password |
| `ADMIN_SESSION_SECRET` | `zapmattress-dev-secret-change-me` | HMAC secret signing the admin session cookie |
| `NODE_ENV` | set by Next.js tooling | `production` makes the session cookie `secure` (HTTPS-only) |
| `DATABASE_URL` | **none — required** | Postgres connection string, e.g. `postgresql://zapmattress:yourpassword@localhost:5432/zapmattress`. The app throws a clear startup error if this is unset. |
| `DATABASE_SSL` | `false` (no SSL) | Set to `true` only if connecting to a managed Postgres provider that requires SSL (Supabase, Neon, RDS). Leave unset for the self-hosted-on-VPS setup this project uses (see `DEPLOYMENT.md` §1a) — a self-hosted Postgres over `localhost` typically has no SSL configured, so SSL-on-by-default would break the connection. |

**Change `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` before exposing this to the internet.**
The defaults are public (they're in this document and in the git history of this
conversation).

No external API keys, payment gateway keys, or third-party auth provider are needed yet.
`DATABASE_URL` is the one required piece of configuration beyond the admin credentials.

---

## 6. Admin console — how it works

- `/admin/login` — a plain username/password form. POSTs to `/api/admin/login`.
- `lib/admin-auth.ts` checks credentials against `ADMIN_USERNAME`/`ADMIN_PASSWORD`, and on
  success sets an HTTP-only cookie `zm_admin_session` whose value is an HMAC-SHA256 (via Web
  Crypto, not Node's `crypto` module — this matters because `middleware.ts` runs on the Edge
  runtime, which doesn't support Node's `crypto`) of a fixed string keyed by
  `ADMIN_SESSION_SECRET`.
- `middleware.ts` matches `/admin/:path*` and `/api/admin/:path*` (excluding
  `/admin/login` and `/api/admin/login`), verifies that cookie on every request, and
  redirects (page) or 401s (API) if missing/invalid.
- This is **single-operator auth** — there's no user table, roles, or audit log. It's enough
  to keep the console off the public internet; it is not a multi-user system. If you need
  that, swap `lib/admin-auth.ts` + `middleware.ts` for a real provider (NextAuth, Clerk,
  etc.) — nothing else in the app depends on the auth internals, only on the cookie check.

---

## 7. Known limitations / what's explicitly NOT done

Be upfront about these if asked — don't claim they're solved:

1. **Self-hosted Postgres, no managed-DB backups/HA.** The database runs on the same VPS as
   the app (chosen for simplicity/cost over a managed cloud Postgres) — there's no automatic
   backup, failover, or read replica. Set up the cron `pg_dump` job in `DEPLOYMENT.md` §1a
   before relying on this in production, and consider a managed provider (RDS, Supabase,
   Neon) if uptime/backup requirements grow.
2. **No online payment gateway.** The "Pre-Payment" option is a UI/flow placeholder — when a
   customer picks it, the order is recorded with `payment_mode: 'Pre-Payment'` and
   `status: 'Payment Pending'`, but no actual payment is collected online. A human currently
   has to follow up and send a payment link manually. Wire a gateway (Razorpay/Stripe) into
   `app/api/orders/route.ts` to close this.
3. **Lira voice agent is a UI shell only.** No STT/TTS/LLM is wired in. See
   `LIRA_INTEGRATION.md` for the planned architecture (Deepgram/AssemblyAI STT, Claude via
   Anthropic API as the reasoning brain with function-calling against `/api/catalog`,
   `/api/delivery-check`, `/api/orders/lookup`, ElevenLabs/Cartesia TTS).
4. **Single-operator admin auth**, as noted in §6 — not multi-user, no audit trail.
5. **Image hosting**: seed product images point to Unsplash placeholder URLs. Replace with
   real product photography (via the admin Catalog Manager's Image URL field, or bulk CSV
   upload) before go-live.
6. **`admin_prototype.html`** in the repo root is a standalone, non-Next.js HTML/JS mockup
   used earlier in the design process. It is **not wired to the real app or data** — ignore
   it; the real admin console is `app/admin/`.

---

## 8. Running locally

Prerequisites: Node.js 20.x (or any version supporting Next.js 14 — Node 18+ works; 20.x is
what's used in production), npm, and **a local PostgreSQL 16 instance** (install via your
OS's package manager, e.g. `sudo apt-get install postgresql` on Ubuntu/Debian, or Postgres.app
on macOS).

```bash
# 1. Create a local database + user (one-time)
sudo -u postgres psql -c "CREATE USER zapmattress WITH PASSWORD 'zapmattress_dev_pw';"
sudo -u postgres psql -c "CREATE DATABASE zapmattress OWNER zapmattress;"

# 2. From the project root, set DATABASE_URL
cat > .env.local << 'EOF'
DATABASE_URL=postgresql://zapmattress:zapmattress_dev_pw@localhost:5432/zapmattress
EOF

# 3. Install deps, apply the schema, load the seed data (one-time)
npm install
npm run db:schema
npm run db:migrate

# 4. Run the dev server
npm run dev
```

Visit `http://localhost:3000`. The catalog is seeded with 6 demo products (loaded by
`npm run db:migrate` from `db/catalog.json` into Postgres) so the site is fully browsable
immediately. No `.env` entry is required for the admin login specifically — it falls back to
`admin` / `zapmattress2026` if `ADMIN_USERNAME`/`ADMIN_PASSWORD` are unset — but
`DATABASE_URL` **is** required; the app throws a startup error without it.

To test the admin console locally: go to `http://localhost:3000/admin`, log in with the
default credentials above, and use the three tabs.

To test a production-like build locally:

```bash
npm run build
npm run start     # serves on port 3000 (hardcoded via package.json's "start" script)
```

### Local smoke test (optional, recommended before any deploy)

```bash
# health check
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/              # expect 200
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/admin         # expect 307 (redirect to login, unauthenticated)
curl -s http://localhost:3000/api/catalog | head -c 200                      # expect JSON with "products"

# admin login + authenticated call
curl -s -c /tmp/zm-cookies.txt -X POST http://localhost:3000/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"zapmattress2026"}'                      # expect {"ok":true}
curl -s -b /tmp/zm-cookies.txt http://localhost:3000/api/admin/products | head -c 200
```

---

## 9. Deploying to a production VPS (Hostinger, Ubuntu 24.04 — as currently deployed)

This mirrors the exact steps already used to stand up `https://zapmattress.com/`. Full prose
version with troubleshooting notes is in `DEPLOYMENT.md`; the condensed, execution-ready
version is below.

### 9.1 One-time server prerequisites (skip if already done — check with the commands shown)

```bash
# Node.js 20.x LTS — check first: node -v
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt-get install -y nodejs

# PM2 — check first: pm2 -v
sudo npm install -g pm2

# Nginx — check first: dpkg -l | grep nginx
sudo apt-get install -y nginx

# Certbot — check first: certbot --version
sudo apt-get install -y certbot python3-certbot-nginx

# PostgreSQL 16 — check first: psql --version
sudo apt-get install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql
```

### 9.1a One-time PostgreSQL setup (self-hosted on this VPS)

```bash
sudo -u postgres psql -c "CREATE USER zapmattress WITH PASSWORD 'choose-a-strong-password';"
sudo -u postgres psql -c "CREATE DATABASE zapmattress OWNER zapmattress;"
```

Postgres defaults to listening only on `localhost` with local-only trust in `pg_hba.conf` —
leave both as-is; the app and DB run on the same machine, so there's no need to expose port
5432. See `DEPLOYMENT.md` §1a for a daily `pg_dump` backup cron example (self-hosted means
no automatic managed-DB backups).

### 9.2 Upload the app

```bash
# from your local machine (excluding node_modules/.next — they're rebuilt on the server)
rsync -avz --exclude node_modules --exclude .next ./zapmattress/ user@YOUR_VPS_IP:/var/www/zapmattress/
```

If this VPS already has an earlier, JSON-file-backed version of this site deployed: **back
up `/var/www/zapmattress/db/catalog.json` and `db/orders.json` first** (they're still the
authoritative data at that point), deploy this code over it, then run `npm run db:schema`
and `npm run db:migrate` (§9.4) to load that backed-up data into Postgres. After that, the
JSON files are historical only — Postgres is the live store.

### 9.3 Set admin credentials and database connection (do this before building)

```bash
cd /var/www/zapmattress
cat > .env.production.local << 'EOF'
ADMIN_USERNAME=youradminname
ADMIN_PASSWORD=a-strong-password-here
ADMIN_SESSION_SECRET=a-long-random-string-here
DATABASE_URL=postgresql://zapmattress:choose-a-strong-password@localhost:5432/zapmattress
EOF
```

### 9.4 Install, apply schema, migrate seed data, build, start

```bash
cd /var/www/zapmattress
npm install --production=false
npm run db:schema    # creates products + orders tables (safe to re-run — IF NOT EXISTS)
npm run db:migrate   # one-time: db/catalog.json + db/orders.json → Postgres
npm run build

pm2 start npm --name "zapmattress" -- start
pm2 save
pm2 startup   # run the printed command once, to enable auto-start on reboot
```

Verify it's running locally on the server:

```bash
curl http://localhost:3000
```

### 9.5 Nginx reverse proxy

Create `/etc/nginx/sites-available/zapmattress`:

```nginx
server {
    listen 80;
    server_name zapmattress.com www.zapmattress.com;

    client_max_body_size 20M;  # allow larger CSV/Excel catalog uploads

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/zapmattress /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 9.6 DNS

Point the domain's A records at the VPS IP (at the registrar or Hostinger's DNS panel):

| Type | Name | Value |
|---|---|---|
| A | @ | YOUR_VPS_IP |
| A | www | YOUR_VPS_IP |

### 9.7 SSL

```bash
sudo certbot --nginx -d zapmattress.com -d www.zapmattress.com
```

Certbot auto-configures Nginx for HTTPS and sets up renewal.

### 9.8 Future updates to an already-live deployment

```bash
cd /var/www/zapmattress
git pull   # or rsync new files
npm install
npm run build
pm2 restart zapmattress
```

The Postgres database is not touched by code deploys (`git pull` / `rsync` only changes
application files, never the DB). Admin-console edits (catalog/inventory/order changes)
take effect immediately with **no rebuild or restart needed** — the catalog- and
order-serving pages/APIs are all forced-dynamic (`export const dynamic = 'force-dynamic'`),
so they always read the current Postgres contents, and every write goes through `await`ed
`pg` queries with no caching layer in between.

---

## 10. Quick sanity checklist for an agent picking this up cold

1. `npm install` succeeds with no errors.
2. `npm run build` succeeds with no TypeScript errors (last verified clean on Next.js
   14.2.35 / Node 20).
3. `npm run start` (or `npm run dev`) serves the homepage at `/` with 6 seed products visible.
4. `/admin` redirects to `/admin/login` when not authenticated (middleware working).
5. Logging in with the configured admin credentials reaches the 3-tab console.
6. Creating a product in Catalog Manager immediately appears on `/catalogue` and its own
   `/product/{slug}` page without a rebuild.
7. Placing a test order from checkout, then changing its status in the Orders tab, is
   reflected on `/track-order` for that order ID.
8. `data/CATALOG_SCHEMA.md` is the source of truth for every catalog column if bulk
   CSV/Excel upload needs debugging.

If any of these fail, the most likely causes, in order: (a) `DATABASE_URL` unset or wrong —
the app throws a clear startup error naming the missing variable, check `.env`/
`.env.local`/`.env.production.local`; (b) schema not applied yet — run `npm run db:schema`;
(c) seed data not loaded — run `npm run db:migrate`; (d) stale `node_modules` — delete and
reinstall; (e) `.next` cache from a different Node version — `rm -rf .next` and rebuild;
(f) Nginx/PM2 not actually restarted after a code change in production; (g) admin env vars
not set, so login silently falls back to the hardcoded defaults (not a bug, but worth
checking if "wrong password" errors are unexpected); (h) Postgres not running — check with
`sudo systemctl status postgresql` / `pg_lsclusters`.
