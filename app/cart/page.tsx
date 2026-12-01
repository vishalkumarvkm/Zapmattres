'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getCart, updateQuantity, removeFromCart, cartTotal, type CartItem } from '@/lib/cart'

export default function CartPage() {
  const [cart, setCart] = useState<CartItem[]>([])

  useEffect(() => {
    const load = () => setCart(getCart())
    load()
    window.addEventListener('cart-updated', load)
    return () => window.removeEventListener('cart-updated', load)
  }, [])

  const total = cartTotal(cart)

  if (cart.length === 0) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-xl font-bold text-ink">Your cart is empty</h1>
        <p className="mt-2 text-sm text-ink-muted">Browse our catalogue or ask Lira to recommend a mattress.</p>
        <Link href="/catalogue" className="mt-5 inline-block rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white">
          Shop Mattresses
        </Link>
      </div>
    )
  }

  return (
    <div className="container-page py-8">
      <h1 className="text-2xl font-bold text-ink">Your Cart</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {cart.map((item) => (
            <div key={`${item.product_id}-${item.size_label}`} className="flex gap-4 rounded-xl border border-border p-4">
              <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-surface-alt">
                {item.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image_url} alt={item.product_name} className="h-full w-full object-cover" />
                )}
              </div>
              <div className="flex-1">
                <p className="text-xs text-ink-soft">{item.brand}</p>
                <Link href={`/product/${item.slug}`} className="text-sm font-semibold text-ink hover:text-primary">
                  {item.product_name}
                </Link>
                <p className="mt-1 text-xs text-ink-muted">Size: {item.size_label}</p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="flex items-center rounded-full border border-border">
                    <button
                      className="px-3 py-1 text-sm"
                      onClick={() => updateQuantity(item.product_id, item.size_label, item.quantity - 1)}
                    >
                      −
                    </button>
                    <span className="px-2 text-sm">{item.quantity}</span>
                    <button
                      className="px-3 py-1 text-sm"
                      onClick={() => updateQuantity(item.product_id, item.size_label, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => removeFromCart(item.product_id, item.size_label)}
                    className="text-xs font-medium text-danger hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div className="text-sm font-semibold text-ink">
                ₹{(item.selling_price * item.quantity).toLocaleString('en-IN')}
              </div>
            </div>
          ))}
        </div>

        <div className="h-fit rounded-xl border border-border p-5">
          <h2 className="text-sm font-semibold text-ink">Order Summary</h2>
          <div className="mt-4 flex justify-between text-sm text-ink-muted">
            <span>Subtotal</span>
            <span>₹{total.toLocaleString('en-IN')}</span>
          </div>
          <div className="mt-1 flex justify-between text-sm text-ink-muted">
            <span>Delivery</span>
            <span className="text-accent">Free</span>
          </div>
          <div className="mt-3 flex justify-between border-t border-border pt-3 text-base font-bold text-ink">
            <span>Total</span>
            <span>₹{total.toLocaleString('en-IN')}</span>
          </div>
          <Link
            href="/checkout"
            className="mt-5 block rounded-full bg-primary px-6 py-3 text-center text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Proceed to Checkout
          </Link>
          <p className="mt-2 text-center text-xs text-ink-soft">Payment method is chosen at checkout</p>
        </div>
      </div>
    </div>
  )
}
