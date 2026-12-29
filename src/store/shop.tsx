import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Animal } from '@/types'
import { animalById } from '@/data/animals'
import { lookupAnimal, registerAnimals } from '@/services/registry'
import { animals as demoAnimals } from '@/data/animals'
import { useAuth } from '@/contexts/AuthContext'
import { getDisplayCurrency, setDisplayCurrency, type DisplayCurrency } from '@/lib/format'
import { loadRemote, mergeRemote, setItem, removeItem } from '@/services/cartSync'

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
  displayCurrency: DisplayCurrency
  setCurrency: (code: DisplayCurrency) => void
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
  const { user } = useAuth()
  const [cartIds, setCartIds] = useState<string[]>(() => load('pawmart_cart'))
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => load('pawmart_wishlist'))
  const [savedIds, setSavedIds] = useState<string[]>(() => load('pawmart_saved'))
  const [displayCurrency, setCurrencyState] = useState<DisplayCurrency>(() => {
    setDisplayCurrency(localStorage.getItem('pawmart_currency') ?? 'USD')
    return getDisplayCurrency()
  })
  const hydratedFor = useRef<string | null>(null)

  // On sign-in: merge the local guest selections into the user's cloud
  // cart/wishlist, then adopt the union locally.
  useEffect(() => {
    if (!user || hydratedFor.current === user.id) return
    hydratedFor.current = user.id
    ;(async () => {
      try {
        const remote = await loadRemote(user.id)
        const merge = (a: string[], b: string[]) => [...new Set([...a, ...b])]
        await Promise.all([
          mergeRemote(user.id, 'cart', cartIds),
          mergeRemote(user.id, 'wishlist', wishlistIds),
          mergeRemote(user.id, 'saved', savedIds),
        ])
        setCartIds((c) => merge(c, remote.cart))
        setWishlistIds((w) => merge(w, remote.wishlist))
        setSavedIds((s) => merge(s, remote.saved))
      } catch { /* cloud sync is best-effort; local state keeps working */ }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  useEffect(() => localStorage.setItem('pawmart_cart', JSON.stringify(cartIds)), [cartIds])
  useEffect(() => localStorage.setItem('pawmart_wishlist', JSON.stringify(wishlistIds)), [wishlistIds])
  useEffect(() => localStorage.setItem('pawmart_saved', JSON.stringify(savedIds)), [savedIds])

  const setCurrency = (code: DisplayCurrency) => {
    setDisplayCurrency(code)
    setCurrencyState(code)
    localStorage.setItem('pawmart_currency', code)
  }

  const uid = user?.id
  const addToCart = (id: string) => {
    const a = resolveById(id)
    if (!a || a.status !== 'available' || cartIds.includes(id)) return false
    setCartIds((c) => [...c, id])
    setSavedIds((s) => s.filter((x) => x !== id))
    if (uid) { setItem(uid, 'cart', id); removeItem(uid, 'saved', id) }
    return true
  }
  const removeFromCart = (id: string) => {
    setCartIds((c) => c.filter((x) => x !== id))
    if (uid) removeItem(uid, 'cart', id)
  }
  const clearCart = () => {
    if (uid) cartIds.forEach((id) => removeItem(uid, 'cart', id))
    setCartIds([])
  }
  const toggleWishlist = (id: string) => {
    const has = wishlistIds.includes(id)
    setWishlistIds((w) => (has ? w.filter((x) => x !== id) : [...w, id]))
    if (uid) (has ? removeItem(uid, 'wishlist', id) : setItem(uid, 'wishlist', id))
  }
  const saveForLater = (id: string) => {
    setCartIds((c) => c.filter((x) => x !== id))
    setSavedIds((s) => (s.includes(id) ? s : [...s, id]))
    if (uid) { removeItem(uid, 'cart', id); setItem(uid, 'saved', id) }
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
      displayCurrency,
      setCurrency,
      addToCart,
      removeFromCart,
      clearCart,
      toggleWishlist,
      saveForLater,
      moveToCart,
    }
  }, [cartIds, wishlistIds, savedIds, displayCurrency])

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}

export function useShop() {
  const ctx = useContext(ShopContext)
  if (!ctx) throw new Error('useShop must be used within ShopProvider')
  return ctx
}
