// Delivery coverage + ETD (Estimated Time of Delivery) engine.
// Demo implementation: a pincode-prefix -> zone map.
// Replace `PINCODE_ZONE_MAP` with a real pincode master table (DB-backed)
// or a courier/logistics API lookup in production.

export interface DeliveryResult {
  covered: boolean
  zone?: string
  etaHours?: number
  city?: string
  message: string
  pickupAvailable: boolean
}

// Pincode first-3-digit prefix -> { zone, city }
// This demo map covers major metros. Extend with your real serviceable area list.
const PINCODE_ZONE_MAP: Record<string, { zone: string; city: string }> = {
  '110': { zone: 'NCR', city: 'Delhi' },
  '122': { zone: 'NCR', city: 'Gurugram' },
  '201': { zone: 'NCR', city: 'Noida' },
  '400': { zone: 'Mumbai', city: 'Mumbai' },
  '560': { zone: 'Bangalore', city: 'Bangalore' },
  '600': { zone: 'Chennai', city: 'Chennai' },
  '411': { zone: 'Pune', city: 'Pune' },
  '500': { zone: 'Hyderabad', city: 'Hyderabad' },
  '700': { zone: 'Kolkata', city: 'Kolkata' },
}

export function checkDeliveryByPincode(pincode: string): DeliveryResult {
  const clean = pincode.trim()
  if (!/^\d{6}$/.test(clean)) {
    return {
      covered: false,
      message: 'Please enter a valid 6-digit pincode.',
      pickupAvailable: false,
    }
  }

  const prefix3 = clean.slice(0, 3)
  const match = PINCODE_ZONE_MAP[prefix3]

  if (match) {
    return {
      covered: true,
      zone: match.zone,
      city: match.city,
      etaHours: 24,
      message: `Great news! We deliver to ${match.city} today. Order now for delivery within 24 hours.`,
      pickupAvailable: true,
    }
  }

  return {
    covered: false,
    message: `We don't offer instant delivery to this pincode yet, but store pickup may be available nearby. Standard delivery (3-5 days) is possible — talk to Lira to confirm.`,
    pickupAvailable: false,
  }
}

export function zoneHasInventory(zone: string, inventoryCount: number): boolean {
  return inventoryCount > 0 && Boolean(zone)
}
