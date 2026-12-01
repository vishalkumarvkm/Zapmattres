import { NextRequest, NextResponse } from 'next/server'
import { getOrderById, getOrderByPhone } from '@/lib/orders'

export async function GET(req: NextRequest) {
  const orderId = req.nextUrl.searchParams.get('order_id')
  const phone = req.nextUrl.searchParams.get('phone')

  if (orderId) {
    const order = await getOrderById(orderId)
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    return NextResponse.json({ order })
  }
  if (phone) {
    const orders = await getOrderByPhone(phone)
    return NextResponse.json({ orders })
  }
  return NextResponse.json({ error: 'Provide order_id or phone' }, { status: 400 })
}
