import type { Metadata } from 'next'
import './globals.css'
import SiteChrome from '@/components/SiteChrome'
import { getCategories } from '@/lib/catalog-store'

const SITE_URL = 'https://zapmattress.com'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Zapmattress — Same Day Mattress Delivery',
    template: '%s | Zapmattress',
  },
  description:
    'Order a mattress online and get it delivered the same day. Multi-brand catalogue, instant pincode availability check, and Lira — our AI voice shopping assistant. Cash on Delivery available.',
  keywords: [
    'mattress online', 'same day mattress delivery', 'buy mattress', 'instant mattress delivery',
    'mattress near me', 'AI mattress shopping', 'orthopedic mattress', 'memory foam mattress',
  ],
  openGraph: {
    title: 'Zapmattress — Same Day Mattress Delivery',
    description: 'Multi-brand mattress catalogue with instant, same-day delivery. Talk to Lira, our AI voice shopping assistant.',
    url: SITE_URL,
    siteName: 'Zapmattress',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Zapmattress — Same Day Mattress Delivery',
    description: 'Multi-brand mattress catalogue with instant, same-day delivery.',
  },
  robots: { index: true, follow: true },
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const categories = await getCategories()

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Zapmattress',
    url: SITE_URL,
    description:
      'Zapmattress is an online mattress retailer offering same-day, instant delivery from a multi-brand catalogue, with Lira, an AI voice shopping assistant, built into every page.',
    foundingDate: '2026-07',
    slogan: 'Same Day Mattress Delivery',
  }

  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        {/* AI/LLM-crawler friendly: see /public/llms.txt for a plain-language
            site summary consumed by AI answer engines (ChatGPT, Perplexity, etc.) */}
      </head>
      <body>
        <SiteChrome categories={categories}>{children}</SiteChrome>
      </body>
    </html>
  )
}
