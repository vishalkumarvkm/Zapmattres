import { NextRequest, NextResponse } from 'next/server'
import { createAdminProduct, getAllProducts } from '@/lib/catalog-store'
import type { AdminProductInput } from '@/lib/catalog-store'

export async function GET() {
  const products = await getAllProducts()
  return NextResponse.json({ products })
}

export async function POST(req: NextRequest) {
  try {
    const input = (await req.json()) as AdminProductInput
    if (!input.product_name || !input.brand) {
      return NextResponse.json({ error: 'Product name and brand are required.' }, { status: 400 })
    }
    const product = await createAdminProduct(input)
    return NextResponse.json({ product })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Failed to create product.' }, { status: 500 })
  }
}
