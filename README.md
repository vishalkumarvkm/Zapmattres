# Zapmattress.com — AI-Native E-Commerce Website + Admin Console

Full-stack Next.js e-commerce site for Zapmattress: multi-brand mattress catalogue, instant
delivery pincode checker, a checkout that offers Cash on Delivery / Pre-Payment / Call to
Order per product, order tracking, a logged-in Admin Console (Catalog Manager, Inventory,
Orders), and "Lira" — an AI voice agent UI shell present on every storefront page.

Built by ThinkMindLabs.

---

## Quick Start (local development)

This app is **PostgreSQL-backed**. You need a local Postgres instance before the first run:

```bash
# 1. Install dependencies
npm install

# 2. Point the app at a Postgres database — create .env.local:
cat > .env.local << 'EOF'
DATABASE_URL=postgresql://zapmattress:yourpassword@localhost:5432/zapmattress
EOF

# 3. Create the database/user (if you don't have one yet), then apply the schema
#    and load the seed data (one-time):
npm run db:schema
npm run db:migrate

# 4. Run the dev server
npm run dev
```

Visit `http://localhost:3000`. The catalog seed data lives in `db/catalog.json` — it's only
read by `npm run db:migrate` (a one-time load into Postgres), not by the running app.

## Build for production

```bash
npm run build
npm run start
```

See **`DEPLOYMENT.md`** for the full Hostinger VPS deployment walkthrough (PM2 + Nginx + SSL).

---

## Project Structure

```
app/                    Next.js App Router pages
  page.tsx              Home
  catalogue/             Product listing + filters
  product/[slug]/        Product detail page (PDP)
  cart/, checkout/, order-confirmation/, track-order/
  about/, faq/, delivery-check/
  admin/                Admin console: login + Catalog Manager / Inventory / Orders
  api/                   Route handlers (catalog, orders, delivery-check)
  api/admin/              Authenticated admin API (products, orders, bulk CSV upload)
  sitemap.ts, robots.ts, llms.txt/route.ts    SEO + AI-SEO

components/             Header, Footer, ProductCard, PDPClient,
                        DeliveryCheckWidget, LiraWidget (voice agent shell), SiteChrome
components/admin/       AdminShell, ProductFormModal, CatalogTab, InventoryTab, OrdersTab

lib/                    catalog-store.ts (Postgres data layer + CSV upsert + admin CRUD),
                        orders.ts (Postgres order store), order-types.ts, db.ts (pg Pool +
                        query helper), delivery.ts (pincode ETD engine), cart.ts,
                        admin-auth.ts (login/session), types.ts

middleware.ts           Gatekeeper — redirects/blocks /admin and /api/admin/* without
                        a valid admin session cookie

scripts/
  run-schema.js         Applies db/schema.sql to DATABASE_URL (npm run db:schema)
  migrate-to-postgres.js One-time loader: db/catalog.json + db/orders.json → Postgres
                        (npm run db:migrate)

data/
  CATALOG_SCHEMA.md     Full column-by-column catalog schema reference
  sample-catalog.csv    Template file matching the schema (also at /public for in-app download)

db/
  schema.sql            PostgreSQL schema (products + orders tables) — the source of truth
                        for the data model
  catalog.json          Original seed data — one-time migration source only, not read by
                        the running app (see scripts/migrate-to-postgres.js)
  orders.json           Original seed data — same as above, orders are empty by default
```

---

## Key Docs

| Doc | What it covers |
|---|---|
| `data/CATALOG_SCHEMA.md` | Every catalog column, type, and upsert rule |
| `db/schema.sql` | PostgreSQL table definitions (products, orders) with design rationale |
| `DEPLOYMENT.md` | Hostinger VPS setup — Node/PM2/Nginx/SSL **and** PostgreSQL install (§1a) |
| `LIRA_INTEGRATION.md` | How to wire real STT/TTS/LLM into the Lira voice widget |
| `PROJECT_HANDOFF.md` | Full project summary for handing this codebase to another engineer/agent |

---

## Admin Console (`/admin`)

Go to `/admin` and sign in (default: **admin** / **zapmattress2026** — change this, see
"Admin login" below). Three modules:

1. **Catalog Manager** — add/edit products one at a time (full schema: identifiers, pricing,
   specs, delivery, payment options, media, SEO), or **Bulk upload CSV/Excel** from the same
   screen for large batches. Flip a product's Live/Draft/Pause status inline from the table.
2. **Inventory** — a flat list of every product's stock count, editable inline.
3. **Orders** — every order with customer + item details (click a row to expand), and a
   status dropdown for the 7-stage pipeline: Order Accepted → Packing → Shipping → In-transit
   → Payment Pending → Payment Completed → Order Delivered.

**Payment options drive the storefront checkout.** Each product's Catalog Manager form has a
"Payment options shown on site" selector (Cash on Delivery / Pre-Payment / Call to Order).
Checkout only offers the payment methods common to every item in the cart.

### Admin login

Auth is a single operator account behind a signed session cookie — enough to keep the console
off the public internet, not a multi-user system. **Before going live**, set real values as
environment variables on the server (e.g. in PM2's env or a `.env.production.local` file) rather
than relying on the code defaults:

```bash
ADMIN_USERNAME=youradminname
ADMIN_PASSWORD=a-strong-password
ADMIN_SESSION_SECRET=a-long-random-string
```

Restart the app (`pm2 restart zapmattress`) after changing these.

### Bulk CSV/Excel upload — still supported

From the Catalog Manager, click **Bulk upload CSV/Excel** and drop a file matching the schema
in `data/CATALOG_SCHEMA.md` (template downloadable from `/sample-catalog.csv`):
- Existing `product_id` → inventory, price, and all other fields are **updated in place**.
- New `product_id` → a **new product page is created** at `/product/{slug}` and it
  automatically appears in category navigation and the sitemap (both are derived live
  from the catalog, so there's no separate "publish" step).
- Rows missing required fields are **rejected individually** with a reason shown in the
  upload summary — the rest of the file still processes.

---

## What's Built vs. What's Next

See the table at the bottom of `DEPLOYMENT.md` — short version: the full site, commerce flow,
CMS, delivery engine, PostgreSQL data layer, and SEO are complete and tested. Lira is a
working UI shell; the voice brain (STT/LLM/TTS) is scoped in `LIRA_INTEGRATION.md` as the
next sprint.
