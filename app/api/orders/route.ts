import { NextRequest, NextResponse } from 'next/server'
import { createOrder } from '@/lib/orders'
import { checkDeliveryByPincode } from '@/lib/delivery'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { items, total_amount, customer_name, customer_phone, delivery_address, pincode, delivery_mode, payment_mode } = body

  if (!items?.length || !customer_name || !customer_phone || !delivery_address || !pincode) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const delivery = checkDeliveryByPincode(pincode)

  const order = await createOrder({
    items,
    total_amount,
    customer_name,
    customer_phone,
    delivery_address,
    pincode,
    delivery_mode: delivery_mode || 'instant_home',
    payment_mode: payment_mode || 'Cash on Delivery',
    eta_hours: delivery.etaHours || 72,
  })

  return NextResponse.json({ order })
}
