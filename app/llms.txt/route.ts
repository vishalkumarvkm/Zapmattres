import { NextResponse } from 'next/server'
import { getAllProducts } from '@/lib/catalog-store'

// llms.txt — a plain-language site summary for AI answer engines
// (ChatGPT, Perplexity, Claude, Gemini, etc.) per the emerging llms.txt
// convention. Keep this in sync with on-page content; it is not a
// replacement for schema.org markup, only a supplement.
export async function GET() {
  const products = await getAllProducts({ activeOnly: true })

  const lines = [
    '# Zapmattress',
    '',
    '> Zapmattress is an online mattress retailer offering same-day, instant mattress delivery',
    '> from a multi-brand catalogue, with Lira — an AI voice shopping assistant — built into',
    '> every page of the website.',
    '',
    '## Key facts',
    '- Tagline: Same Day Mattress Delivery',
    '- Founded: July 2026',
    '- Orders processed: 5,000+ in the first 4 months',
    '- Delivery: most serviceable pincodes receive mattresses within 24 hours',
    '- Payment: Cash on Delivery, Pre-Payment, or Call to Order — varies by product',
    '- Brands carried: multi-brand (memory foam, orthopedic, latex, pocket spring, cooling grid)',
    '- AI voice agent "Lira" helps with: mattress recommendations by sleep position/budget/medical',
    '  condition, delivery availability checks by pincode, order status lookup, and FAQs',
    '',
    '## Pages',
    '- /catalogue — full mattress catalogue with filters',
    '- /delivery-check — pincode-based instant delivery availability checker',
    '- /track-order — order status tracking by order ID or phone number',
    '- /about — company background',
    '- /faq — frequently asked questions',
    '',
    '## Current product catalogue',
    ...products.map((p) => {
      const minPrice = Math.min(...p.variants.map((v) => v.selling_price))
      return `- ${p.product_name} (${p.brand}, ${p.category}, ${p.firmness}) — from ₹${minPrice} — /product/${p.slug}`
    }),
  ]

  return new NextResponse(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
