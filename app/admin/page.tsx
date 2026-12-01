'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Product } from '@/lib/types'
import type { Order } from '@/lib/orders'
import AdminShell, { type AdminTab } from '@/components/admin/AdminShell'
import CatalogTab from '@/components/admin/CatalogTab'
import InventoryTab from '@/components/admin/InventoryTab'
import OrdersTab from '@/components/admin/OrdersTab'

export default function AdminPage() {
  const [tab, setTab] = useState<AdminTab>('catalog')
  const [products, setProducts] = useState<Product[]>([])
  const [orders, setOrders] = useState<Order[]>([])

  const loadProducts = useCallback(() => {
    fetch('/api/admin/products')
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
  }, [])

  const loadOrders = useCallback(() => {
    fetch('/api/admin/orders')
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
  }, [])

  useEffect(() => {
    loadProducts()
    loadOrders()
  }, [loadProducts, loadOrders])

  return (
    <AdminShell active={tab} onChange={setTab} orderCount={orders.length}>
      {tab === 'catalog' && <CatalogTab products={products} onRefresh={loadProducts} />}
      {tab === 'inventory' && <InventoryTab products={products} onRefresh={loadProducts} />}
      {tab === 'orders' && <OrdersTab orders={orders} onRefresh={loadOrders} />}
    </AdminShell>
  )
}
