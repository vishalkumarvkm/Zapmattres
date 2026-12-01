import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getProductBySlug, getAllProducts } from '@/lib/catalog-store'
import PDPClient from '@/components/PDPClient'

// Catalog (price, inventory, status) is edited live from /admin — never
// cache/pre-render product pages, so edits show up without a redeploy.
export const dynamic = 'force-dynamic'

export async function generateStaticParams() {
  const products = await getAllProducts({ activeOnly: true })
  return products.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const product = await getProductBySlug(params.slug)
  if (!product) return {}
  return {
    title: product.meta_title || product.product_name,
    description: product.meta_description || product.short_description,
    openGraph: {
      title: product.product_name,
      description: product.short_description,
      images: product.image_urls.slice(0, 1),
    },
  }
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await getProductBySlug(params.slug)
  if (!product) notFound()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.product_name,
    brand: { '@type': 'Brand', name: product.brand },
    description: product.short_description,
    image: product.image_urls,
    sku: product.product_id,
    aggregateRating: product.rating_avg
      ? {
          '@type': 'AggregateRating',
          ratingValue: product.rating_avg,
          reviewCount: product.rating_count || 1,
        }
      : undefined,
    offers: product.variants.map((v) => ({
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: v.selling_price,
      availability:
        v.inventory_count > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    })),
  }

  const faqJsonLd =
    product.faq_block.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: product.faq_block.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }
      : null

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      )}
      <PDPClient product={product} />
    </>
  )
}
