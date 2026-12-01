import type { Product } from './types'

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
          if (query) {
            const haystack = `${p.product_name} ${p.category} ${p.short_description} ${p.firmness} ${(p.recommended_for || []).join(' ')}`.toLowerCase()
            if (!haystack.includes(query)) return false
          }
          if (maxBudget) {
            const hasAffordable = (p.variants || []).some((v) => v.selling_price <= maxBudget)
            if (!hasAffordable) return false
          }
          return true
        })

        if (filtered.length === 0) {
          filtered = products
        }

        const cards = toRecommendationCards(filtered, size)
        return {
          success: true,
          message: `Found ${cards.length} matching mattress(es).`,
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
            p.slug.toLowerCase().includes(search)
        )
        const cards = toRecommendationCards(matches.length > 0 ? matches : products.slice(0, 2), size)
        return {
          success: matches.length > 0,
          message:
            matches.length > 0
              ? `Details for ${cards[0].product_name}.`
              : `Could not find "${args.productName}", showing top options instead.`,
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
        const order = json.order || (Array.isArray(json.orders) ? json.orders[0] : null)
        if (!order) {
          return {
            success: false,
            message: 'No orders found for that phone number.',
          }
        }
        return {
          success: true,
          message: `Order ${order.order_id} is currently ${order.status}.`,
          data: order,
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
