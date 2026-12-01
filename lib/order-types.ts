// Pure types/constants for orders — safe to import from client components.
// Persistence (fs-backed) lives in lib/orders.ts, which is server-only.

export interface OrderItem {
  product_id: string
  product_name: string
  size_label: string
  selling_price: number
  quantity: number
}

export type OrderStatus =
  | 'Order Accepted'
  | 'Packing'
  | 'Shipping'
  | 'In-transit'
  | 'Payment Pending'
  | 'Payment Completed'
  | 'Order Delivered'

export const ORDER_STATUSES: OrderStatus[] = [
  'Order Accepted',
  'Packing',
  'Shipping',
  'In-transit',
  'Payment Pending',
  'Payment Completed',
  'Order Delivered',
]

export type PaymentMode = 'Cash on Delivery' | 'Pre-Payment' | 'Call to Order'

export interface Order {
  order_id: string
  items: OrderItem[]
  total_amount: number
  customer_name: string
  customer_phone: string
  delivery_address: string
  pincode: string
  delivery_mode: 'instant_home' | 'store_pickup'
  payment_mode: PaymentMode
  status: OrderStatus
  eta_hours: number
  created_at: string
}
