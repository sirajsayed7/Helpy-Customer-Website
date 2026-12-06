import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { clearSandboxBookingAttempt } from '../api/desktopCheckout'
import { HELPY_AUTH_CHANGED_EVENT, getHelpyAccessToken, hasHelpyUserSession } from '../api/helpy'
import type { LiveService } from '../context/HelpyDataContext'

type CartLine = { serviceId: number; quantity: number; promoCodeId?: number }
type ProviderCart = { vendorId: number; lines: CartLine[] }
type CartContextValue = {
  carts: ProviderCart[]
  update: (vendorId: number, serviceId: number, quantity: number, promoCodeId?: number | null) => void
  add: (service: LiveService, promoCodeId?: number) => void
  restore: (vendorId: number, lines: CartLine[]) => void
  clear: (vendorId: number) => void
}

const oldStorageKey = 'helpy-web-checkout-cart-v1'
const storageKey = 'helpy-web-checkout-cart-v2'
const guestOwner = 'guest'
const CartContext = createContext<CartContextValue | null>(null)
const validId = (id: number) => Number.isSafeInteger(id) && id > 0
type CartState = { token: string | null; owner?: string; carts: ProviderCart[] }

function userToken() {
  return hasHelpyUserSession() ? getHelpyAccessToken() : null
}

async function identifyCartOwner(token: string) {
  try {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
    return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
  } catch { return undefined }
}

function restoredCarts(owner: string): ProviderCart[] {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(storageKey) || 'null') as { owner?: string; carts?: ProviderCart[] } | null
    if (saved?.owner !== owner || !Array.isArray(saved.carts)) return []
    const vendors = new Set<number>()
    return saved.carts.slice(-12).flatMap(cart => {
      if (!cart || !validId(cart.vendorId) || !Array.isArray(cart.lines) || vendors.has(cart.vendorId)) return []
      vendors.add(cart.vendorId)
      const items = new Set<number>()
      const lines = cart.lines.slice(0, 24).flatMap(line => {
        if (!line || !validId(line.serviceId) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 10 || items.has(line.serviceId)) return []
        items.add(line.serviceId)
        return [{ serviceId: line.serviceId, quantity: line.quantity, promoCodeId: line.promoCodeId && validId(line.promoCodeId) ? line.promoCodeId : undefined }]
      })
      return lines.length ? [{ vendorId: cart.vendorId, lines }] : []
    })
  } catch {
    return []
  }
}

export function DesktopCartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CartState>(() => {
    const token = userToken()
    return token ? { token, carts: [] } : { token, owner: guestOwner, carts: restoredCarts(guestOwner) }
  })
  const activeToken = useRef(state.token)

  useEffect(() => {
    let revision = 0
    const identify = async (token: string, restore: boolean) => {
      const request = ++revision
      const owner = await identifyCartOwner(token)
      if (request !== revision || activeToken.current !== token) return
      const restored = restore && owner ? restoredCarts(owner) : []
      setState(current => current.token === token ? {
        token, owner, carts: current.carts.length ? current.carts : restored,
      } : current)
    }
    const updateSession = (event?: Event) => {
      const token = userToken()
      const previous = activeToken.current
      if (previous === token) return
      activeToken.current = token
      revision++
      const keepGuestDraft = !!token && !previous && event instanceof CustomEvent && event.detail?.localSignIn === true
      try { window.sessionStorage.removeItem(storageKey) } catch {}
      if (previous) clearSandboxBookingAttempt()
      setState(current => ({
        token, owner: token ? undefined : guestOwner,
        carts: keepGuestDraft ? current.carts : [],
      }))
      if (token) void identify(token, false)
    }

    const token = userToken()
    if (token !== activeToken.current) updateSession()
    else if (token) void identify(token, true)
    try { window.sessionStorage.removeItem(oldStorageKey) } catch {}
    window.addEventListener(HELPY_AUTH_CHANGED_EVENT, updateSession)
    return () => {
      revision++
      window.removeEventListener(HELPY_AUTH_CHANGED_EVENT, updateSession)
    }
  }, [])

  useEffect(() => {
    if (!state.owner || state.token !== activeToken.current) return
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({ owner: state.owner, carts: state.carts }))
    } catch {}
  }, [state])

  const carts = state.token === activeToken.current ? state.carts : []
  const setCarts = (change: (current: ProviderCart[]) => ProviderCart[]) => {
    const token = userToken()
    setState(current => {
      if (current.token !== token || token !== activeToken.current) return current
      const next = change(current.carts)
      return next === current.carts ? current : { ...current, carts: next }
    })
  }

  const update = (vendorId: number, serviceId: number, quantity: number, promoCodeId?: number | null) => {
    if (!validId(vendorId) || !validId(serviceId) || !Number.isInteger(quantity) || quantity < 0 || quantity > 10) return
    setCarts(current => {
      const existing = current.find(cart => cart.vendorId === vendorId)
      const lines = existing?.lines || []
      const index = lines.findIndex(line => line.serviceId === serviceId)
      if (index === -1 && quantity === 0) return current
      const promo = promoCodeId === undefined ? lines[index]?.promoCodeId : promoCodeId || undefined
      const item = { serviceId, quantity, promoCodeId: promo }
      const next = index === -1 ? [...lines, item] : lines.flatMap(line =>
        line.serviceId !== serviceId ? [line] : quantity ? [item] : [])
      const others = current.filter(cart => cart.vendorId !== vendorId)
      return next.length ? [...others, { vendorId, lines: next }] : others
    })
  }
  const add = (service: LiveService, promoCodeId?: number) => {
    const quantity = carts.find(cart => cart.vendorId === service.vendorId)?.lines.find(line => line.serviceId === service.serviceVendorMapId)?.quantity
    if (!quantity || promoCodeId) update(service.vendorId, service.serviceVendorMapId, quantity || 1, promoCodeId)
  }
  const restore = (vendorId: number, lines: CartLine[]) => {
    if (!validId(vendorId) || !lines.length) return
    const valid = new Map<number, CartLine>()
    for (const line of lines) {
      if (!validId(line.serviceId) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 10) return
      const quantity = (valid.get(line.serviceId)?.quantity ?? 0) + line.quantity
      if (quantity > 10) return
      valid.set(line.serviceId, { ...line, quantity })
    }
    setCarts(current => current.some(cart => cart.vendorId === vendorId) ? current : [...current, { vendorId, lines: [...valid.values()] }])
  }
  const clear = (vendorId: number) => setCarts(current => current.filter(cart => cart.vendorId !== vendorId))
  return <CartContext.Provider value={{ carts, update, add, restore, clear }}>{children}</CartContext.Provider>
}

export function useDesktopCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('Desktop cart is unavailable outside the website.')
  return context
}
