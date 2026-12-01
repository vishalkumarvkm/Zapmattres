import { MetadataRoute } from 'next'
import { getAllProducts } from '@/lib/catalog-store'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const SITE_URL = 'https://zapmattress.com'
  const products = await getAllProducts({ activeOnly: true })

  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/catalogue`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/faq`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/delivery-check`, changeFrequency: 'weekly', priority: 0.7 },
  ]

  const productPages: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${SITE_URL}/product/${p.slug}`,
    lastModified: p.updated_at,
    changeFrequency: 'daily',
    priority: 0.8,
  }))

  return [...staticPages, ...productPages]
}
