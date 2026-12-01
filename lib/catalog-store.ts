import { query } from './db'
import type { Product, CsvRow, UploadResult, ProductVariant } from './types'

// ---------------------------------------------------------------------------
// Postgres-backed catalog store (see db/schema.sql for the table definition).
//
// Every exported function here is now async — callers must `await` them.
// The function *signatures* (minus the new `async`/`Promise`) are unchanged
// from the previous JSON-file version, so this is a drop-in swap for every
// caller except for adding `await`.
// ---------------------------------------------------------------------------

interface ProductRow {
  product_id: string
  brand_sku: string | null
  product_name: string
  brand: string
  slug: string
  series_name: string | null
  series_tagline: string | null
  category: string
  short_description: string
  long_description: string
  variants: ProductVariant[]
  warehouse_zone: string
  instant_delivery_eligible: boolean
  standard_eta_hours: number
  pickup_available: boolean
  firmness: string
  material_layers: string
  cover_fabric: string | null
  warranty_years: number
  trial_period_days: number
  recommended_for: string[]
  medical_tags: string[]
  image_urls: string[]
  video_url: string | null
  rating_avg: string | null
  rating_count: number | null
  meta_title: string | null
  meta_description: string | null
  faq_block: { q: string; a: string }[]
  status: Product['status']
  payment_options: Product['payment_options']
  emi_available: boolean
  created_at: Date
  updated_at: Date
}

