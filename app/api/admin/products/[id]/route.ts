import { NextRequest, NextResponse } from 'next/server'
import {
  updateAdminProduct,
  updateProductInventory,
  updateProductStatus,
} from '@/lib/catalog-store'
import type { AdminProductInput } from '@/lib/catalog-store'
import type { Product } from '@/lib/types'

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()

    // Quick inline edits from the table views
    if (body.action === 'status') {
      const product = await updateProductStatus(params.id, body.status as Product['status'])
      if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 })
      return NextResponse.json({ product })
    }
    if (body.action === 'inventory') {
      const product = await updateProductInventory(params.id, Number(body.inventory_count))
      if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 })
      return NextResponse.json({ product })
    }

    // Full edit from the Add/Edit product modal
    const input = body as AdminProductInput
    const product = await updateAdminProduct(params.id, input)
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 })
    return NextResponse.json({ product })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Failed to update product.' }, { status: 500 })
  }
}
