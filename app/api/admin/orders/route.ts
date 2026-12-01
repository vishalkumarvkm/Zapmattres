import { NextResponse } from 'next/server'
import { getAllOrders } from '@/lib/orders'

// Reads db/orders.json live on every request — never cache/pre-render this.
export const dynamic = 'force-dynamic'

export async function GET() {
  const orders = await getAllOrders()
  return NextResponse.json({ orders })
}
