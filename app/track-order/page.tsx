'use client'

import { useState } from 'react'
import type { Order } from '@/lib/order-types'
import { ORDER_STATUSES } from '@/lib/order-types'

export default function TrackOrderPage() {
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<'order_id' | 'phone'>('order_id')
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSearch = async () => {
    setError('')
    setOrders([])
    if (!query) return
    setLoading(true)
    try {
      const param = mode === 'order_id' ? `order_id=${query}` : `phone=${query}`
      const res = await fetch(`/api/orders/lookup?${param}`)
      const data = await res.json()
      if (data.order) setOrders([data.order])
      else if (data.orders) setOrders(data.orders)
      else setError(data.error || 'No orders found.')
      if ((data.orders && data.orders.length === 0)) setError('No orders found for this phone number.')
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container-page max-w-xl py-10">
      <h1 className="text-2xl font-bold text-ink">Track Your Order</h1>

      <div className="mt-5 flex gap-2 text-sm">
        <button
          onClick={() => setMode('order_id')}
          className={`rounded-full px-4 py-1.5 font-medium ${mode === 'order_id' ? 'bg-primary text-white' : 'bg-surface-alt text-ink-muted'}`}
        >
          By Order ID
        </button>
        <button
          onClick={() => setMode('phone')}
          className={`rounded-full px-4 py-1.5 font-medium ${mode === 'phone' ? 'bg-primary text-white' : 'bg-surface-alt text-ink-muted'}`}
        >
          By Phone Number
        </button>
      </div>

      <div className="mt-4 flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          placeholder={mode === 'order_id' ? 'e.g. ZM1A2B3C4D' : 'Registered phone number'}
          className="flex-1 rounded-full border border-border px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
        />
        <button
          onClick={handleSearch}
          disabled={loading}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
        >
          {loading ? '...' : 'Search'}
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      {orders.map((order) => (
        <div key={order.order_id} className="mt-6 rounded-xl border border-border p-5">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-ink">#{order.order_id}</p>
            <span className="text-xs text-ink-soft">{new Date(order.created_at).toLocaleDateString('en-IN')}</span>
          </div>

          <div className="mt-5 flex items-center overflow-x-auto pb-1">
            {ORDER_STATUSES.map((step, i) => {
              const currentIdx = ORDER_STATUSES.indexOf(order.status)
              const done = i <= currentIdx
              return (
                <div key={step} className="flex flex-1 items-center last:flex-none">
                  <div className="flex flex-col items-center">
                    <div className={`h-3 w-3 flex-none rounded-full ${done ? 'bg-primary' : 'bg-border'}`} />
                    <span className={`mt-1.5 w-20 whitespace-nowrap text-center text-[10px] ${done ? 'font-semibold text-ink' : 'text-ink-soft'}`}>
                      {step}
                    </span>
                  </div>
                  {i < ORDER_STATUSES.length - 1 && (
                    <div className={`mx-1 h-0.5 flex-1 ${i < currentIdx ? 'bg-primary' : 'bg-border'}`} />
                  )}
                </div>
              )
            })}
          </div>

          <div className="mt-5 border-t border-border pt-4 text-sm">
            <p className="text-ink-muted">Delivering to {order.delivery_address}, {order.pincode}</p>
            <p className="mt-1 font-semibold text-ink">
              Total: ₹{order.total_amount.toLocaleString('en-IN')} ({order.payment_mode})
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
