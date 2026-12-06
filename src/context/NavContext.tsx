import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { getHelpyAccessToken, hasHelpyUserSession, HELPY_AUTH_CHANGED_EVENT } from '../api/helpy'
import { bookingSandboxEnabled } from '../api/bookingSandbox'
import { resolveSandboxTapReturn } from '../api/sandboxTapReturn'

export type Screen =
  | 'splash' | 'login' | 'signup' | 'verify' | 'home' | 'orders' | 'chat' | 'profile'
  | 'appointment' | 'payment' | 'categories' | 'location' | 'service-detail' | 'booking-confirm' | 'booking-checkout'
  | 'booking-success' | 'glow-checkout' | 'chat-thread' | 'wallet' | 'favorites'
  | 'addresses' | 'contact-us' | 'terms' | 'privacy' | 'notifications'
  | 'order-detail' | 'category-services' | 'deals' | 'offers-events'
  | 'providers' | 'all-services' | 'featured-services' | 'business-detail' | 'giveaway'
  | 'reviews' | 'download-app' | 'delete-account'

interface NavState { screen: Screen; params?: any; history: { screen: Screen; params?: any }[] }

export type AuthDestination = {
  screen: 'appointment' | 'booking-checkout' | 'giveaway' | 'orders' | 'order-detail' | 'chat' | 'chat-thread' | 'contact-us'
    | 'profile' | 'wallet' | 'addresses' | 'notifications'
  params?: Record<string, unknown>
}

interface NavCtx {
  screen: Screen; params: any
  navigate: (s: Screen, p?: any) => void
  goBack: () => void
  canGoBack: boolean
  activeTab: string
  setActiveTab: (t: string) => void
  isLoggedIn: boolean
  sessionRevision: number
  login: (destination?: AuthDestination) => void
  bookedServices: BookedService[]
  addBooking: (b: BookedService) => void
  pendingReview: BookedService | null
  clearPendingReview: () => void
}

export interface BookedService {
  id: string; provider: string; service: string
  date: string; time: string; price: string
  status: 'Confirmed'|'In Progress'|'Completed'
  providerBg: string; providerEmoji: string
  providerImage?: string
  addressLabel?: string; address?: string; addressDetails?: string
}

const Ctx = createContext<NavCtx>(null as any)

const SCREENS: Screen[] = [
  'splash', 'login', 'signup', 'verify', 'home', 'orders', 'chat', 'profile', 'categories',
  'appointment', 'payment', 'location', 'service-detail', 'booking-confirm', 'booking-checkout', 'booking-success',
  'glow-checkout', 'chat-thread', 'wallet', 'favorites', 'addresses', 'contact-us',
  'terms', 'privacy', 'notifications', 'order-detail', 'category-services', 'deals',
  'offers-events', 'providers', 'all-services', 'featured-services', 'business-detail', 'giveaway', 'reviews', 'download-app', 'delete-account'
]

const screenFromUrl = (): Screen => {
  if (typeof window === 'undefined') return 'splash'
  if (/^\/delete-account\/?$/i.test(window.location.pathname)) return 'delete-account'
  const hash = window.location.hash.replace('#', '')
  if (!hash) return window.matchMedia('(max-width: 767px)').matches ? 'download-app' : 'home'
  const candidate = hash as Screen
  return SCREENS.includes(candidate) ? candidate : 'splash'
}

