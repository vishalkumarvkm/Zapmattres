'use client'

import { useEffect, useState } from 'react'
import type { Product, PaymentOption } from '@/lib/types'
import { PAYMENT_OPTION_LABELS } from '@/lib/types'
import type { AdminProductInput } from '@/lib/catalog-store'

const CATEGORIES = ['Memory Foam', 'Orthopedic', 'Latex', 'Pocket Spring', 'Grid/Cooling', 'Foldable']
const SIZE_LABELS = ['Single', 'Double', 'Queen', 'King', 'Custom']
const FIRMNESS = ['Soft', 'Medium', 'Medium-Firm', 'Firm']
const PAYMENT_OPTIONS: PaymentOption[] = ['cod', 'prepay', 'call']

function faqToText(faq: { q: string; a: string }[]): string {
  return faq.map((f) => `${f.q} :: ${f.a}`).join('\n')
}
function parseFaq(text: string): { q: string; a: string }[] {
  return text
    .split('\n')
    .map((line) => {
      const idx = line.indexOf('::')
      if (idx === -1) return null
      const q = line.slice(0, idx).trim()
      const a = line.slice(idx + 2).trim()
      if (!q || !a) return null
      return { q, a }
    })
    .filter(Boolean) as { q: string; a: string }[]
}

function emptyForm(): AdminProductInput {
  return {
    brand_sku: '',
    product_name: '',
    brand: '',
    category: 'Memory Foam',
    short_description: '',
    long_description: '',
    size_label: 'Queen',
    dimensions_in: '',
    thickness_in: 0,
    mrp: 0,
    selling_price: 0,
    firmness: 'Medium',
    warranty_years: 0,
    material_layers: '',
    cover_fabric: '',
    recommended_for: [],
    inventory_count: 0,
    status: 'draft',
    instant_delivery_eligible: true,
    payment_options: ['cod'],
    image_urls: [''],
    video_url: '',
    meta_title: '',
    meta_description: '',
    faq_block: [],
  }
}

function productToForm(p: Product): AdminProductInput {
  const v = p.variants[0]
  return {
    brand_sku: p.brand_sku || '',
    product_name: p.product_name,
    brand: p.brand,
    category: p.category,
    short_description: p.short_description,
    long_description: p.long_description,
    size_label: v?.size_label || 'Queen',
    dimensions_in: v?.dimensions_in || '',
    thickness_in: v?.thickness_in || 0,
    mrp: v?.mrp || 0,
    selling_price: v?.selling_price || 0,
    firmness: p.firmness,
    warranty_years: p.warranty_years,
    material_layers: p.material_layers,
    cover_fabric: p.cover_fabric || '',
    recommended_for: p.recommended_for,
    inventory_count: v?.inventory_count || 0,
    status: p.status,
    instant_delivery_eligible: p.instant_delivery_eligible,
    payment_options: p.payment_options,
    image_urls: p.image_urls.length ? p.image_urls : [''],
    video_url: p.video_url || '',
    meta_title: p.meta_title || '',
    meta_description: p.meta_description || '',
    faq_block: p.faq_block,
  }
}

