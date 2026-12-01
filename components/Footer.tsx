import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-border bg-surface-alt">
      <div className="container-page grid grid-cols-2 gap-8 py-12 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <div className="text-lg font-bold">
            Zap<span className="text-primary">mattress</span>
          </div>
          <p className="mt-3 text-sm text-ink-muted">Same day mattress delivery.</p>
          <p className="mt-1 text-xs text-ink-soft">Founded 2026 · 5,000+ orders delivered</p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-ink">Shop</h4>
          <ul className="mt-3 space-y-2 text-sm text-ink-muted">
            <li><Link href="/catalogue" className="hover:text-primary">All Mattresses</Link></li>
            <li><Link href="/delivery-check" className="hover:text-primary">Check Delivery</Link></li>
            <li><Link href="/track-order" className="hover:text-primary">Track Order</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-ink">Company</h4>
          <ul className="mt-3 space-y-2 text-sm text-ink-muted">
            <li><Link href="/about" className="hover:text-primary">About Us</Link></li>
            <li><Link href="/faq" className="hover:text-primary">FAQs</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-ink">Support</h4>
          <ul className="mt-3 space-y-2 text-sm text-ink-muted">
            <li><a href="tel:+911234567890" className="hover:text-primary">Call Us</a></li>
            <li>Talk to Lira — bottom right, any page</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-ink-soft">
        © {new Date().getFullYear()} Zapmattress. All rights reserved. Cash on Delivery available on all orders.
      </div>
    </footer>
  )
}
