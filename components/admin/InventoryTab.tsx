'use client'

import { useState } from 'react'
import type { Product } from '@/lib/types'

function stockPill(count: number) {
  if (count <= 0) return <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-danger">Out of stock</span>
  if (count <= 10) return <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">Low · {count}</span>
  return <span className="rounded-full bg-accent-light px-2.5 py-1 text-xs font-semibold text-accent">In stock · {count}</span>
}

export default function InventoryTab({
  products,
  onRefresh,
}: {
  products: Product[]
  onRefresh: () => void
}) {
  const [pending, setPending] = useState<Record<string, number>>({})

  const handleCommit = async (productId: string, value: number) => {
    await fetch(`/api/admin/products/${productId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'inventory', inventory_count: value }),
    })
    onRefresh()
  }

  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-border bg-surface-alt px-6 py-4">
        <h1 className="text-lg font-bold text-ink">Inventory</h1>
        <p className="text-xs text-ink-muted">Stock on hand per product — edit a count and press Enter or click away to save</p>
      </div>

      <div className="p-6">
        <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Product ID</th>
                <th className="px-4 py-3">Size / Dimensions</th>
                <th className="px-4 py-3">Thickness</th>
                <th className="px-4 py-3">Inventory count</th>
                <th className="px-4 py-3">Stock level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {products.map((p) => {
                const v = p.variants[0]
                const value = pending[p.product_id] ?? v?.inventory_count ?? 0
                return (
                  <tr key={p.product_id} className="hover:bg-surface-alt">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.image_urls[0]} alt="" className="h-10 w-10 flex-none rounded-lg border border-border object-cover" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />
                        <div>
                          <p className="font-semibold text-ink">{p.product_name}</p>
                          <p className="text-xs text-ink-muted">{p.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-soft">{p.product_id}</td>
                    <td className="px-4 py-3">{v?.size_label} · {v?.dimensions_in}&quot;</td>
                    <td className="px-4 py-3">{v?.thickness_in}&quot;</td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min={0}
                        value={value}
                        onChange={(e) => setPending((p2) => ({ ...p2, [p.product_id]: Number(e.target.value) || 0 }))}
                        onBlur={() => handleCommit(p.product_id, value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleCommit(p.product_id, value)}
                        className="w-20 rounded-lg border border-border px-2.5 py-1.5 text-right text-sm focus:border-primary focus:outline-none"
                      />
                    </td>
                    <td className="px-4 py-3">{stockPill(value)}</td>
                  </tr>
                )
              })}
              {products.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-soft">
                    No products yet.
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
