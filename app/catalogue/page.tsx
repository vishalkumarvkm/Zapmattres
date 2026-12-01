import { getAllProducts, getCategories, getBrands } from '@/lib/catalog-store'
import ProductCard from '@/components/ProductCard'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Shop Mattresses Online',
  description: 'Browse our multi-brand mattress catalogue. Filter by size, firmness, and brand. Instant delivery available in select cities.',
}

// Catalog is edited live from /admin — never cache/pre-render this page.
export const dynamic = 'force-dynamic'

export default async function CataloguePage({
  searchParams,
}: {
  searchParams: { category?: string; brand?: string; firmness?: string }
}) {
  const [allProducts, categories, brands] = await Promise.all([
    getAllProducts({ activeOnly: true }),
    getCategories(),
    getBrands(),
  ])
  let products = allProducts

  if (searchParams.category) {
    products = products.filter((p) => p.category === searchParams.category)
  }
  if (searchParams.brand) {
    products = products.filter((p) => p.brand === searchParams.brand)
  }
  if (searchParams.firmness) {
    products = products.filter((p) => p.firmness === searchParams.firmness)
  }

  const firmnessOptions = Array.from(new Set(allProducts.map((p) => p.firmness)))

  return (
    <div className="container-page py-8">
      <h1 className="text-2xl font-bold text-ink sm:text-3xl">All Mattresses</h1>
      <p className="mt-1 text-sm text-ink-muted">{products.length} products available</p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[220px_1fr]">
        {/* Filters */}
        <aside className="space-y-6">
          <FilterGroup
            title="Category"
            paramKey="category"
            options={categories}
            current={searchParams.category}
          />
          <FilterGroup title="Brand" paramKey="brand" options={brands} current={searchParams.brand} />
          <FilterGroup
            title="Firmness"
            paramKey="firmness"
            options={firmnessOptions}
            current={searchParams.firmness}
          />
        </aside>

        {/* Grid */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.product_id} product={p} />
          ))}
          {products.length === 0 && (
            <p className="col-span-full py-10 text-center text-sm text-ink-muted">
              No products match these filters.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function FilterGroup({
  title,
  paramKey,
  options,
  current,
}: {
  title: string
  paramKey: string
  options: string[]
  current?: string
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-ink">{title}</h3>
      <ul className="space-y-1.5">
        <li>
          <a
            href={`/catalogue`}
            className={`text-sm ${!current ? 'font-semibold text-primary' : 'text-ink-muted hover:text-primary'}`}
          >
            All
          </a>
        </li>
        {options.map((opt) => (
          <li key={opt}>
            <a
              href={`/catalogue?${paramKey}=${encodeURIComponent(opt)}`}
              className={`text-sm ${current === opt ? 'font-semibold text-primary' : 'text-ink-muted hover:text-primary'}`}
            >
              {opt}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