function rowToProduct(row: ProductRow): Product {
  return {
    product_id: row.product_id,
    brand_sku: row.brand_sku || undefined,
    product_name: row.product_name,
    brand: row.brand,
    slug: row.slug,
    series_name: row.series_name || undefined,
    series_tagline: row.series_tagline || undefined,
    category: row.category,
    short_description: row.short_description,
    long_description: row.long_description,
    variants: row.variants,
    warehouse_zone: row.warehouse_zone,
    instant_delivery_eligible: row.instant_delivery_eligible,
    standard_eta_hours: row.standard_eta_hours,
    pickup_available: row.pickup_available,
    firmness: row.firmness,
    material_layers: row.material_layers,
    cover_fabric: row.cover_fabric || undefined,
    warranty_years: row.warranty_years,
    trial_period_days: row.trial_period_days,
    recommended_for: row.recommended_for,
    medical_tags: row.medical_tags,
    image_urls: row.image_urls,
    video_url: row.video_url || undefined,
    rating_avg: row.rating_avg != null ? Number(row.rating_avg) : undefined,
    rating_count: row.rating_count ?? undefined,
    meta_title: row.meta_title || undefined,
    meta_description: row.meta_description || undefined,
    faq_block: row.faq_block,
    status: row.status,
    payment_options: row.payment_options,
    emi_available: row.emi_available,
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export async function getAllProducts(opts: { activeOnly?: boolean } = {}): Promise<Product[]> {
  const rows = opts.activeOnly
    ? await query<ProductRow>(`SELECT * FROM products WHERE status = 'live' ORDER BY created_at DESC`)
    : await query<ProductRow>(`SELECT * FROM products ORDER BY created_at DESC`)
  return rows.map(rowToProduct)
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  const rows = await query<ProductRow>(`SELECT * FROM products WHERE slug = $1 LIMIT 1`, [slug])
  return rows[0] ? rowToProduct(rows[0]) : undefined
}

export async function getProductById(productId: string): Promise<Product | undefined> {
  const rows = await query<ProductRow>(`SELECT * FROM products WHERE product_id = $1 LIMIT 1`, [productId])
  return rows[0] ? rowToProduct(rows[0]) : undefined
}

export async function getCategories(): Promise<string[]> {
  const rows = await query<{ category: string }>(
    `SELECT DISTINCT category FROM products WHERE status = 'live' ORDER BY category`
  )
  return rows.map((r) => r.category)
}

export async function getBrands(): Promise<string[]> {
  const rows = await query<{ brand: string }>(
    `SELECT DISTINCT brand FROM products WHERE status = 'live' ORDER BY brand`
  )
  return rows.map((r) => r.brand)
}

// ---------------------------------------------------------------------------
// CSV Upsert Pipeline
// ---------------------------------------------------------------------------

const REQUIRED_FIELDS = [
  'product_id',
  'product_name',
  'brand',
  'category',
  'short_description',
  'long_description',
  'size_label',
  'dimensions_in',
  'thickness_in',
  'mrp',
  'discount_percent',
  'selling_price',
  'inventory_count',
  'warehouse_zone',
  'firmness',
  'material_layers',
  'warranty_years',
  'trial_period_days',
  'image_urls',
  'status',
]

function parsePipeList(value?: string): string[] {
  if (!value) return []
  return value
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
}

function parseFaqBlock(value?: string): { q: string; a: string }[] {
  if (!value) return []
  return value
    .split('||')
    .map((pair) => {
      const [q, a] = pair.split('::')
      return { q: (q || '').trim(), a: (a || '').trim() }
    })
    .filter((f) => f.q && f.a)
}

function toBool(value?: string): boolean {
  return (value || '').trim().toUpperCase() === 'TRUE'
}

function toNum(value?: string): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function parsePaymentOptions(value?: string): Product['payment_options'] {
  const valid: Product['payment_options'] = ['cod', 'prepay', 'call']
  const parsed = parsePipeList(value).map((v) => v.trim().toLowerCase()) as Product['payment_options']
  const filtered = parsed.filter((v) => valid.includes(v))
  return filtered.length > 0 ? filtered : ['cod']
}

async function upsertProductRow(product: Product): Promise<void> {
  await query(
    `INSERT INTO products (
      product_id, brand_sku, product_name, brand, slug, series_name, series_tagline,
      category, short_description, long_description, variants, warehouse_zone,
      instant_delivery_eligible, standard_eta_hours, pickup_available, firmness,
      material_layers, cover_fabric, warranty_years, trial_period_days, recommended_for,
      medical_tags, image_urls, video_url, rating_avg, rating_count, meta_title,
      meta_description, faq_block, status, payment_options, emi_available, created_at, updated_at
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
      product.product_id,
      product.brand_sku || null,
      product.product_name,
      product.brand,
      product.slug,
      product.series_name || null,
      product.series_tagline || null,
      product.category,
      product.short_description || '',
      product.long_description || '',
      JSON.stringify(product.variants),
      product.warehouse_zone || 'NCR',
      product.instant_delivery_eligible,
      product.standard_eta_hours,
      product.pickup_available,
      product.firmness || '',
      product.material_layers || '',
      product.cover_fabric || null,
      product.warranty_years,
      product.trial_period_days,
      JSON.stringify(product.recommended_for),
      JSON.stringify(product.medical_tags),
      JSON.stringify(product.image_urls),
      product.video_url || null,
      product.rating_avg ?? null,
      product.rating_count ?? null,
      product.meta_title || null,
      product.meta_description || null,
      JSON.stringify(product.faq_block || []),
      product.status || 'draft',
      JSON.stringify(product.payment_options?.length ? product.payment_options : ['cod']),
      product.emi_available,
      product.created_at,
      product.updated_at,
    ]
  )
}

/**
 * Groups raw CSV rows by product_id (one row per size variant) and
 * upserts them into Postgres.
 *
 * Rules (per project spec):
 *  - product_id exists already       -> update fields + merge/replace variants + bump updated_at
 *  - product_id is new                -> create new product, generate slug, add to nav/sitemap implicitly
 *    (nav + sitemap are derived live from getCategories()/getAllProducts(), so no separate step needed)
 *  - row missing a required field     -> reject that row, continue
 */
export async function upsertCatalogFromRows(rows: CsvRow[]): Promise<UploadResult> {
  const existingRows = await query<{ product_id: string; created_at: Date }>(
    `SELECT product_id, created_at FROM products`
  )
  const existingIds = new Map(existingRows.map((r) => [r.product_id, r.created_at]))

  const result: UploadResult = { created: [], updated: [], rejected: [], total_rows: rows.length }

  // Group valid rows by product_id -> list of variant rows
  const grouped = new Map<string, { rows: CsvRow[]; rowIndexes: number[] }>()

  rows.forEach((row, idx) => {
    const missing = REQUIRED_FIELDS.filter((f) => !row[f] || row[f].toString().trim() === '')
    if (missing.length > 0) {
      result.rejected.push({
        row: idx + 2, // +2 = header row + 1-indexed
        product_id: row.product_id || '(missing)',
        reason: `Missing required field(s): ${missing.join(', ')}`,
      })
      return
    }
    const pid = row.product_id.trim()
    if (!grouped.has(pid)) grouped.set(pid, { rows: [], rowIndexes: [] })
    grouped.get(pid)!.rows.push(row)
    grouped.get(pid)!.rowIndexes.push(idx + 2)
  })

  const now = new Date().toISOString()

  for (const [pid, { rows: variantRows }] of grouped) {
    const first = variantRows[0]

    const variants: ProductVariant[] = variantRows.map((r) => ({
      size_label: r.size_label,
      dimensions_in: r.dimensions_in,
      thickness_in: toNum(r.thickness_in),
      mrp: toNum(r.mrp),
      discount_percent: toNum(r.discount_percent),
      selling_price: toNum(r.selling_price),
      bank_offer_price: r.bank_offer_price ? toNum(r.bank_offer_price) : undefined,
      inventory_count: toNum(r.inventory_count),
    }))

    const slug = first.slug?.trim() ? slugify(first.slug) : slugify(first.product_name)

    const productData: Product = {
      product_id: pid,
      brand_sku: first.brand_sku || undefined,
      product_name: first.product_name,
      brand: first.brand,
      slug,
      series_name: first.series_name || undefined,
      series_tagline: first.series_tagline || undefined,
      category: first.category,
      short_description: first.short_description,
      long_description: first.long_description,
      variants,
      warehouse_zone: first.warehouse_zone,
      instant_delivery_eligible: toBool(first.instant_delivery_eligible),
      standard_eta_hours: toNum(first.standard_eta_hours) || 24,
      pickup_available: toBool(first.pickup_available),
      firmness: first.firmness,
      material_layers: first.material_layers,
      cover_fabric: first.cover_fabric || undefined,
      warranty_years: toNum(first.warranty_years),
      trial_period_days: toNum(first.trial_period_days),
      recommended_for: parsePipeList(first.recommended_for),
      medical_tags: parsePipeList(first.medical_tags),
      image_urls: parsePipeList(first.image_urls),
      video_url: first.video_url || undefined,
      rating_avg: first.rating_avg ? toNum(first.rating_avg) : undefined,
      rating_count: first.rating_count ? toNum(first.rating_count) : undefined,
      meta_title: first.meta_title || undefined,
      meta_description: first.meta_description || undefined,
      faq_block: parseFaqBlock(first.faq_block),
      status: (first.status as Product['status']) || 'draft',
      payment_options: parsePaymentOptions(first.payment_options),
      emi_available: toBool(first.emi_available),
      created_at: existingIds.has(pid) ? new Date(existingIds.get(pid)!).toISOString() : now,
      updated_at: now,
    }

    if (existingIds.has(pid)) {
      result.updated.push(pid)
    } else {
      result.created.push(pid)
    }
    await upsertProductRow(productData)
  }

  return result
}

export async function seedFromSampleCsvIfEmpty() {
  // No-op — initial data is loaded via `npm run db:migrate` (see
  // scripts/migrate-to-postgres.js) or `npm run db:schema` + manual seeding.
}

// ---------------------------------------------------------------------------
// Admin CRUD — used by the /admin console (single-variant product form).
// Keeps the richer multi-variant Product/ProductVariant shape underneath, but
// the admin UI edits a single primary variant per product (variants[0]).
// ---------------------------------------------------------------------------

const CATEGORY_CODE: Record<string, string> = {
  'Memory Foam': 'MEMFOAM',
  Orthopedic: 'ORTHO',
  Latex: 'LATEX',
  'Pocket Spring': 'SPRING',
  'Grid/Cooling': 'GRID',
  Foldable: 'FOLD',
}

export async function generateProductId(category: string): Promise<string> {
  const prefix = `ZM-${CATEGORY_CODE[category] || 'GEN'}-`
  let id = ''
  let exists = true
  do {
    const code = Math.random().toString(36).replace(/[^a-z0-9]/gi, '').slice(0, 3).toUpperCase()
    const num = 100 + Math.floor(Math.random() * 900)
    id = `${prefix}${code}-${num}`
    const rows = await query(`SELECT 1 FROM products WHERE product_id = $1`, [id])
    exists = rows.length > 0
  } while (exists)
  return id
}

export interface AdminProductInput {
  product_id?: string
  brand_sku?: string
  product_name: string
  brand: string
  category: string
  short_description: string
  long_description: string
  size_label: string
  dimensions_in: string
  thickness_in: number
  mrp: number
  selling_price: number
  firmness: string
  warranty_years: number
  material_layers: string
  cover_fabric?: string
  recommended_for: string[]
  inventory_count: number
  status: Product['status']
  instant_delivery_eligible: boolean
  payment_options: Product['payment_options']
  image_urls: string[]
  video_url?: string
  meta_title?: string
  meta_description?: string
  faq_block: { q: string; a: string }[]
}

function buildVariant(input: AdminProductInput): ProductVariant {
  const mrp = input.mrp || 0
  const selling_price = input.selling_price || 0
  const discount_percent = mrp > 0 && selling_price > 0 && mrp >= selling_price
    ? Math.round(((mrp - selling_price) / mrp) * 100)
    : 0
  return {
    size_label: input.size_label,
    dimensions_in: input.dimensions_in,
    thickness_in: input.thickness_in,
    mrp,
    discount_percent,
    selling_price,
    inventory_count: input.inventory_count,
  }
}

export async function createAdminProduct(input: AdminProductInput): Promise<Product> {
  const now = new Date().toISOString()
  const product_id = await generateProductId(input.category)
  const product: Product = {
    product_id,
    brand_sku: input.brand_sku || undefined,
    product_name: input.product_name,
    brand: input.brand,
    slug: slugify(input.product_name) + '-' + product_id.split('-').pop(),
    category: input.category,
    short_description: input.short_description,
    long_description: input.long_description,
    variants: [buildVariant(input)],
    warehouse_zone: 'NCR',
    instant_delivery_eligible: input.instant_delivery_eligible,
    standard_eta_hours: input.instant_delivery_eligible ? 24 : 72,
    pickup_available: true,
    firmness: input.firmness,
    material_layers: input.material_layers,
    cover_fabric: input.cover_fabric || undefined,
    warranty_years: input.warranty_years,
    trial_period_days: 100,
    recommended_for: input.recommended_for,
    medical_tags: [],
    image_urls: input.image_urls,
    video_url: input.video_url || undefined,
    meta_title: input.meta_title || undefined,
    meta_description: input.meta_description || undefined,
    faq_block: input.faq_block,
    status: input.status,
    payment_options: input.payment_options,
    emi_available: false,
    created_at: now,
    updated_at: now,
  }
  await upsertProductRow(product)
  return product
}

export async function updateAdminProduct(productId: string, input: AdminProductInput): Promise<Product | null> {
  const existing = await getProductById(productId)
  if (!existing) return null
  const updated: Product = {
    ...existing,
    brand_sku: input.brand_sku || undefined,
    product_name: input.product_name,
    brand: input.brand,
    category: input.category,
    short_description: input.short_description,
    long_description: input.long_description,
    variants: [{ ...buildVariant(input), bank_offer_price: existing.variants[0]?.bank_offer_price }],
    instant_delivery_eligible: input.instant_delivery_eligible,
    standard_eta_hours: input.instant_delivery_eligible ? 24 : existing.standard_eta_hours,
    firmness: input.firmness,
    material_layers: input.material_layers,
    cover_fabric: input.cover_fabric || undefined,
    warranty_years: input.warranty_years,
    recommended_for: input.recommended_for,
    image_urls: input.image_urls,
    video_url: input.video_url || undefined,
    meta_title: input.meta_title || undefined,
    meta_description: input.meta_description || undefined,
    faq_block: input.faq_block,
    status: input.status,
    payment_options: input.payment_options,
    updated_at: new Date().toISOString(),
  }
  await upsertProductRow(updated)
  return updated
}

export async function updateProductStatus(productId: string, status: Product['status']): Promise<Product | null> {
  const rows = await query<ProductRow>(
    `UPDATE products SET status = $2, updated_at = now() WHERE product_id = $1 RETURNING *`,
    [productId, status]
  )
  return rows[0] ? rowToProduct(rows[0]) : null
}

export async function updateProductInventory(productId: string, inventory_count: number): Promise<Product | null> {
  const existing = await getProductById(productId)
  if (!existing) return null
  const safeCount = Math.max(0, inventory_count)
  const variants = existing.variants.map((v, i) => (i === 0 ? { ...v, inventory_count: safeCount } : v))
  const rows = await query<ProductRow>(
    `UPDATE products SET variants = $2, updated_at = now() WHERE product_id = $1 RETURNING *`,
    [productId, JSON.stringify(variants)]
  )
  return rows[0] ? rowToProduct(rows[0]) : null
}
