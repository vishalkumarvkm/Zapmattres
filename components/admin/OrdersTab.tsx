'use client'

import { Fragment, useState } from 'react'
import type { Order, OrderStatus } from '@/lib/order-types'
import { ORDER_STATUSES } from '@/lib/order-types'

const STATUS_CLASS: Record<OrderStatus, string> = {
  'Order Accepted': 'bg-primary-light text-primary',
  Packing: 'bg-primary-light text-primary',
  Shipping: 'bg-primary-light text-primary',
  'In-transit': 'bg-primary-light text-primary',
  'Payment Pending': 'bg-amber-50 text-amber-700',
  'Payment Completed': 'bg-accent-light text-accent',
  'Order Delivered': 'bg-accent-light text-accent',
}

export default function OrdersTab({
  orders,
  onRefresh,
}: {
  orders: Order[]
  onRefresh: () => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    onRefresh()
  }

  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-border bg-surface-alt px-6 py-4">
        <h1 className="text-lg font-bold text-ink">Orders</h1>
        <p className="text-xs text-ink-muted">Click a row for customer &amp; item details. Change status from the dropdown.</p>
      </div>

      <div className="p-6">
        <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Payment mode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((o) => {
                const open = openId === o.order_id
                return (
                  <Fragment key={o.order_id}>
                    <tr
                      onClick={() => setOpenId(open ? null : o.order_id)}
                      className="cursor-pointer hover:bg-surface-alt"
                    >
                      <td className="px-4 py-3 font-mono text-xs">{o.order_id}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{o.customer_name}</p>
                        <p className="text-xs text-ink-muted">{o.customer_phone}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold">₹{o.total_amount.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3">{o.payment_mode}</td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={o.status}
                          onChange={(e) => handleStatusChange(o.order_id, e.target.value as OrderStatus)}
                          className={`rounded-full border-none px-2.5 py-1.5 text-xs font-semibold ${STATUS_CLASS[o.status]}`}
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-soft">{new Date(o.created_at).toLocaleDateString('en-IN')}</td>
                    </tr>
                    {open && (
                      <tr className="bg-surface-alt">
                        <td colSpan={6} className="px-6 py-4">
                          <div className="grid gap-5 sm:grid-cols-3">
                            <div>
                              <h4 className="mb-1.5 text-[11px] font-bold uppercase text-ink-soft">Customer</h4>
                              <p className="text-sm text-ink">
                                {o.customer_name}
                                <br />
                                {o.customer_phone}
                              </p>
                            </div>
                            <div>
                              <h4 className="mb-1.5 text-[11px] font-bold uppercase text-ink-soft">Delivery address</h4>
                              <p className="text-sm text-ink">
                                {o.delivery_address}, {o.pincode}
                              </p>
                            </div>
                            <div>
                              <h4 className="mb-1.5 text-[11px] font-bold uppercase text-ink-soft">Items</h4>
                              <ul className="space-y-1 text-sm text-ink">
                                {o.items.map((item, i) => (
                                  <li key={i} className="flex justify-between gap-3 border-b border-dashed border-border pb-1 last:border-none">
                                    <span>
                                      {item.product_name} ({item.size_label}) × {item.quantity}
                                      <br />
                                      <span className="font-mono text-[10px] text-ink-soft">{item.product_id}</span>
                                    </span>
                                    <span className="flex-none font-semibold">
                                      ₹{(item.selling_price * item.quantity).toLocaleString('en-IN')}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-soft">
                    No orders yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
