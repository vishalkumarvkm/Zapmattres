import { PAYMENT_OPTION_LABELS, type Product } from './types'
import type { Order } from './order-types'

export interface LiraToolResult {
  success: boolean
  message: string
  data?: any
}

interface RecommendationCard {
  product_name: string
  matched_size: string
  firmness: string
  price: number
  slug: string
}

export function formatProductForLira(p: Product): string {
  const variantsText = (p.variants || [])
    .map((v) => {
      const bank = v.bank_offer_price ? `, Bank Offer: ₹${v.bank_offer_price.toLocaleString('en-IN')}` : ''
      const stock = v.inventory_count > 0 ? `${v.inventory_count} in stock` : 'Out of stock'
      return `  • ${v.size_label} (${v.dimensions_in}", ${v.thickness_in}" thick): ₹${v.selling_price.toLocaleString('en-IN')} (MRP ₹${v.mrp.toLocaleString('en-IN')}, ${v.discount_percent}% off${bank}) — ${stock}`
    })
    .join('\n')

  const payments = (p.payment_options || [])
    .map((opt) => PAYMENT_OPTION_LABELS[opt] || opt)
    .join(', ')

  const faqs = (p.faq_block || [])
    .map((f) => `  Q: ${f.q} A: ${f.a}`)
    .join('\n')

  const lines = [
    `### ${p.product_name} (ID: ${p.product_id}, Brand: ${p.brand}, Category: ${p.category}, Slug: /product/${p.slug})`,
    p.series_name ? `Series: ${p.series_name}${p.series_tagline ? ` — ${p.series_tagline}` : ''}` : '',
    `Summary: ${p.short_description}`,
    p.long_description ? `Details: ${p.long_description}` : '',
    `Firmness: ${p.firmness} | Materials: ${p.material_layers}${p.cover_fabric ? ` | Cover: ${p.cover_fabric}` : ''}`,
    `Trial: ${p.trial_period_days} days | Warranty: ${p.warranty_years} years | Rating: ${p.rating_avg ?? 'N/A'} (${p.rating_count ?? 0} reviews)`,
    p.recommended_for?.length ? `Recommended for: ${p.recommended_for.join(', ')}` : '',
    p.medical_tags?.length ? `Medical/Support tags: ${p.medical_tags.join(', ')}` : '',
    `Delivery: Zone ${p.warehouse_zone}, Instant 24h: ${p.instant_delivery_eligible ? 'Yes' : 'No'}, Standard ETA: ${p.standard_eta_hours}h, Store Pickup: ${p.pickup_available ? 'Yes' : 'No'}`,
    `Payment options: ${payments || 'Cash on Delivery'} | EMI available: ${p.emi_available ? 'Yes' : 'No'}`,
    variantsText ? `Sizes & Pricing:\n${variantsText}` : '',
    faqs ? `FAQs:\n${faqs}` : '',
  ]

  return lines.filter(Boolean).join('\n')
}

function formatOrderForLira(order: Order): string {
  const itemsText = (order.items || [])
    .map((it) => `${it.quantity}x ${it.product_name} (${it.size_label}) @ ₹${Number(it.selling_price).toLocaleString('en-IN')}`)
    .join(', ')

  return [
    `Order #${order.order_id} — Status: ${order.status}`,
    `Customer: ${order.customer_name} (${order.customer_phone})`,
    `Items: ${itemsText || 'N/A'}`,
    `Total: ₹${Number(order.total_amount).toLocaleString('en-IN')} | Payment: ${order.payment_mode}`,
    `Delivery: ${order.delivery_mode} to ${order.delivery_address} (Pincode ${order.pincode}) | ETA: ${order.eta_hours}h`,
    `Placed at: ${order.created_at}`,
  ].join('\n')
}

function toRecommendationCards(products: Product[], preferredSize?: string): RecommendationCard[] {
  return products.slice(0, 3).map((p) => {
    const variants = p.variants || []
    const matched =
      (preferredSize
        ? variants.find((v) => v.size_label.toLowerCase().includes(preferredSize.toLowerCase()))
        : undefined) || variants[0]

    return {
      product_name: p.product_name,
      matched_size: matched?.size_label || 'Queen',
      firmness: p.firmness,
      price: matched?.selling_price || 0,
      slug: p.slug,
    }
  })
}

async function fetchCatalogProducts(): Promise<Product[]> {
  const res = await fetch('/api/catalog')
  if (!res.ok) throw new Error('Failed to load catalog')
  const json = await res.json()
  return (json.products || []) as Product[]
}

