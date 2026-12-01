'use client'

import { useRef, useState } from 'react'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import type { Product } from '@/lib/types'
import type { UploadResult } from '@/lib/types'
import ProductFormModal from './ProductFormModal'

const STATUS_PILL: Record<Product['status'], string> = {
  live: 'bg-accent-light text-accent',
  draft: 'bg-surface-alt text-ink-muted',
  pause: 'bg-amber-50 text-amber-700',
}

function stockPill(count: number) {
  if (count <= 0) return <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-danger">Out of stock</span>
  if (count <= 10) return <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">Low · {count}</span>
  return <span className="rounded-full bg-accent-light px-2.5 py-1 text-xs font-semibold text-accent">In stock · {count}</span>
}

export default function CatalogTab({
  products,
  onRefresh,
}: {
  products: Product[]
  onRefresh: () => void
}) {
  const [filter, setFilter] = useState<'all' | Product['status']>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const list = filter === 'all' ? products : products.filter((p) => p.status === filter)

  const processRows = async (rows: Record<string, string>[]) => {
    setUploading(true)
    setUploadError('')
    try {
      const res = await fetch('/api/admin/catalog/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows }),
      })
      const data = await res.json()
      if (data.result) {
        setUploadResult(data.result)
        onRefresh()
      } else {
        setUploadError(data.error || 'Upload failed.')
      }
    } catch {
      setUploadError('Could not reach the server. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const handleFile = (file: File) => {
    setUploadError('')
    setUploadResult(null)
    const isCsv = file.name.toLowerCase().endsWith('.csv')
    if (isCsv) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => processRows(res.data as Record<string, string>[]),
        error: () => setUploadError('Could not parse this CSV file.'),
      })
    } else {
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer)
          const workbook = XLSX.read(data, { type: 'array' })
          const sheet = workbook.Sheets[workbook.SheetNames[0]]
          const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' }) as Record<string, string>[]
          const normalized = rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v)])))
          processRows(normalized)
        } catch {
          setUploadError('Could not parse this Excel file.')
        }
      }
      reader.readAsArrayBuffer(file)
    }
  }

  const openAdd = () => {
    setEditing(null)
    setModalOpen(true)
  }
  const openEdit = (p: Product) => {
    setEditing(p)
    setModalOpen(true)
  }

  const handleStatusChange = async (p: Product, status: Product['status']) => {
    await fetch(`/api/admin/products/${p.product_id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', status }),
    })
    onRefresh()
  }

  return (
    <div>
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-alt px-6 py-4">
        <div>
          <h1 className="text-lg font-bold text-ink">Catalog Manager</h1>
          <p className="text-xs text-ink-muted">Products, live status, pricing, specs and payment options</p>
        </div>
        <div className="flex items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-white px-4 py-2 text-sm font-semibold text-ink hover:border-primary hover:text-primary disabled:opacity-50"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 16V4M12 4l-4 4M12 4l4 4" />
              <path d="M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3" />
            </svg>
            {uploading ? 'Uploading…' : 'Bulk upload CSV/Excel'}
          </button>
          <button onClick={openAdd} className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add new product
          </button>
        </div>
      </div>

      <div className="p-6">
        {uploadError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-danger">{uploadError}</div>
        )}
        {uploadResult && (
          <div className="mb-4 flex flex-wrap items-center gap-4 rounded-lg border border-border bg-white px-4 py-3 text-sm">
            <span className="font-semibold text-ink">Catalog upload:</span>
            <span className="text-accent">{uploadResult.created.length} created</span>
            <span className="text-primary">{uploadResult.updated.length} updated</span>
            {uploadResult.rejected.length > 0 && <span className="text-danger">{uploadResult.rejected.length} rejected</span>}
            <button onClick={() => setUploadResult(null)} className="ml-auto text-xs text-ink-soft hover:text-ink">
              Dismiss
            </button>
          </div>
        )}

        <div className="mb-4 inline-flex gap-1 rounded-full bg-surface-alt p-1">
          {(['all', 'live', 'draft', 'pause'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                filter === s ? 'bg-white text-ink shadow-card' : 'text-ink-muted'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Inventory</th>
                <th className="px-4 py-3">Delivery</th>
                <th className="px-4 py-3">Payment options</th>
                <th className="px-4 py-3">Live status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.map((p) => {
                const v = p.variants[0]
                return (
                  <tr key={p.product_id} className="hover:bg-surface-alt">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.image_urls[0]} alt="" className="h-10 w-10 flex-none rounded-lg border border-border object-cover" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />
                        <div>
                          <p className="font-semibold text-ink">{p.product_name}</p>
                          <p className="text-xs text-ink-muted">{p.brand} · {v?.size_label}</p>
                          <p className="font-mono text-[10px] text-ink-soft">
                            {p.product_id}
                            {p.brand_sku ? ` · SKU ${p.brand_sku}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{p.category}</td>
                    <td className="px-4 py-3 font-semibold">₹{(v?.selling_price || 0).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3">{stockPill(v?.inventory_count || 0)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.instant_delivery_eligible ? 'bg-primary-light text-primary' : 'bg-surface-alt text-ink-soft'}`}>
                        {p.instant_delivery_eligible ? 'Same-day' : 'Standard'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(['cod', 'prepay', 'call'] as const).map((opt) => (
                          <span
                            key={opt}
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              p.payment_options.includes(opt) ? 'bg-primary-light text-primary' : 'bg-surface-alt text-ink-soft'
                            }`}
                          >
                            {opt === 'cod' ? 'COD' : opt === 'prepay' ? 'Prepay' : 'Call'}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={p.status}
                        onChange={(e) => handleStatusChange(p, e.target.value as Product['status'])}
                        className={`rounded-full border-none px-2.5 py-1.5 text-xs font-semibold ${STATUS_PILL[p.status]}`}
                      >
                        <option value="live">Live</option>
                        <option value="draft">Draft</option>
                        <option value="pause">Pause</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => openEdit(p)} className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary">
                        Edit
                      </button>
                    </td>
                  </tr>
                )
              })}
              {list.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-ink-soft">
                    No products in this view.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ProductFormModal
        open={modalOpen}
        product={editing}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false)
          onRefresh()
        }}
      />
    </div>
  )
}