export default function ProductFormModal({
  open,
  product,
  onClose,
  onSaved,
}: {
  open: boolean
  product: Product | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<AdminProductInput>(emptyForm())
  const [recommendedText, setRecommendedText] = useState('')
  const [faqText, setFaqText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const next = product ? productToForm(product) : emptyForm()
    setForm(next)
    setRecommendedText(next.recommended_for.join(', '))
    setFaqText(faqToText(next.faq_block))
    setError('')
  }, [open, product])

  if (!open) return null

  const discountPercent =
    form.mrp > 0 && form.selling_price > 0 && form.mrp >= form.selling_price
      ? Math.round(((form.mrp - form.selling_price) / form.mrp) * 100)
      : null

  const togglePayment = (opt: PaymentOption) => {
    setForm((f) => ({
      ...f,
      payment_options: f.payment_options.includes(opt)
        ? f.payment_options.filter((o) => o !== opt)
        : [...f.payment_options, opt],
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!form.product_name.trim() || !form.brand.trim()) {
      setError('Product name and brand are required.')
      return
    }
    if (form.payment_options.length === 0) {
      setError('Select at least one payment option to show on the site.')
      return
    }
    setSaving(true)
    const payload: AdminProductInput = {
      ...form,
      recommended_for: recommendedText.split(',').map((s) => s.trim()).filter(Boolean),
      faq_block: parseFaq(faqText),
      image_urls: form.image_urls.filter(Boolean).length ? form.image_urls.filter(Boolean) : [''],
    }
    try {
      const url = product ? `/api/admin/products/${product.product_id}` : '/api/admin/products'
      const method = product ? 'PATCH' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error || 'Failed to save product.')
        return
      }
      onSaved()
    } catch {
      setError('Could not reach the server. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/45 p-4 py-10">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-7">
        <h2 className="text-lg font-bold text-ink">{product ? 'Edit product' : 'Add new product'}</h2>

        <form onSubmit={handleSubmit} className="mt-5 space-y-6">
          <Section title="Identifiers">
            <Grid>
              <Field label="Product ID">
                <div className="rounded-lg border border-border bg-surface-alt px-3.5 py-2.5 text-sm text-ink-muted">
                  {product ? product.product_id : 'Auto-generated on save'}
                </div>
              </Field>
              <Field label="Brand SKU" hint="Your own internal/brand SKU code — entered manually.">
                <Input
                  value={form.brand_sku || ''}
                  onChange={(v) => setForm({ ...form, brand_sku: v })}
                  placeholder="e.g. ZO-QN-ORTHO-6IN"
                />
              </Field>
            </Grid>
          </Section>

          <Section title="Basic info">
            <Grid>
              <Field label="Product name" full>
                <Input value={form.product_name} onChange={(v) => setForm({ ...form, product_name: v })} required />
              </Field>
              <Field label="Brand">
                <Input value={form.brand} onChange={(v) => setForm({ ...form, brand: v })} required />
              </Field>
              <Field label="Category">
                <Select value={form.category} onChange={(v) => setForm({ ...form, category: v })} options={CATEGORIES} />
              </Field>
              <Field label="Short description" full>
                <Textarea value={form.short_description} onChange={(v) => setForm({ ...form, short_description: v })} placeholder="One line shown on catalog & search cards" />
              </Field>
              <Field label="Long description" full>
                <Textarea
                  value={form.long_description}
                  onChange={(v) => setForm({ ...form, long_description: v })}
                  placeholder="Full description shown on the product detail page"
                  rows={4}
                />
              </Field>
            </Grid>
          </Section>

          <Section title="Size & pricing">
            <Grid cols={3}>
              <Field label="Size label">
                <Select value={form.size_label} onChange={(v) => setForm({ ...form, size_label: v })} options={SIZE_LABELS} />
              </Field>
              <Field label="Dimensions (in)">
                <Input value={form.dimensions_in} onChange={(v) => setForm({ ...form, dimensions_in: v })} placeholder="e.g. 78x60" />
              </Field>
              <Field label="Thickness (in)">
                <NumberInput value={form.thickness_in} onChange={(v) => setForm({ ...form, thickness_in: v })} />
              </Field>
              <Field label="MRP (₹)">
                <NumberInput value={form.mrp} onChange={(v) => setForm({ ...form, mrp: v })} />
              </Field>
              <Field label="Selling price (₹)">
                <NumberInput value={form.selling_price} onChange={(v) => setForm({ ...form, selling_price: v })} required />
              </Field>
              <Field label="Discount">
                <div className="rounded-lg border border-border bg-surface-alt px-3.5 py-2.5 text-sm text-ink-muted">
                  {discountPercent !== null ? `${discountPercent}% off (auto-calculated)` : '—'}
                </div>
              </Field>
            </Grid>
          </Section>

          <Section title="Specifications">
            <Grid>
              <Field label="Firmness">
                <Select value={form.firmness} onChange={(v) => setForm({ ...form, firmness: v })} options={FIRMNESS} />
              </Field>
              <Field label="Warranty (years)">
                <NumberInput value={form.warranty_years} onChange={(v) => setForm({ ...form, warranty_years: v })} />
              </Field>
              <Field label="Material layers" full>
                <Input value={form.material_layers} onChange={(v) => setForm({ ...form, material_layers: v })} placeholder='e.g. 1" Memory Foam + 5" HR Foam Base' />
              </Field>
              <Field label="Cover fabric" full>
                <Input value={form.cover_fabric || ''} onChange={(v) => setForm({ ...form, cover_fabric: v })} placeholder="e.g. 250 GSM Anti-Allergenic, Removable & Washable" />
              </Field>
              <Field label="Recommended for" full>
                <Input value={recommendedText} onChange={setRecommendedText} placeholder="Comma-separated, e.g. Back Pain, Side Sleepers, Couples" />
              </Field>
            </Grid>
          </Section>

          <Section title="Delivery & status">
            <Grid>
              <Field label="Inventory count">
                <NumberInput value={form.inventory_count} onChange={(v) => setForm({ ...form, inventory_count: v })} required />
              </Field>
              <Field label="Live status">
                <Select
                  value={form.status}
                  onChange={(v) => setForm({ ...form, status: v as AdminProductInput['status'] })}
                  options={[
                    { value: 'live', label: 'Live' },
                    { value: 'draft', label: 'Draft' },
                    { value: 'pause', label: 'Pause' },
                  ]}
                />
              </Field>
              <Field label="" full>
                <label className="flex items-center gap-2.5 pt-1 text-sm font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={form.instant_delivery_eligible}
                    onChange={(e) => setForm({ ...form, instant_delivery_eligible: e.target.checked })}
                    className="h-4 w-4 accent-primary"
                  />
                  Eligible for instant / same-day delivery
                </label>
              </Field>
              <Field label="Payment options shown on site" full>
                <div className="flex flex-wrap gap-2">
                  {PAYMENT_OPTIONS.map((opt) => {
                    const checked = form.payment_options.includes(opt)
                    return (
                      <label
                        key={opt}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          checked ? 'border-primary bg-primary-light text-primary' : 'border-border text-ink-muted'
                        }`}
                      >
                        <input type="checkbox" checked={checked} onChange={() => togglePayment(opt)} className="accent-primary" />
                        {PAYMENT_OPTION_LABELS[opt]}
                      </label>
                    )
                  })}
                </div>
              </Field>
            </Grid>
          </Section>

          <Section title="Media">
            <Grid>
              <Field label="Image URL">
                <Input value={form.image_urls[0] || ''} onChange={(v) => setForm({ ...form, image_urls: [v] })} placeholder="https://..." />
              </Field>
              <Field label="Video URL (optional)">
                <Input value={form.video_url || ''} onChange={(v) => setForm({ ...form, video_url: v })} placeholder="https://..." />
              </Field>
            </Grid>
          </Section>

          <Section title="SEO & content (optional)">
            <Grid>
              <Field label="Meta title">
                <Input value={form.meta_title || ''} onChange={(v) => setForm({ ...form, meta_title: v })} />
              </Field>
              <Field label="Meta description" full>
                <Textarea value={form.meta_description || ''} onChange={(v) => setForm({ ...form, meta_description: v })} />
              </Field>
              <Field label="FAQs" full hint="One per line, format: Question :: Answer">
                <Textarea value={faqText} onChange={setFaqText} placeholder="Is there EMI? :: Yes, No-Cost EMI available." />
              </Field>
            </Grid>
          </Section>

          {error && <p className="text-sm font-medium text-danger">{error}</p>}

          <div className="flex justify-end gap-2.5 border-t border-border pt-5">
            <button type="button" onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-ink-muted hover:border-ink-soft hover:text-ink">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50">
              {saving ? 'Saving…' : 'Save product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 border-b border-border pb-2 text-[11px] font-bold uppercase tracking-wide text-ink-soft">{title}</p>
      {children}
    </div>
  )
}
function Grid({ cols = 2, children }: { cols?: 2 | 3; children: React.ReactNode }) {
  return <div className={`grid gap-3.5 ${cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>{children}</div>
}
function Field({ label, hint, full, children }: { label: string; hint?: string; full?: boolean; children: React.ReactNode }) {
  return (
    <div className={full ? 'sm:col-span-full' : ''}>
      {label && <label className="mb-1.5 block text-xs font-semibold text-ink-muted">{label}</label>}
      {children}
      {hint && <p className="mt-1 text-[11px] text-ink-soft">{hint}</p>}
    </div>
  )
}
function Input({
  value,
  onChange,
  placeholder,
  required,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  required?: boolean
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      required={required}
      className="w-full rounded-lg border border-border px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none"
    />
  )
}
function NumberInput({
  value,
  onChange,
  required,
}: {
  value: number
  onChange: (v: number) => void
  required?: boolean
}) {
  return (
    <input
      type="number"
      min={0}
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => onChange(Number(e.target.value) || 0)}
      required={required}
      className="w-full rounded-lg border border-border px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none"
    />
  )
}
function Textarea({
  value,
  onChange,
  placeholder,
  rows = 2,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full rounded-lg border border-border px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none"
    />
  )
}
function Select({
  value,
  onChange,
  options,
}: {
  value: string
  onChange: (v: string) => void
  options: string[] | { value: string; label: string }[]
}) {
  const normalized = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-lg border border-border bg-white px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none"
    >
      {normalized.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
