'use client'

import type { PaymentOption } from './types'

export interface CartItem {
  product_id: string
  slug: string
  product_name: string
  brand: string
  size_label: string
  selling_price: number
  image_url: string
  payment_options: PaymentOption[]
  quantity: number
}

const CART_KEY = 'zapmattress_cart_v1'

export function getCart(): CartItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(CART_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveCart(items: CartItem[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(items))
  window.dispatchEvent(new Event('cart-updated'))
}

export function addToCart(item: Omit<CartItem, 'quantity'>, quantity = 1) {
  const cart = getCart()
  const existing = cart.find(
    (c) => c.product_id === item.product_id && c.size_label === item.size_label
  )
  if (existing) {
    existing.quantity += quantity
  } else {
    cart.push({ ...item, quantity })
  }
  saveCart(cart)
}

export function updateQuantity(product_id: string, size_label: string, quantity: number) {
  let cart = getCart()
  if (quantity <= 0) {
    cart = cart.filter((c) => !(c.product_id === product_id && c.size_label === size_label))
  } else {
    cart = cart.map((c) =>
      c.product_id === product_id && c.size_label === size_label ? { ...c, quantity } : c
    )
  }
  saveCart(cart)
}

export function removeFromCart(product_id: string, size_label: string) {
  const cart = getCart().filter(
    (c) => !(c.product_id === product_id && c.size_label === size_label)
  )
  saveCart(cart)
}

export function clearCart() {
  saveCart([])
}

export function cartTotal(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.selling_price * item.quantity, 0)
}

export function cartCount(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0)
}