const paramsFromUrl = (screen: Screen) => {
  if (typeof window === 'undefined') return undefined
  const search = new URLSearchParams(window.location.search)
  if (screen === 'service-detail' || screen === 'appointment' || screen === 'payment') {
    const id = Number(search.get('serviceVendorMapId'))
    const promoCodeId = Number(search.get('promoCodeId'))
    const branchId = Number(search.get('branchId'))
    return Number.isSafeInteger(id) && id > 0 ? {
      serviceVendorMapId: id,
      promoCodeId: Number.isSafeInteger(promoCodeId) && promoCodeId > 0 ? promoCodeId : undefined,
      branchId: Number.isSafeInteger(branchId) && branchId > 0 ? branchId : undefined,
    } : undefined
  }
  if (screen === 'reviews') {
    const serviceVendorMapId = Number(search.get('serviceVendorMapId'))
    return Number.isSafeInteger(serviceVendorMapId) && serviceVendorMapId > 0 ? { serviceVendorMapId } : undefined
  }
  const key = screen === 'business-detail' || screen === 'booking-checkout' ? 'vendorId'
    : screen === 'category-services' ? 'categoryId'
    : ['order-detail', 'booking-success', 'chat-thread'].includes(screen) ? 'bookingId' : undefined
  if (key) {
    const id = Number(search.get(key))
    return Number.isSafeInteger(id) && id > 0 ? (key === 'bookingId' ? { id: String(id) } : { [key]: id }) : undefined
  }
  if (screen === 'all-services' || screen === 'providers' || screen === 'featured-services') {
    const query = search.get('q')
    const categoryId = Number(search.get('categoryId'))
    return { query: query ?? '', categoryId: Number.isSafeInteger(categoryId) && categoryId > 0 ? categoryId : undefined }
  }
  return undefined
}

const updateUrl = (screen: Screen, replace = false, params?: any) => {
  if (typeof window === 'undefined') return
  if (screen === 'delete-account') {
    window.history[replace ? 'replaceState' : 'pushState']({ screen }, '', '/delete-account/')
    return
  }
  const search = new URLSearchParams(window.location.search)
  search.delete('tap_id')
  const serviceVendorMapId = Number(params?.serviceVendorMapId || params?.service?.serviceVendorMapId || params?.liveService?.serviceVendorMapId || params?.booking?.service?.serviceVendorMapId)
  if ((['service-detail', 'reviews', 'appointment', 'payment'].includes(screen)) && Number.isSafeInteger(serviceVendorMapId) && serviceVendorMapId > 0) search.set('serviceVendorMapId', String(serviceVendorMapId))
  else search.delete('serviceVendorMapId')
  for (const name of ['promoCodeId', 'branchId']) {
    const value = Number(params?.[name])
    if (screen === 'service-detail' && Number.isSafeInteger(value) && value > 0) search.set(name, String(value))
    else search.delete(name)
  }
  const vendorId = Number(params?.vendorId)
  if ((screen === 'business-detail' || screen === 'booking-checkout') && Number.isSafeInteger(vendorId) && vendorId > 0) search.set('vendorId', String(vendorId))
  else search.delete('vendorId')
  const bookingId = String(params?.id ?? params?.bookingId ?? params?.booking?.id ?? '')
  if (['order-detail', 'booking-success', 'chat-thread'].includes(screen) && /^[1-9]\d*$/.test(bookingId)) search.set('bookingId', bookingId)
  else search.delete('bookingId')
  const catalog = ['all-services', 'providers', 'featured-services', 'category-services'].includes(screen)
  const categoryId = Number(params?.categoryId)
  if (catalog && Number.isSafeInteger(categoryId) && categoryId > 0) search.set('categoryId', String(categoryId))
  else search.delete('categoryId')
  if (catalog && typeof params?.query === 'string' && params.query.trim()) search.set('q', params.query.trim())
  else search.delete('q')
  const query = search.toString()
  const url = `${window.location.pathname}${query ? `?${query}` : ''}#${screen}`
  window.history[replace ? 'replaceState' : 'pushState']({ screen }, '', url)
}

