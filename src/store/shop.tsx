import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Animal } from '@/types'
import { animalById } from '@/data/animals'
import { lookupAnimal, registerAnimals } from '@/services/registry'
import { animals as demoAnimals } from '@/data/animals'

registerAnimals(demoAnimals)
const resolveById = (id: string) => lookupAnimal(id) ?? animalById(id)

interface ShopState {
  cartIds: string[]
  wishlistIds: string[]
  savedIds: string[]
  cart: Animal[]
  wishlist: Animal[]
  saved: Animal[]
  cartCount: number
  subtotal: number
  addToCart: (id: string) => boolean
  removeFromCart: (id: string) => void
  clearCart: () => void
  toggleWishlist: (id: string) => void
  saveForLater: (id: string) => void
  moveToCart: (id: string) => boolean
}

const ShopContext = createContext<ShopState | null>(null)

function load(key: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '[]')
  } catch {
    return []
  }
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [cartIds, setCartIds] = useState<string[]>(() => load('pawmart_cart'))
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => load('pawmart_wishlist'))
  const [savedIds, setSavedIds] = useState<string[]>(() => load('pawmart_saved'))

  useEffect(() => localStorage.setItem('pawmart_cart', JSON.stringify(cartIds)), [cartIds])
  useEffect(() => localStorage.setItem('pawmart_wishlist', JSON.stringify(wishlistIds)), [wishlistIds])
  useEffect(() => localStorage.setItem('pawmart_saved', JSON.stringify(savedIds)), [savedIds])

  const addToCart = (id: string) => {
    const a = resolveById(id)
    if (!a || a.status !== 'available' || cartIds.includes(id)) return false
    setCartIds((c) => [...c, id])
    setSavedIds((s) => s.filter((x) => x !== id))
    return true
  }
  const removeFromCart = (id: string) => setCartIds((c) => c.filter((x) => x !== id))
  const clearCart = () => setCartIds([])
  const toggleWishlist = (id: string) =>
    setWishlistIds((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))
  const saveForLater = (id: string) => {
    setCartIds((c) => c.filter((x) => x !== id))
    setSavedIds((s) => (s.includes(id) ? s : [...s, id]))
  }
  const moveToCart = (id: string) => addToCart(id)

  const value = useMemo<ShopState>(() => {
    const resolve = (ids: string[]) => ids.map(resolveById).filter((a): a is Animal => !!a)
    const cart = resolve(cartIds)
    return {
      cartIds,
      wishlistIds,
      savedIds,
      cart,
      wishlist: resolve(wishlistIds),
      saved: resolve(savedIds),
      cartCount: cart.length,
      subtotal: cart.reduce((s, a) => s + a.price, 0),
      addToCart,
      removeFromCart,
      clearCart,
      toggleWishlist,
      saveForLater,
      moveToCart,
    }
  }, [cartIds, wishlistIds, savedIds])

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}

export function useShop() {
  const ctx = useContext(ShopContext)
  if (!ctx) throw new Error('useShop must be used within ShopProvider')
  return ctx
}
