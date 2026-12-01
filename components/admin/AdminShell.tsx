'use client'

import { useRouter } from 'next/navigation'

export type AdminTab = 'catalog' | 'inventory' | 'orders'

const NAV: { key: AdminTab; label: string; icon: React.ReactNode }[] = [
  {
    key: 'catalog',
    label: 'Catalog Manager',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    key: 'inventory',
    label: 'Inventory',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 8l-9-5-9 5 9 5 9-5z" />
        <path d="M3 8v8l9 5 9-5V8" />
        <path d="M12 13v8" />
      </svg>
    ),
  },
  {
    key: 'orders',
    label: 'Orders',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 01-8 0" />
      </svg>
    ),
  },
]

export default function AdminShell({
  active,
  onChange,
  orderCount,
  children,
}: {
  active: AdminTab
  onChange: (tab: AdminTab) => void
  orderCount: number
  children: React.ReactNode
}) {
  const router = useRouter()

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' })
    router.push('/admin/login')
    router.refresh()
  }

  return (
    <div className="flex min-h-screen bg-surface-alt">
      <aside className="sticky top-0 flex h-screen w-56 flex-none flex-col border-r border-border bg-white p-3.5 max-md:h-auto max-md:w-full max-md:flex-row max-md:items-center max-md:gap-4 max-md:border-b max-md:border-r-0">
        <div className="mb-6 flex items-center gap-2.5 px-1.5 max-md:mb-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
            Z
          </div>
          <span className="font-bold text-ink">Zapmattress</span>
        </div>
        <nav className="flex flex-col gap-1 max-md:flex-row max-md:overflow-x-auto">
          {NAV.map((item) => (
            <button
              key={item.key}
              onClick={() => onChange(item.key)}
              className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                active === item.key ? 'bg-primary-light text-primary' : 'text-ink-muted hover:bg-surface-alt hover:text-ink'
              }`}
            >
              {item.icon}
              {item.label}
              {item.key === 'orders' && orderCount > 0 && (
                <span className="ml-auto rounded-full bg-surface-alt px-1.5 py-0.5 text-[10px] font-bold text-ink-soft">
                  {orderCount}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="mt-auto border-t border-border pt-3 max-md:ml-auto max-md:border-l max-md:border-t-0 max-md:pl-3 max-md:pt-0">
          <button
            onClick={handleLogout}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-muted hover:bg-surface-alt hover:text-ink"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
              <path d="M16 17l5-5-5-5" />
              <path d="M21 12H9" />
            </svg>
            Log out
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
