import Link from 'next/link'
import type { Product } from '@/lib/types'

export default function ProductCard({ product }: { product: Product }) {
  const variant = product.variants[0]
  const totalInventory = product.variants.reduce((sum, v) => sum + v.inventory_count, 0)
  const available = totalInventory > 0 && product.instant_delivery_eligible

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-white transition-shadow hover:shadow-elevated"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-surface-alt">
        {product.image_urls[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_urls[0]}
            alt={product.product_name}
            className="h-full w-full object-cover transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-ink-soft">No image</div>
        )}
        {available && (
          <span className="absolute left-2 top-2 rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-white">
            Delivers Today
          </span>
        )}
        {variant && variant.discount_percent > 0 && (
          <span className="absolute right-2 top-2 rounded-full bg-warn px-2.5 py-1 text-[11px] font-semibold text-ink">
            {variant.discount_percent}% OFF
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <span className="text-xs font-medium text-ink-soft">{product.brand}</span>
        <h3 className="line-clamp-2 text-sm font-semibold text-ink">{product.product_name}</h3>
        <p className="line-clamp-1 text-xs text-ink-muted">{product.firmness} · {product.category}</p>
        {product.rating_avg && (
          <div className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">
            <span className="text-warn">★</span>
            <span>{product.rating_avg}</span>
            <span className="text-ink-soft">({product.rating_count})</span>
          </div>
        )}
        {variant && (
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg font-bold text-ink">₹{variant.selling_price.toLocaleString('en-IN')}</span>
            {variant.discount_percent > 0 && (
              <span className="text-xs text-ink-soft line-through">₹{variant.mrp.toLocaleString('en-IN')}</span>
            )}
          </div>
        )}
      </div>
    </Link>
  )
}
