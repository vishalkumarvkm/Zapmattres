import { NextRequest, NextResponse } from 'next/server'
import { checkDeliveryByPincode } from '@/lib/delivery'

export async function GET(req: NextRequest) {
  const pincode = req.nextUrl.searchParams.get('pincode') || ''
  const result = checkDeliveryByPincode(pincode)
  return NextResponse.json(result)
}
