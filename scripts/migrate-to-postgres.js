// One-time migration: copies db/catalog.json and db/orders.json into Postgres.
// Usage: npm run db:migrate   (reads .env / .env.local via `dotenv/config`)
//
// Safe to re-run: every row is upserted on its primary key (product_id /
// order_id), so running this twice just re-syncs the same rows rather than
// duplicating them. Run `npm run db:schema` first if the tables don't exist yet.

const fs = require('fs')
const path = require('path')
const { Pool } = require('pg')

async function main() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    console.error(
      'DATABASE_URL is not set. Add it to .env (or .env.local) first, e.g.\n' +
        '  DATABASE_URL=postgresql://zapmattress:yourpassword@localhost:5432/zapmattress'
    )
    process.exit(1)
  }

  const pool = new Pool({
    connectionString,
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  })

  const catalogPath = path.join(__dirname, '..', 'db', 'catalog.json')
  const ordersPath = path.join(__dirname, '..', 'db', 'orders.json')

  try {
    // ---- Products ----
    const products = fs.existsSync(catalogPath)
      ? JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
      : []

    console.log(`Migrating ${products.length} product(s) from db/catalog.json ...`)
    for (const p of products) {
      await pool.query(
        `INSERT INTO products (
          product_id, brand_sku, product_name, brand, slug, series_name, series_tagline,
          category, short_description, long_description, variants, warehouse_zone,
          instant_delivery_eligible, standard_eta_hours, pickup_available, firmness,
          material_layers, cover_fabric, warranty_years, trial_period_days, recommended_for,
          medical_tags, image_urls, video_url, rating_avg, rating_count, meta_title,
          meta_description, faq_block, status, payment_options, emi_available,
          created_at, updated_at
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,
          $22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34
        )
        ON CONFLICT (product_id) DO UPDATE SET
          brand_sku = EXCLUDED.brand_sku,
          product_name = EXCLUDED.product_name,
          brand = EXCLUDED.brand,
          slug = EXCLUDED.slug,
          series_name = EXCLUDED.series_name,
          series_tagline = EXCLUDED.series_tagline,
          category = EXCLUDED.category,
          short_description = EXCLUDED.short_description,
          long_description = EXCLUDED.long_description,
          variants = EXCLUDED.variants,
          warehouse_zone = EXCLUDED.warehouse_zone,
          instant_delivery_eligible = EXCLUDED.instant_delivery_eligible,
          standard_eta_hours = EXCLUDED.standard_eta_hours,
          pickup_available = EXCLUDED.pickup_available,
          firmness = EXCLUDED.firmness,
          material_layers = EXCLUDED.material_layers,
          cover_fabric = EXCLUDED.cover_fabric,
          warranty_years = EXCLUDED.warranty_years,
          trial_period_days = EXCLUDED.trial_period_days,
          recommended_for = EXCLUDED.recommended_for,
          medical_tags = EXCLUDED.medical_tags,
          image_urls = EXCLUDED.image_urls,
          video_url = EXCLUDED.video_url,
          rating_avg = EXCLUDED.rating_avg,
          rating_count = EXCLUDED.rating_count,
          meta_title = EXCLUDED.meta_title,
          meta_description = EXCLUDED.meta_description,
          faq_block = EXCLUDED.faq_block,
          status = EXCLUDED.status,
          payment_options = EXCLUDED.payment_options,
          emi_available = EXCLUDED.emi_available,
          updated_at = EXCLUDED.updated_at`,
        [
          p.product_id,
          p.brand_sku || null,
          p.product_name,
          p.brand,
          p.slug,
          p.series_name || null,
          p.series_tagline || null,
          p.category,
          p.short_description || '',
          p.long_description || '',
          JSON.stringify(p.variants || []),
          p.warehouse_zone || 'NCR',
          p.instant_delivery_eligible !== false,
          p.standard_eta_hours ?? 72,
          p.pickup_available !== false,
          p.firmness || '',
          p.material_layers || '',
          p.cover_fabric || null,
          p.warranty_years ?? 0,
          p.trial_period_days ?? 100,
          JSON.stringify(p.recommended_for || []),
          JSON.stringify(p.medical_tags || []),
          JSON.stringify(p.image_urls || []),
          p.video_url || null,
          p.rating_avg ?? null,
          p.rating_count ?? null,
          p.meta_title || null,
          p.meta_description || null,
          JSON.stringify(p.faq_block || []),
          p.status || 'draft',
          JSON.stringify(p.payment_options || ['cod']),
          !!p.emi_available,
          p.created_at || new Date().toISOString(),
          p.updated_at || new Date().toISOString(),
        ]
      )
    }
    console.log(`  Done — ${products.length} product(s) upserted.`)

    // ---- Orders ----
    const orders = fs.existsSync(ordersPath) ? JSON.parse(fs.readFileSync(ordersPath, 'utf8')) : []

    console.log(`Migrating ${orders.length} order(s) from db/orders.json ...`)
    for (const o of orders) {
      await pool.query(
        `INSERT INTO orders (
          order_id, items, total_amount, customer_name, customer_phone, delivery_address,
          pincode, delivery_mode, payment_mode, status, eta_hours, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT (order_id) DO UPDATE SET
          items = EXCLUDED.items,
          total_amount = EXCLUDED.total_amount,
          customer_name = EXCLUDED.customer_name,
          customer_phone = EXCLUDED.customer_phone,
          delivery_address = EXCLUDED.delivery_address,
          pincode = EXCLUDED.pincode,
          delivery_mode = EXCLUDED.delivery_mode,
          payment_mode = EXCLUDED.payment_mode,
          status = EXCLUDED.status,
          eta_hours = EXCLUDED.eta_hours`,
        [
          o.order_id,
          JSON.stringify(o.items || []),
          o.total_amount,
          o.customer_name,
          o.customer_phone,
          o.delivery_address,
          o.pincode,
          o.delivery_mode || 'instant_home',
          o.payment_mode || 'Cash on Delivery',
          o.status || 'Order Accepted',
          o.eta_hours ?? 72,
          o.created_at || new Date().toISOString(),
        ]
      )
    }
    console.log(`  Done — ${orders.length} order(s) upserted.`)

    console.log('Migration complete.')
  } catch (err) {
    console.error('Migration failed:', err.message)
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

main()