export function NavProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<NavState>(() => {
    const screen = screenFromUrl()
    return { screen, params: paramsFromUrl(screen), history: [] }
  })
  const [activeTab, setActiveTabState] = useState('home')
  const [isLoggedIn, setIsLoggedIn] = useState(() => hasHelpyUserSession())
  const activeUserSession = useRef(isLoggedIn ? getHelpyAccessToken() : null)
  const [sessionRevision, setSessionRevision] = useState(0)
  const [bookedServices, setBookedServices] = useState<BookedService[]>([])
  const [pendingReview, setPendingReview] = useState<BookedService | null>(null)

  useEffect(() => {
    const syncFromBrowser = () => {
      const screen = screenFromUrl()
      const params = paramsFromUrl(screen)
      setState(current => screen === current.screen && JSON.stringify(current.params ?? {}) === JSON.stringify(params ?? {}) ? current : { screen, params, history: [] })
    }
    window.addEventListener('popstate', syncFromBrowser)
    window.addEventListener('hashchange', syncFromBrowser)
    let active = true
    const callback = new URL(window.location.href)
    if (bookingSandboxEnabled() && callback.searchParams.has('tap_id')) {
      const href = callback.href
      void resolveSandboxTapReturn(callback).catch(() => undefined).then(id => {
        if (!active || window.location.href !== href) return
        if (id && ['', '#order-detail', '#booking-success'].includes(callback.hash)) {
          callback.searchParams.set('bookingId', id)
          callback.hash = '#order-detail'
        } else callback.searchParams.delete('tap_id')
        window.history.replaceState(window.history.state, '', callback)
        syncFromBrowser()
      })
    }
    return () => {
      active = false
      window.removeEventListener('popstate', syncFromBrowser)
      window.removeEventListener('hashchange', syncFromBrowser)
    }
  }, [])

  useEffect(() => {
    const syncAuth = () => {
      const token = hasHelpyUserSession() ? getHelpyAccessToken() : null
      if (activeUserSession.current !== token) {
        activeUserSession.current = token
        setSessionRevision(value => value + 1)
      }
      setIsLoggedIn(Boolean(token))
    }
    const syncFromOtherTab = (event: StorageEvent) => {
      if (event.key !== 'helpy_session_token' && event.key !== 'helpy_session_kind') return
      if (event.key === 'helpy_session_token' && !event.newValue && window.sessionStorage.getItem('helpy_session_kind') === 'user') {
        window.sessionStorage.removeItem('helpy_session_token')
        window.sessionStorage.removeItem('helpy_session_kind')
        window.sessionStorage.removeItem('helpy_firebase_custom_token')
        window.sessionStorage.removeItem('helpy_firebase_session')
      }
      syncAuth()
      window.dispatchEvent(new Event(HELPY_AUTH_CHANGED_EVENT))
    }
    window.addEventListener(HELPY_AUTH_CHANGED_EVENT, syncAuth)
    window.addEventListener('storage', syncFromOtherTab)
    return () => {
      window.removeEventListener(HELPY_AUTH_CHANGED_EVENT, syncAuth)
      window.removeEventListener('storage', syncFromOtherTab)
    }
  }, [])

  const navigate = (screen: Screen, params?: any) => {
    setState(s => ({ screen, params, history: [...s.history, { screen: s.screen, params: s.params }] }))
    updateUrl(screen, false, params)
  }

  const goBack = () =>
    setState(s => {
      const history = [...s.history]
      const prev = history.pop()
      if (prev) updateUrl(prev.screen, true, prev.params)
      return prev ? { screen: prev.screen, params: prev.params, history } : s
    })

  const setActiveTab = (t: string) => {
    setActiveTabState(t)
    setState({ screen: t as Screen, params: undefined, history: [] })
    updateUrl(t as Screen)
  }

  const login = (destination?: AuthDestination) => {
    const screen = destination?.screen ?? 'home'
    setIsLoggedIn(true)
    setState({ screen, params: destination?.params, history: [] })
    setActiveTabState('home')
    updateUrl(screen, true, destination?.params)
  }

  const addBooking = (b: BookedService) => {
    setBookedServices(prev => [b, ...prev])
    setPendingReview(b)
  }

  const clearPendingReview = () => setPendingReview(null)

  return (
    <Ctx.Provider value={{ screen: state.screen, params: state.params, navigate, goBack, canGoBack: state.history.length > 0, activeTab, setActiveTab, isLoggedIn, sessionRevision, login, bookedServices, addBooking, pendingReview, clearPendingReview }}>
      {children}
    </Ctx.Provider>
  )
}

export const useNav = () => useContext(Ctx)
