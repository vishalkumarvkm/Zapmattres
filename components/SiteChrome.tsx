'use client'

import { usePathname } from 'next/navigation'
import Header from './Header'
import Footer from './Footer'
import LiraWidget from './LiraWidget'

/**
 * The storefront chrome (header, footer, Lira widget) wraps every page
 * except /admin, which has its own self-contained console shell.
 */
export default function SiteChrome({
  categories,
  children,
}: {
  categories: string[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const isAdmin = pathname?.startsWith('/admin')

  if (isAdmin) return <>{children}</>

  return (
    <>
      <Header categories={categories} />
      <main className="min-h-[60vh]">{children}</main>
      <Footer />
      <LiraWidget />
    </>
  )
}
