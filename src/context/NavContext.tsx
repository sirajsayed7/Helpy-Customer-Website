import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { hasHelpyUserSession, HELPY_AUTH_CHANGED_EVENT } from '../api/helpy'

export type Screen =
  | 'splash' | 'login' | 'signup' | 'verify' | 'home' | 'orders' | 'chat' | 'profile'
  | 'categories' | 'location' | 'service-detail' | 'booking-confirm' | 'booking-checkout'
  | 'booking-success' | 'glow-checkout' | 'chat-thread' | 'wallet' | 'favorites'
  | 'addresses' | 'contact-us' | 'terms' | 'privacy' | 'notifications'
  | 'order-detail' | 'category-services' | 'deals' | 'offers-events'
  | 'providers' | 'all-services'
  | 'reviews' | 'download-app' | 'delete-account'

interface NavState { screen: Screen; params?: any; history: { screen: Screen; params?: any }[] }

interface NavCtx {
  screen: Screen; params: any
  navigate: (s: Screen, p?: any) => void
  goBack: () => void
  canGoBack: boolean
  activeTab: string
  setActiveTab: (t: string) => void
  isLoggedIn: boolean
  login: () => void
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
  'location', 'service-detail', 'booking-confirm', 'booking-checkout', 'booking-success',
  'glow-checkout', 'chat-thread', 'wallet', 'favorites', 'addresses', 'contact-us',
  'terms', 'privacy', 'notifications', 'order-detail', 'category-services', 'deals',
  'offers-events', 'providers', 'all-services', 'reviews', 'download-app', 'delete-account'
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
  if (screen !== 'service-detail' || typeof window === 'undefined') return undefined
  const serviceVendorMapId = Number(new URLSearchParams(window.location.search).get('serviceVendorMapId'))
  return Number.isInteger(serviceVendorMapId) && serviceVendorMapId > 0 ? { serviceVendorMapId } : undefined
}

const updateUrl = (screen: Screen, replace = false, params?: any) => {
  if (typeof window === 'undefined') return
  if (screen === 'delete-account') {
    window.history[replace ? 'replaceState' : 'pushState']({ screen }, '', '/delete-account/')
    return
  }
  const search = new URLSearchParams(window.location.search)
  const serviceVendorMapId = Number(params?.serviceVendorMapId || params?.service?.serviceVendorMapId || params?.liveService?.serviceVendorMapId)
  if (screen === 'service-detail' && Number.isInteger(serviceVendorMapId) && serviceVendorMapId > 0) search.set('serviceVendorMapId', String(serviceVendorMapId))
  else search.delete('serviceVendorMapId')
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
    return () => {
      window.removeEventListener('popstate', syncFromBrowser)
      window.removeEventListener('hashchange', syncFromBrowser)
    }
  }, [])

  useEffect(() => {
    const syncAuth = () => setIsLoggedIn(hasHelpyUserSession())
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

  const login = () => {
    setIsLoggedIn(true)
    setState({ screen: 'home', params: undefined, history: [] })
    setActiveTabState('home')
    updateUrl('home')
  }

  const addBooking = (b: BookedService) => {
    setBookedServices(prev => [b, ...prev])
    setPendingReview(b)
  }

  const clearPendingReview = () => setPendingReview(null)

  return (
    <Ctx.Provider value={{ screen: state.screen, params: state.params, navigate, goBack, canGoBack: state.history.length > 0, activeTab, setActiveTab, isLoggedIn, login, bookedServices, addBooking, pendingReview, clearPendingReview }}>
      {children}
    </Ctx.Provider>
  )
}

export const useNav = () => useContext(Ctx)
