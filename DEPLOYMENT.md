# Deploying Zapmattress to Hostinger VPS

This guide deploys the Next.js app on a Hostinger VPS using **Node.js + PM2 + Nginx** (standard production setup for a Next.js app — no serverless platform needed).

---

## 1. Server Prerequisites

SSH into your Hostinger VPS (Ubuntu 22.04 recommended) and install:

```bash
# Node.js 20.x LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt-get install -y nodejs

# PM2 (process manager — keeps the app alive, restarts on crash/reboot)
sudo npm install -g pm2

# Nginx (reverse proxy)
sudo apt-get install -y nginx

# Certbot (free SSL)
sudo apt-get install -y certbot python3-certbot-nginx

# PostgreSQL 16 (self-hosted on this same VPS — see §1a)
sudo apt-get install -y postgresql postgresql-contrib
```

---

## 1a. PostgreSQL Setup (on this VPS)

The app now stores its catalog and orders in Postgres instead of flat JSON files. This
project runs Postgres **on the same VPS as the app** (not a managed cloud DB), connecting
over `localhost` with no SSL — the simplest, lowest-cost setup for a single-server deploy.

```bash
sudo systemctl enable postgresql
sudo systemctl start postgresql

# Create the app's database and user (run as the postgres OS user)
sudo -u postgres psql -c "CREATE USER zapmattress WITH PASSWORD 'choose-a-strong-password';"
sudo -u postgres psql -c "CREATE DATABASE zapmattress OWNER zapmattress;"
```

By default Postgres only listens on `localhost` (see `/etc/postgresql/16/main/postgresql.conf`,
`listen_addresses = 'localhost'`) and `pg_hba.conf` only trusts local connections — **leave
both as-is**. The app and the database run on the same machine, so there is no need to open
Postgres's port 5432 to the internet; doing so would just be unnecessary attack surface.

Add the connection string to `.env.production.local` (see §2 below):

```bash
DATABASE_URL=postgresql://zapmattress:choose-a-strong-password@localhost:5432/zapmattress
```

Then, from `/var/www/zapmattress`, apply the schema and (first deploy only) migrate the
seed data:

```bash
npm run db:schema    # creates the products + orders tables
npm run db:migrate   # one-time: loads db/catalog.json / db/orders.json into Postgres
```

`db:migrate` is safe to re-run (it upserts by primary key), but you only need it once — after
that, all reads/writes go straight through the app to Postgres, and `db/catalog.json` /
`db/orders.json` become historical reference files, not the live data source.

**Backups.** Since this is self-hosted (not a managed DB with automatic backups), set up a
daily dump via cron:

```bash
# /etc/cron.d/zapmattress-db-backup
0 3 * * * postgres pg_dump zapmattress | gzip > /var/backups/zapmattress-$(date +\%F).sql.gz
```

(Prune old backups periodically — this one-liner doesn't rotate them for you.)

---

## 2. Upload & Build the App

```bash
# From your local machine, upload the project (excluding node_modules)
rsync -avz --exclude node_modules --exclude .next ./zapmattress/ user@your-vps-ip:/var/www/zapmattress/

# On the VPS
cd /var/www/zapmattress
npm install --production=false
```

**Set the admin console credentials and database connection before building.** Create
`.env.production.local` in the project root (never commit this file):

```bash
cat > .env.production.local << 'EOF'
ADMIN_USERNAME=youradminname
ADMIN_PASSWORD=a-strong-password-here
ADMIN_SESSION_SECRET=a-long-random-string-here
DATABASE_URL=postgresql://zapmattress:choose-a-strong-password@localhost:5432/zapmattress
EOF
```

Then build:

```bash
npm run build
```

---

## 3. Start with PM2

```bash
pm2 start npm --name "zapmattress" -- start
pm2 save
pm2 startup   # follow the printed command to enable auto-start on reboot
```

Verify it's running on port 3000:
```bash
curl http://localhost:3000
```

---

## 4. Nginx Reverse Proxy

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

---

## 5. SSL (HTTPS)

```bash
sudo certbot --nginx -d zapmattress.com -d www.zapmattress.com
```

Certbot auto-configures Nginx for HTTPS and sets up renewal.

---

## 6. DNS

Point your domain's **A record** to the Hostinger VPS IP address (in your domain registrar or Hostinger's DNS panel):