export async function executeLiraTool(
  name: string,
  args: Record<string, any>
): Promise<LiraToolResult> {
  try {
    switch (name) {
      case 'recommendMattress':
      case 'get_catalog':
      case 'list_all_mattresses':
      case 'listAllMattresses': {
        const products = await fetchCatalogProducts()
        const category = String(args.category || '').toLowerCase()
        const firmness = String(args.firmness || '').toLowerCase()
        const size = String(args.size || '').trim()
        const query = String(args.query || '').toLowerCase()
        const maxBudget = typeof args.maxBudget === 'number' ? args.maxBudget : undefined

        let filtered = products.filter((p) => {
          if (category && !p.category.toLowerCase().includes(category)) return false
          if (firmness && !p.firmness.toLowerCase().includes(firmness)) return false
          if (size) {
            const hasSize = (p.variants || []).some((v) =>
              v.size_label.toLowerCase().includes(size.toLowerCase())
            )
            if (!hasSize) return false
          }
          if (query) {
            const faqText = (p.faq_block || []).map((f) => `${f.q} ${f.a}`).join(' ')
            const haystack = [
              p.product_name,
              p.brand,
              p.series_name,
              p.category,
              p.short_description,
              p.long_description,
              p.firmness,
              p.material_layers,
              p.cover_fabric,
              ...(p.recommended_for || []),
              ...(p.medical_tags || []),
              faqText,
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()
            if (!haystack.includes(query)) return false
          }
          if (maxBudget) {
            const hasAffordable = (p.variants || []).some((v) => v.selling_price <= maxBudget)
            if (!hasAffordable) return false
          }
          return true
        })

        const exactMatch = filtered.length > 0
        if (!exactMatch) {
          filtered = products
        }

        const cards = toRecommendationCards(filtered, size)
        const detailedText = filtered.slice(0, 3).map(formatProductForLira).join('\n\n')
        return {
          success: true,
          message: `${exactMatch ? `Found ${filtered.length} matching mattress(es)` : 'No exact match; showing top catalog options'}:\n\n${detailedText}`,
          data: cards,
        }
      }

      case 'get_mattress_details': {
        const products = await fetchCatalogProducts()
        const search = String(args.productName || '').toLowerCase()
        const size = String(args.size || '').trim()
        const matches = products.filter(
          (p) =>
            p.product_name.toLowerCase().includes(search) ||
            p.slug.toLowerCase().includes(search) ||
            p.brand.toLowerCase().includes(search) ||
            p.product_id.toLowerCase().includes(search)
        )
        const chosen = matches.length > 0 ? matches : products.slice(0, 2)
        const cards = toRecommendationCards(chosen, size)
        const detailedText = chosen.map(formatProductForLira).join('\n\n')
        return {
          success: matches.length > 0,
          message:
            matches.length > 0
              ? `Full details for ${chosen.map((p) => p.product_name).join(', ')}:\n\n${detailedText}`
              : `Could not find "${args.productName}". Available options:\n\n${detailedText}`,
          data: cards,
        }
      }

      case 'check_delivery_availability':
      case 'checkDeliveryAvailability': {
        const pincode = String(args.pincode || '').trim()
        const res = await fetch(`/api/delivery-check?pincode=${encodeURIComponent(pincode)}`)
        const data = await res.json()
        return {
          success: Boolean(data.covered),
          message: data.message || 'Checked delivery availability.',
          data,
        }
      }

      case 'track_order':
      case 'check_order_status':
      case 'checkOrderStatus': {
        const orderId = String(args.orderId || args.order_id || '').trim()
        const phone = String(args.phone || '').trim()
        if (!orderId && !phone) {
          return {
            success: false,
            message: 'Please provide an order ID or phone number to look up the order.',
          }
        }
        const param = orderId
          ? `order_id=${encodeURIComponent(orderId)}`
          : `phone=${encodeURIComponent(phone)}`
        const res = await fetch(`/api/orders/lookup?${param}`)
        if (!res.ok) {
          return {
            success: false,
            message: 'No matching order was found for that order ID or phone number.',
          }
        }
        const json = await res.json()
        const orders: Order[] = json.order
          ? [json.order]
          : Array.isArray(json.orders)
          ? json.orders
          : []
        if (orders.length === 0) {
          return {
            success: false,
            message: 'No orders found for that phone number.',
          }
        }
        return {
          success: true,
          message: orders.map(formatOrderForLira).join('\n\n'),
          data: orders[0],
        }
      }

      default:
        return {
          success: false,
          message: `Unknown tool: ${name}`,
        }
    }
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Tool execution failed.',
    }
  }
}
