import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'About Us',
  description: 'Zapmattress — founded July 2026, backed by industry veterans, bringing instant mattress delivery to consumers. 5,000+ orders delivered in 4 months.',
}

export default function AboutPage() {
  return (
    <div className="container-page max-w-3xl py-12">
      <h1 className="text-3xl font-bold text-ink">About Zapmattress</h1>
      <p className="mt-4 text-base leading-relaxed text-ink-muted">
        Zapmattress was founded in July 2026 with a simple idea: buying a mattress shouldn&apos;t mean
        waiting a week for it to show up. We&apos;re backed by a team of industry veterans — people
        who&apos;ve built logistics, retail, and consumer-tech companies before — who came together to
        bring instant, same-day mattress delivery to everyday consumers.
      </p>
      <p className="mt-4 text-base leading-relaxed text-ink-muted">
        In our first four months, we processed over <strong className="text-ink">5,000 orders</strong>,
        built a multi-brand catalogue spanning memory foam, orthopedic, latex, pocket spring, and
        cooling-grid mattresses, and launched Lira — our AI voice shopping assistant — to help
        customers find the right mattress for their body, sleep style, and budget without
        scrolling through endless product pages.
      </p>

      <div className="mt-10 grid gap-5 sm:grid-cols-3">
        <Stat value="Jul 2026" label="Founded" />
        <Stat value="5,000+" label="Orders in 4 months" />
        <Stat value="24 hrs" label="Avg. delivery time" />
      </div>

      <h2 className="mt-12 text-xl font-bold text-ink">Why we exist</h2>
      <p className="mt-3 text-base leading-relaxed text-ink-muted">
        Mattress shopping online has historically meant long delivery windows, generic
        recommendations, and no one to actually talk to. We built Zapmattress to fix all three: a
        fast, reliable delivery network; a multi-brand catalogue so you&apos;re never locked into
        one manufacturer; and Lira, an AI voice agent built into every page, so you can simply ask
        for what you need.
      </p>

      <h2 className="mt-12 text-xl font-bold text-ink">Leadership</h2>
      <p className="mt-3 text-base leading-relaxed text-ink-muted">
        Zapmattress is backed by industry veterans with deep experience across e-commerce
        logistics, retail operations, and consumer technology — brought together to solve the
        "day-long wait" problem in mattress delivery for good.
      </p>
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-border p-5 text-center">
      <p className="text-2xl font-bold text-primary">{value}</p>
      <p className="mt-1 text-sm text-ink-muted">{label}</p>
    </div>
  )
}
