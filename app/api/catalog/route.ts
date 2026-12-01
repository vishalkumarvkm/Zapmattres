import { NextResponse } from 'next/server'
import { getAllProducts } from '@/lib/catalog-store'

// Reads db/catalog.json live on every request — never cache/pre-render this.
export const dynamic = 'force-dynamic'

export async function GET() {
  const products = await getAllProducts()
  return NextResponse.json({ products })
}
