'use client'

import { useState } from 'react'
import type { DeliveryResult } from '@/lib/delivery'

export default function DeliveryCheckWidget({ compact = false }: { compact?: boolean }) {
  const [pincode, setPincode] = useState('')
  const [result, setResult] = useState<DeliveryResult | null>(null)
  const [loading, setLoading] = useState(false)

  const handleCheck = async () => {
    if (!pincode) return
    setLoading(true)
    try {
      const res = await fetch(`/api/delivery-check?pincode=${encodeURIComponent(pincode)}`)
      const data = await res.json()
      setResult(data)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={compact ? '' : 'rounded-2xl border border-border bg-white p-5 shadow-card'}>
      {!compact && (
        <h3 className="mb-3 text-sm font-semibold text-ink">Check instant delivery to your area</h3>
      )}
      <div className="flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={pincode}
          onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && handleCheck()}
          placeholder="Enter 6-digit pincode"
          className="flex-1 rounded-full border border-border px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
        />
        <button
          onClick={handleCheck}
          disabled={loading || pincode.length !== 6}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
        >
          {loading ? '...' : 'Check'}
        </button>
      </div>
      {result && (
        <div
          className={`mt-3 rounded-xl p-3 text-sm ${
            result.covered ? 'bg-accent-light text-accent' : 'bg-surface-alt text-ink-muted'
          }`}
        >
          {result.message}
        </div>
      )}
    </div>
  )
}