| Type | Name | Value |
|---|---|---|
| A | @ | your-vps-ip |
| A | www | your-vps-ip |

---

## 7. Updating the Site (future deploys)

```bash
cd /var/www/zapmattress
git pull   # or rsync new files
npm install
npm run build
pm2 restart zapmattress
```

**This zip adds PostgreSQL as the data store** (previously flat JSON files), the Admin
Console, and the new catalog fields (`brand_sku`, `payment_options`, and `status` values
`live`/`draft`/`pause` in place of `active`/`draft`/`discontinued`). If your VPS already has
an earlier (JSON-file-backed) version of this site running:

1. Back up `db/catalog.json` and `db/orders.json` first (they are still the source of your
   current real data at this point).
2. Deploy this zip over the old one.
3. Follow §1a to install Postgres, create the database, and run `npm run db:schema` then
   `npm run db:migrate` — this loads the backed-up JSON data into Postgres.
4. Do the `.env.production.local` step in §2 (now includes `DATABASE_URL`) before
   `npm run build`, since without it the app won't start (no admin login fallback exists
   once Postgres is required) and the admin console would otherwise fall back to the
   default `admin` / `zapmattress2026` login shipped in this build.

---

## 8. Data Persistence — Important

This build is **Postgres-backed** (self-hosted on this VPS — see §1a). `db/schema.sql`
defines two tables, `products` and `orders`; embedded arrays (variants, image URLs, FAQ
blocks, order line items) are stored as `JSONB` columns rather than normalized into child
tables — a deliberate simplification since the app always reads/writes them as a single
unit per product/order (see the comment header in `db/schema.sql` for the full rationale).

`lib/catalog-store.ts` and `lib/orders.ts` are the only files that talk to the database
directly, through `lib/db.ts`'s shared connection pool. Every exported function in those
two files is `async` — if you ever touch this code, remember every caller must `await` it.

`db/catalog.json` and `db/orders.json` are now **one-time migration source files only**
(consumed by `npm run db:migrate` — see §1a). Once that's run, the live data lives in
Postgres; the JSON files are not read by the running app and will drift out of date — don't
treat them as current.

**Backups** are your responsibility since this is self-hosted, not a managed DB — see the
cron example in §1a. Set it up before you have real customer orders in the table.

---

## 9. Swapping Placeholder Images

Product images in the seed data point to Unsplash placeholders. Before going live, update `image_urls` in your catalog CSV to real product photography hosted on your own CDN/storage (Hostinger object storage, Cloudinary, or S3/CloudFront) — re-upload the catalog via `/admin` to apply.

---

## 10. What's Wired vs. What's a Placeholder

| Feature | Status |
|---|---|
| Full site (home, catalogue, PDP, cart, checkout, confirmation, tracking, about, FAQ) | ✅ Fully built & functional |
| Admin console (`/admin`): Catalog Manager, Inventory, Orders — behind login | ✅ Fully built & functional |
| CSV/Excel bulk catalog upload with upsert logic (inside Catalog Manager) | ✅ Fully built & functional |
| Per-product payment options (COD / Pre-Payment / Call to Order) driving checkout | ✅ Fully functional |
| Delivery pincode check | ✅ Functional (demo pincode-zone map — extend `lib/delivery.ts` with your real serviceable-area list) |
| SEO (metadata, sitemap, robots.txt, JSON-LD, llms.txt) | ✅ Fully built |
| **Lira voice agent** | 🟡 UI shell only (floating button, modal, quick actions, mic animation). **No STT/TTS/LLM wired yet** — see `/LIRA_INTEGRATION.md` for the integration plan once you're ready to connect real voice AI. |
| Online payment gateway for the "Pre-Payment" option | 🟡 UI/flow in place (checkout + order record), but no payment gateway is wired yet — a team member currently has to send the payment link manually. Wire Razorpay/Stripe into `app/api/orders/route.ts` when ready. |
| Admin auth | 🟡 Single hardcoded operator account behind a signed cookie (env-configurable) — enough to keep the console private, not a multi-user system. Swap for a real auth provider if you need per-operator logins/audit trails. |
| Data store | ✅ PostgreSQL 16, self-hosted on this VPS — see §1a and §8 |
