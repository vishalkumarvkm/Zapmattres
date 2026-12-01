import type { Metadata } from 'next'
import DeliveryCheckWidget from '@/components/DeliveryCheckWidget'

export const metadata: Metadata = {
  title: 'Check Delivery Availability',
  description: 'Enter your pincode to check instant, same-day mattress delivery availability in your area.',
}

export default function DeliveryCheckPage() {
  return (
    <div className="container-page max-w-lg py-16 text-center">
      <h1 className="text-2xl font-bold text-ink sm:text-3xl">Check Delivery to Your Area</h1>
      <p className="mt-2 text-sm text-ink-muted">
        Enter your pincode to see if same-day delivery is available near you.
      </p>
      <div className="mt-8 text-left">
        <DeliveryCheckWidget />
      </div>
      <p className="mt-6 text-xs text-ink-soft">
        You can also just ask Lira — tap &quot;Talk to Lira&quot; in the corner and say your pincode.
      </p>
    </div>
  )
}
