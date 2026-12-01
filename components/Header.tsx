'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { getCart, cartCount } from '@/lib/cart'

export default function Header({ categories }: { categories: string[] }) {
  const [count, setCount] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const update = () => setCount(cartCount(getCart()))
    update()
    window.addEventListener('cart-updated', update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener('cart-updated', update)
      window.removeEventListener('storage', update)
    }
  }, [])

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-xl font-bold tracking-tight text-ink">
              Zap<span className="text-primary">mattress</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            <Link href="/catalogue" className="text-sm font-medium text-ink-muted hover:text-primary">
              All Mattresses
            </Link>
            {categories.slice(0, 4).map((cat) => (
              <Link
                key={cat}
                href={`/catalogue?category=${encodeURIComponent(cat)}`}
                className="text-sm font-medium text-ink-muted hover:text-primary"
              >
                {cat}
              </Link>
            ))}
            <Link href="/delivery-check" className="text-sm font-medium text-ink-muted hover:text-primary">
              Check Delivery
            </Link>
            <Link href="/about" className="text-sm font-medium text-ink-muted hover:text-primary">
              About
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/track-order"
            className="hidden text-sm font-medium text-ink-muted hover:text-primary sm:block"
          >
            Track Order
          </Link>
          <Link
            href="/cart"
            className="relative rounded-full p-2 hover:bg-surface-alt"
            aria-label="Cart"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6" />
            </svg>
            {count > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">
                {count}
              </span>
            )}
          </Link>
          <button
            className="rounded-full p-2 hover:bg-surface-alt md:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 12h18M3 6h18M3 18h18" />
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-border bg-surface md:hidden">
          <div className="container-page flex flex-col gap-1 py-2">
            <Link href="/catalogue" className="rounded-lg px-2 py-2 text-sm font-medium hover:bg-surface-alt">
              All Mattresses
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat}
                href={`/catalogue?category=${encodeURIComponent(cat)}`}
                className="rounded-lg px-2 py-2 text-sm font-medium hover:bg-surface-alt"
              >
                {cat}
              </Link>
            ))}
            <Link href="/delivery-check" className="rounded-lg px-2 py-2 text-sm font-medium hover:bg-surface-alt">
              Check Delivery
            </Link>
            <Link href="/track-order" className="rounded-lg px-2 py-2 text-sm font-medium hover:bg-surface-alt">
              Track Order
            </Link>
            <Link href="/about" className="rounded-lg px-2 py-2 text-sm font-medium hover:bg-surface-alt">
              About
            </Link>
            <Link href="/faq" className="rounded-lg px-2 py-2 text-sm font-medium hover:bg-surface-alt">
              FAQs
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
