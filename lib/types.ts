export interface ProductVariant {
  size_label: string
  dimensions_in: string
  thickness_in: number
  mrp: number
  discount_percent: number
  selling_price: number
  bank_offer_price?: number
  inventory_count: number
}

export type PaymentOption = 'cod' | 'prepay' | 'call'

export const PAYMENT_OPTION_LABELS: Record<PaymentOption, string> = {
  cod: 'Cash on Delivery',
  prepay: 'Pre-Payment',
  call: 'Call to Order',
}

export interface Product {
  product_id: string
  brand_sku?: string
  product_name: string
  brand: string
  slug: string
  series_name?: string
  series_tagline?: string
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
  cover_fabric?: string
  warranty_years: number
  trial_period_days: number
  recommended_for: string[]
  medical_tags: string[]
  image_urls: string[]
  video_url?: string
  rating_avg?: number
  rating_count?: number
  meta_title?: string
  meta_description?: string
  faq_block: { q: string; a: string }[]
  /** 'live' = visible on the storefront, 'draft' = not yet published, 'pause' = temporarily hidden */
  status: 'live' | 'draft' | 'pause'
  /** Payment methods shown on the storefront for this product. Drives the checkout options. */
  payment_options: PaymentOption[]
  emi_available: boolean
  created_at: string
  updated_at: string
}

export interface CsvRow {
  [key: string]: string
}

export interface UploadResult {
  created: string[]
  updated: string[]
  rejected: { row: number; product_id: string; reason: string }[]
  total_rows: number
}
