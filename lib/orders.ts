import { nanoid } from 'nanoid'
import { query } from './db'
import type { Order, OrderStatus } from './order-types'

// Re-export so existing server-side imports of these from '@/lib/orders' keep working.
export type { OrderItem, OrderStatus, PaymentMode, Order } from './order-types'
export { ORDER_STATUSES } from './order-types'

// ---------------------------------------------------------------------------
// Postgres-backed order store (see db/schema.sql). All functions are async —
// callers must `await` them.
// ---------------------------------------------------------------------------

interface OrderRow {
  order_id: string
  items: Order['items']
  total_amount: string
  customer_name: string
  customer_phone: string
  delivery_address: string
  pincode: string
  delivery_mode: Order['delivery_mode']
  payment_mode: Order['payment_mode']
  status: OrderStatus
  eta_hours: number
  created_at: Date
}

function rowToOrder(row: OrderRow): Order {
  return {
    order_id: row.order_id,
    items: row.items,
    total_amount: Number(row.total_amount),
    customer_name: row.customer_name,
    customer_phone: row.customer_phone,
    delivery_address: row.delivery_address,
    pincode: row.pincode,
    delivery_mode: row.delivery_mode,
    payment_mode: row.payment_mode,
    status: row.status,
    eta_hours: row.eta_hours,
    created_at: new Date(row.created_at).toISOString(),
  }
}

export async function createOrder(
  data: Omit<Order, 'order_id' | 'status' | 'created_at'>
): Promise<Order> {
  // Orders paid online start in "Payment Pending" until confirmed; COD / call orders start "Order Accepted".
  const initialStatus: OrderStatus = data.payment_mode === 'Pre-Payment' ? 'Payment Pending' : 'Order Accepted'
  const order: Order = {
    ...data,
    order_id: `ZM${nanoid(8).toUpperCase()}`,
    status: initialStatus,
    created_at: new Date().toISOString(),
  }
  await query(
    `INSERT INTO orders (
      order_id, items, total_amount, customer_name, customer_phone, delivery_address,
      pincode, delivery_mode, payment_mode, status, eta_hours, created_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [
      order.order_id,
      JSON.stringify(order.items),
      order.total_amount,
      order.customer_name,
      order.customer_phone,
      order.delivery_address,
      order.pincode,
      order.delivery_mode,
      order.payment_mode,
      order.status,
      order.eta_hours,
      order.created_at,
    ]
  )
  return order
}

export async function getOrderById(orderId: string): Promise<Order | undefined> {
  const rows = await query<OrderRow>(`SELECT * FROM orders WHERE order_id = $1 LIMIT 1`, [orderId])
  return rows[0] ? rowToOrder(rows[0]) : undefined
}

export async function getOrderByPhone(phone: string): Promise<Order[]> {
  const rows = await query<OrderRow>(
    `SELECT * FROM orders WHERE customer_phone = $1 ORDER BY created_at DESC`,
    [phone]
  )
  return rows.map(rowToOrder)
}

export async function getAllOrders(): Promise<Order[]> {
  const rows = await query<OrderRow>(`SELECT * FROM orders ORDER BY created_at DESC`)
  return rows.map(rowToOrder)
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order | null> {
  const rows = await query<OrderRow>(
    `UPDATE orders SET status = $2 WHERE order_id = $1 RETURNING *`,
    [orderId, status]
  )
  return rows[0] ? rowToOrder(rows[0]) : null
}
