import {
  ArrowLeft, ArrowRight, Bell, Bookmark, CalendarDays, ChevronDown, CircleHelp,
  Heart, Home, LayoutGrid, LogOut, MapPin, Menu, MessageCircle,
  Search, ShieldCheck, ShoppingBag, Sparkles, UserRound, Wallet, X,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { type Screen, useNav } from '../context/NavContext'
import { customerDirection, useCustomerDocumentLanguage, useCustomerLanguage } from '../lib/customerLanguage'
import { customerText, type CustomerMessage } from '../lib/customerLanguageText'
import { DesktopLanguageToggle } from './DesktopLanguageToggle'
import DesktopCatalogLocation from './DesktopCatalogLocation'
import { BusinessStorefront, DesktopSavedItems, DiscoveryCatalog, DiscoveryDeals, DiscoveryHome } from './DesktopDiscovery'
import { DesktopBookingReview, DesktopServiceDetails } from './DesktopBooking'
import { DesktopBookingDetails, DesktopBookingList } from './DesktopBookings'
import { DesktopCartProvider, useDesktopCart } from './DesktopCart'
import { DesktopSavedProvider } from './DesktopSaved'
import { DesktopUnreadMessagesProvider, useDesktopUnreadMessages } from './DesktopUnreadMessages'
import { hasHelpyUserSession, helpyApi, isUnreadHelpyNotification } from '../api/helpy'
import { useHelpyData } from '../context/HelpyDataContext'

const PublishedBooking = lazy(() => import('../publishedCheckout/PublishedBooking'))
const DesktopAuthScreen = lazy(() => import('./DesktopAuthScreen'))
const DesktopAccountViews = lazy(() => import('./DesktopAccountViews'))
const DesktopBookingMessages = lazy(() => import('./DesktopBookingMessages').then(module => ({ default: module.DesktopBookingMessages })))
const DesktopGiveaway = lazy(() => import('./DesktopGiveaway'))
const DesktopHelp = lazy(() => import('./DesktopHelp'))
const DesktopServiceReviews = lazy(() => import('./DesktopServiceReviews'))

const NAV_ITEMS: Array<{ screen: Screen; label: CustomerMessage; icon: typeof Home }> = [
  { screen: 'home', label: 'Discover', icon: Home },
  { screen: 'all-services', label: 'Browse services', icon: LayoutGrid },
  { screen: 'orders', label: 'My bookings', icon: CalendarDays },
  { screen: 'chat', label: 'Messages', icon: MessageCircle },
]

const arabicScreens = new Set<Screen>([
  'splash', 'login', 'signup', 'verify', 'home', 'categories', 'category-services', 'all-services',
  'featured-services', 'providers', 'business-detail', 'deals', 'offers-events', 'favorites',
  'service-detail', 'booking-checkout', 'booking-confirm', 'glow-checkout', 'booking-success',
  'orders', 'order-detail', 'giveaway', 'chat', 'chat-thread', 'contact-us', 'terms', 'privacy',
  'profile', 'wallet', 'notifications', 'addresses', 'location', 'reviews',
])

function useDesktopText() {
  const language = useCustomerLanguage()
  return (label: CustomerMessage, values?: Record<string, string | number>) => customerText(language, label, values)
}

export default function DesktopWebsite() {
  return <DesktopCartProvider><DesktopSavedProvider><DesktopUnreadMessagesProvider>
    <DesktopWebsiteContent />
  </DesktopUnreadMessagesProvider></DesktopSavedProvider></DesktopCartProvider>
}

function DesktopWebsiteContent() {
  const { screen: requestedScreen, params, navigate, goBack, canGoBack, login, sessionRevision } = useNav()
  const screen: Screen = requestedScreen === 'download-app' ? 'home' : requestedScreen
  const language = useCustomerLanguage()
  const t = useDesktopText()
  const contentLanguage = arabicScreens.has(screen) ? language : 'en'
  useCustomerDocumentLanguage(language)
  const topLevelScreens: Screen[] = ['home', 'all-services', 'providers', 'deals', 'orders', 'chat', 'chat-thread', 'profile', 'notifications', 'wallet', 'favorites', 'addresses']

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [screen])

  if (screen === 'splash') return <WelcomeScreen navigate={navigate} />
  if (screen === 'verify' && !params?.email) return <DesktopAuthScreen screen="login" params={undefined} navigate={navigate} goBack={() => navigate('home')} login={login} />
  if (screen === 'login' || screen === 'signup' || screen === 'verify') return <DesktopAuthScreen screen={screen} params={params} navigate={navigate} goBack={canGoBack ? goBack : () => navigate('home')} login={login} />

  return <div className="website-shell min-h-screen bg-[#f4f8ff] text-[#102044]">
    <DesktopTopBar screen={screen} navigate={navigate} />
    <main lang={contentLanguage} dir={customerDirection(contentLanguage)} className="min-w-0 px-4 py-5 sm:px-7 lg:px-10 lg:py-7">
        {language !== contentLanguage && <p lang={language} dir={customerDirection(language)}
          className="mx-auto mb-4 max-w-[1440px] text-sm text-[#526482]">{t('This page is currently available in English.')}</p>}
        <div className="mx-auto max-w-[1440px]">
          {canGoBack && !topLevelScreens.includes(screen) && <button onClick={goBack} className="mb-5 inline-flex items-center gap-2 text-sm font-black text-[#5d6c8b] transition hover:text-[#0967ff]"><ArrowLeft size={16} className="rtl:rotate-180" /> {customerText(contentLanguage, 'Back')}</button>}
          <Suspense fallback={<p className="rounded-2xl border border-[#dce8f7] bg-white p-5 text-sm text-[#526482]" role="status">{customerText(contentLanguage, 'Loading…')}</p>}>
            <DesktopRoute key={sessionRevision} screen={screen} params={params} navigate={navigate} />
          </Suspense>
        </div>
    </main>
    {screen === 'home' && <GuestBookingPrompt navigate={navigate} />}
  </div>
}

function GuestBookingPrompt({ navigate }: { navigate: (screen: Screen, params?: any) => void }) {
  const t = useDesktopText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [visible, setVisible] = useState(false)
  const signedIn = hasHelpyUserSession()

  useEffect(() => {
    if (signedIn) return
    const timer = window.setTimeout(() => setVisible(true), 420)
    return () => window.clearTimeout(timer)
  }, [signedIn])

  useEffect(() => {
    const panel = dialog.current
    if (visible && !signedIn && panel && !panel.open) panel.showModal()
  }, [visible, signedIn])

  if (signedIn || !visible) return null

  const close = () => dialog.current?.close()
  const proceed = (screen: 'signup' | 'login') => {
    close()
    navigate(screen)
  }

  return <dialog ref={dialog} onClose={() => setVisible(false)} aria-labelledby="guest-booking-title" aria-describedby="guest-booking-description"
    onClick={event => { if (event.target === event.currentTarget) close() }}
    className="m-auto max-h-[calc(100dvh-2.5rem)] w-[calc(100%-2.5rem)] max-w-[510px] overflow-y-auto rounded-[32px] bg-transparent p-0 shadow-[0_28px_90px_rgba(8,27,70,.28)] backdrop:bg-[#071434]/30 backdrop:backdrop-blur-md">
    <section className="relative w-full overflow-hidden rounded-[32px] border border-white/75 bg-white/70 p-7 backdrop-blur-2xl sm:p-9">
      <div className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-[#87c5ff]/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 h-64 w-64 rounded-full bg-[#9ff0e8]/35 blur-3xl" />
      <button onClick={close} className="absolute end-5 top-5 z-10 grid h-9 w-9 place-items-center rounded-full border border-white/90 bg-white/70 text-[#64738e] transition hover:bg-white" aria-label={t("Close")}><X size={18} aria-hidden="true" /></button>
      <div className="relative">
        <h2 id="guest-booking-title" className="max-w-md pe-9 text-[32px] font-black leading-[1.05] tracking-[-.045em] text-[#0b1a42]">{t("Sign in to book your next service.")}</h2>
        <p id="guest-booking-description" className="mt-4 max-w-md text-[15px] font-semibold leading-6 text-[#64738e]">{t("Create an account to choose a time, save your location, track bookings and message your provider.")}</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button onClick={() => proceed('signup')} className="flex h-[52px] items-center justify-center gap-2 rounded-[17px] bg-[#0967ff] px-5 text-sm font-black text-white shadow-[0_12px_24px_rgba(9,103,255,.25)] transition hover:bg-[#0759df]">
            {t("Create account")} <ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" />
          </button>
          <button onClick={() => proceed('login')} className="h-[52px] rounded-[17px] border border-white/90 bg-white/75 px-5 text-sm font-black text-[#0b2a6d] shadow-sm transition hover:bg-white">
            {t("Sign in")}
          </button>
        </div>
        <button onClick={close} className="mt-5 w-full text-center text-xs font-bold text-[#697995] transition hover:text-[#0967ff]">{t("Continue browsing for now")}</button>
      </div>
    </section>
  </dialog>
}

function DesktopTopBar({ screen, navigate }: { screen: Screen; navigate: (screen: Screen, params?: any) => void }) {
  const t = useDesktopText()
  const { page: unreadPage } = useDesktopUnreadMessages()
  const hasUnreadMessages = Boolean(unreadPage?.items.length)
  const { profile, notifications } = useHelpyData()
  const { carts } = useDesktopCart()
  const latestCart = carts[carts.length - 1]
  const cartCount = carts.reduce((count, cart) => count + cart.lines.reduce((total, line) => total + line.quantity, 0), 0)
  const [query, setQuery] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const searchLabel = t("Search services and providers")
  const searchForm = <form role="search" aria-label={searchLabel} className="relative" onSubmit={event => {
    event.preventDefault()
    navigate('all-services', { query })
  }}>
    <input type="search" enterKeyHint="search" aria-label={searchLabel} value={query} onChange={event => setQuery(event.target.value)} placeholder={searchLabel}
      className="h-11 w-full rounded-2xl border border-[#dfe8f5] bg-[#f8faff] ps-11 pe-4 text-sm font-semibold outline-none transition focus:border-[#0967ff] focus:bg-white focus:ring-4 focus:ring-blue-50" />
    <button type="submit" aria-label={searchLabel} className="absolute inset-y-0 start-0 grid w-11 place-items-center rounded-s-2xl text-[#7e8da9] hover:text-[#0967ff]">
      <Search size={17} aria-hidden="true" />
    </button>
  </form>
  const hasUserSession = hasHelpyUserSession()
  const unreadNotifications = hasUserSession ? notifications.filter(isUnreadHelpyNotification).length : 0
  const selected = (target: Screen) => screen === target || (target === 'chat' && screen === 'chat-thread')
    || (target === 'all-services' && ['categories', 'category-services', 'providers', 'featured-services', 'business-detail', 'offers-events', 'service-detail'].includes(screen))
  const accountLinks: Array<{ screen: Screen; label: CustomerMessage; icon: typeof UserRound }> = [
    { screen: 'profile', label: 'My profile', icon: UserRound },
    { screen: 'wallet', label: 'Wallet & payments', icon: Wallet },
    { screen: 'favorites', label: 'Saved services', icon: Heart },
    { screen: 'addresses', label: 'Saved locations', icon: MapPin },
  ]
  const profileName = profile?.name || t('My account')
  const signOut = () => {
    void helpyApi.signOut()
    setProfileOpen(false)
    navigate('home')
  }
  return <header className="sticky top-0 z-50 border-b border-[#e2eaf6] bg-white/95 backdrop-blur-xl">
    <div className="mx-auto flex h-[82px] max-w-[1840px] items-center gap-2 px-4 sm:gap-3 sm:px-5 lg:px-7 2xl:gap-5">
      <button onClick={() => navigate('home')} className="grid h-14 w-[72px] shrink-0 place-items-center rounded-xl" aria-label={t("Helpy home")}><img src="/assets/customer-app/mark.png" alt="" width="58" height="41" className="h-10 w-[58px] object-contain"/></button>
      {screen !== 'home' && <div className="hidden min-w-0 flex-1 lg:block">{searchForm}</div>}
      <nav className="hidden shrink-0 items-center gap-1 md:flex xl:gap-1.5 2xl:gap-3" aria-label={t("Explore")}>
        {NAV_ITEMS.map(item => <button key={item.screen} onClick={() => navigate(item.screen)} aria-label={t(item.label)} title={t(item.label)} aria-current={selected(item.screen) ? 'page' : undefined}
          aria-describedby={item.screen === 'chat' && hasUnreadMessages ? 'unread-booking-messages' : undefined}
          className={`relative inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl px-2 text-sm font-bold transition xl:px-3 ${selected(item.screen) ? 'bg-[#e6f0ff] text-[#0759db]' : 'text-[#405472] hover:bg-[#f3f7ff] hover:text-[#0967ff]'}`}>
          <item.icon size={18} /><span className="hidden xl:inline">{t(item.label)}</span>
          {item.screen === 'chat' && hasUnreadMessages && <>
            <span aria-hidden="true" className="absolute end-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-[#0967ff] ring-2 ring-white" />
            <span id="unread-booking-messages" className="sr-only">{t('Unread booking conversations')}</span>
          </>}
        </button>)}
      </nav>
      <button onClick={() => setNavOpen(value => !value)} className="ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#52617d] transition hover:bg-blue-50 md:hidden" aria-label={t("Open navigation")}><Menu size={21}/></button>
      <div className="ms-auto flex shrink-0 items-center gap-2 ps-3 2xl:ps-5">
        <div className="flex items-center gap-2 border-s border-[#e5ecf6] ps-3 2xl:ps-5">
        <DesktopCatalogLocation key={screen} />
        {latestCart && <button onClick={() => navigate('booking-checkout', { vendorId: latestCart.vendorId })} aria-label={t('Booking cart ({count})', { count: cartCount })}
          className="relative rounded-xl p-2.5 text-[#52617d] transition hover:bg-blue-50">
          <ShoppingBag size={19} /><span className="absolute -right-0.5 top-0 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#0967ff] px-0.5 text-[9px] font-bold text-white">{cartCount}</span>
        </button>}
        <button onClick={() => navigate('favorites')} className="rounded-xl p-2.5 text-[#52617d] transition hover:bg-blue-50" aria-label={t("Saved items")} title={t("Saved items")}><Bookmark size={19} /></button>
        <button onClick={() => navigate('notifications')} className="relative rounded-xl p-2.5 text-[#52617d] transition hover:bg-blue-50" aria-label={t("Notifications")} title={t("Notifications")}><Bell size={19}/>{unreadNotifications > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#ff5c7a] ring-2 ring-white"/>}</button>
        </div>
        <div className="h-8 border-s border-[#e5ecf6]" aria-hidden="true"/>
        <div className="flex items-center gap-2">
        <DesktopLanguageToggle />
        {hasUserSession ? <><button onClick={() => navigate('profile')} className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0967ff] to-[#5f8cff] text-white shadow-md shadow-blue-200" aria-label={t("Open profile")}><UserRound size={20}/></button><button onClick={() => setProfileOpen(value => !value)} className={`rounded-xl p-2 text-[#52617d] transition hover:bg-blue-50 ${profileOpen ? 'bg-blue-50 text-[#0967ff]' : ''}`} aria-label={t("Open account menu")}><ChevronDown size={18} className={`transition ${profileOpen ? 'rotate-180' : ''}`}/></button></> : <button onClick={() => navigate('login')} className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-br from-[#0967ff] to-[#5f8cff] px-3 text-sm font-black text-white shadow-md shadow-blue-200" aria-label={t("Sign in")}><UserRound size={18}/><span className="hidden md:inline">{t("Sign in")}</span></button>}
        </div>
      </div>
    </div>
    {screen !== 'home' && <div className="hidden px-5 pb-3 md:block lg:hidden">{searchForm}</div>}
    {navOpen && <div className="border-t border-[#edf1f7] bg-white px-4 py-3 shadow-lg md:hidden"><div className="mx-auto flex max-w-[1540px] gap-2 overflow-x-auto">{NAV_ITEMS.map(item => <button key={item.screen} onClick={() => { navigate(item.screen); setNavOpen(false) }} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-xs font-black ${selected(item.screen) ? 'bg-[#0967ff] text-white' : 'bg-[#f4f7fc] text-[#596984]'}`}><item.icon size={17}/>{t(item.label)}</button>)}</div></div>}
    {profileOpen && hasUserSession && <><button onClick={() => setProfileOpen(false)} className="fixed inset-0 top-[82px] z-40" aria-label={t("Close account menu")}/><div className="absolute end-5 top-[74px] z-50 w-[290px] overflow-hidden rounded-[24px] border border-[#e2eaf5] bg-white p-2 shadow-2xl shadow-[#102044]/15 lg:end-12"><button onClick={() => { navigate('profile'); setProfileOpen(false) }} className="flex w-full items-center gap-3 rounded-2xl bg-[#f3f8ff] p-3 text-start"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0967ff] text-white shadow-sm"><UserRound size={20}/></span><span><span className="block text-sm font-black">{profileName}</span><span className="mt-0.5 block text-xs font-semibold text-[#7b89a1]">{t("View profile & account")}</span></span></button><div className="my-2 border-t border-[#edf1f7]"/>{accountLinks.map(link => <button key={link.screen} onClick={() => { navigate(link.screen); setProfileOpen(false) }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-bold text-[#53627c] transition hover:bg-[#f4f8ff] hover:text-[#0967ff]"><link.icon size={18}/>{t(link.label)}</button>)}<div className="my-2 border-t border-[#edf1f7]"/><button onClick={() => { navigate('contact-us'); setProfileOpen(false) }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-bold text-[#53627c] transition hover:bg-[#f4f8ff] hover:text-[#0967ff]"><CircleHelp size={18}/>{t("Help centre")}</button><button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-bold text-[#53627c] transition hover:bg-[#f4f8ff] hover:text-[#0967ff]"><LogOut size={18}/>{t("Sign out")}</button></div></>}
  </header>
}
function DesktopRoute({ screen, params, navigate }: { screen: Screen; params: any; navigate: (screen: Screen, params?: any) => void }) {
  switch (screen) {
    case 'home': return <DiscoveryHome navigate={navigate}/>
    case 'categories': case 'category-services': case 'all-services': case 'providers': case 'featured-services':
      return <DiscoveryCatalog key={`${screen}:${params?.categoryId ?? ''}:${params?.query ?? ''}`} screen={screen} params={params} navigate={navigate} />
    case 'business-detail':
      return <BusinessStorefront key={params?.vendorId} vendorId={params?.vendorId} navigate={navigate} />
    case 'giveaway': return <DesktopGiveaway />
    case 'deals': case 'offers-events': return <DiscoveryDeals navigate={navigate} />
    case 'appointment': case 'payment': return <PublishedBooking screen={screen} params={params} navigate={navigate} />
    case 'service-detail': {
      const service = params?.service || params?.business?.services?.[0]
      const serviceId = Number(params?.serviceVendorMapId || service?.serviceVendorMapId) || 0
      return <DesktopServiceDetails key={serviceId + ':' + (params?.promoCodeId ?? '') + ':' + (params?.branchId ?? '')}
        serviceId={serviceId} initial={service} promoCodeId={params?.promoCodeId} branchId={params?.branchId} />
    }
    case 'booking-checkout': case 'glow-checkout': case 'booking-confirm':
      return <DesktopBookingReview key={params?.vendorId} vendorId={params?.vendorId} previousDate={params?.date}
        previousSlot={params?.slot} previousBranch={params?.branchId} />
    case 'booking-success': {
      const id = String(params?.bookingId ?? params?.id ?? '')
      return /^[1-9]\d*$/.test(id) ? <DesktopBookingDetails key={id} id={id} /> : <DesktopBookingList />
    }
    case 'orders': return <DesktopBookingList />
    case 'order-detail': {
      const id = String(params?.id ?? params?.booking?.id ?? '')
      return <DesktopBookingDetails key={id} id={id} />
    }
    case 'chat': return <DesktopBookingMessages />
    case 'chat-thread': return params?.name === 'Helpy Support' && !params?.id
      ? <DesktopHelp />
      : <DesktopBookingMessages bookingId={String(params?.id ?? '')} />
    case 'location': return <DesktopAccountViews screen="addresses" navigate={navigate} />
    case 'reviews': {
      const id = Number(params?.serviceVendorMapId ?? params?.service?.serviceVendorMapId) || 0
      return <DesktopServiceReviews key={id} serviceId={id} />
    }
    case 'favorites': return <DesktopSavedItems navigate={navigate} />
    case 'contact-us': return <DesktopHelp reference={typeof params?.reference === 'string' ? params.reference : undefined} />
    case 'terms': case 'privacy': return <DesktopHelp policy={screen} />
    case 'profile': case 'notifications': case 'wallet': case 'addresses': return <DesktopAccountViews screen={screen} navigate={navigate} />
    default: return <DesktopAccountViews screen="profile" navigate={navigate} />
  }
}

function WelcomeScreen({ navigate }: { navigate: (screen: Screen, params?: any) => void }) {
  const t = useDesktopText()
  const { categories } = useHelpyData()
  const homeCategory = categories.find(category => /home (care|services)/i.test(category.name) || /خدمات المنزل|الخدمات المنزلية/.test(category.name))
  return <div className="relative min-h-screen overflow-hidden bg-[#edf6ff] text-[#0b1637]">
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_8%,rgba(157,211,255,.60),transparent_29%),radial-gradient(circle_at_13%_76%,rgba(214,235,255,.76),transparent_33%),linear-gradient(145deg,#f7fbff_0%,#eaf5ff_54%,#f7fbff_100%)]" />
    <div className="relative mx-auto flex min-h-screen max-w-[1800px] flex-col px-5 py-5 sm:px-8 lg:px-12 lg:py-10">
      <header className="flex h-[86px] items-center justify-between rounded-[28px] border border-white/95 bg-white/[.86] px-5 shadow-[0_15px_38px_rgba(50,103,173,.13)] backdrop-blur-xl sm:px-7">
        <img src="/assets/helpy-logo-transparent.png" alt="Helpy" className="h-12 w-[86px] object-contain object-left" />
        <div className="flex items-center gap-2 sm:gap-4"><DesktopLanguageToggle /><span className="hidden items-center gap-2 text-sm font-bold text-[#52617d] sm:inline-flex"><MapPin size={18} className="text-[#0967ff]"/>{t("Doha")}</span><button onClick={() => navigate('login')} className="rounded-xl bg-[#0967ff] px-5 py-3 text-sm font-black text-white shadow-[0_12px_24px_rgba(9,103,255,.22)] transition hover:-translate-y-0.5 hover:bg-[#0759df]">{t("Sign in")}</button></div>
      </header>

      <main className="mt-10 grid flex-1 items-center gap-10 py-4 lg:grid-cols-[.9fr_1.1fr] lg:gap-16 xl:mt-12">
        <section className="max-w-2xl lg:ps-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/[.88] px-3.5 py-2 text-xs font-black text-[#3e5f9d] shadow-[0_7px_16px_rgba(50,103,173,.08)]"><Sparkles size={15} className="text-[#0967ff]"/>{t("Qatar’s everyday service platform")}</div>
          <h1 className="mt-8 text-5xl font-black leading-[.95] tracking-[-.065em] text-[#071b52] sm:text-6xl xl:text-7xl">{t('Services at your')} <span className="block bg-gradient-to-r from-[#0967ff] via-[#177bff] to-[#55b8ef] bg-clip-text text-transparent">{t("fingertips.")}</span></h1>
          <p className="mt-7 max-w-xl text-base font-medium leading-8 text-[#64738f] sm:text-lg">{t("Discover verified local professionals, choose a time that suits you, and keep every booking beautifully simple.")}</p>
          <div className="mt-9 flex flex-wrap gap-3"><button onClick={() => navigate('home')} className="inline-flex items-center gap-2 rounded-2xl bg-[#0967ff] px-6 py-4 text-sm font-black text-white shadow-[0_14px_30px_rgba(9,103,255,.28)] transition hover:-translate-y-0.5 hover:bg-[#0759df]">{t('Explore services')} <ArrowRight className="rtl:rotate-180" size={18}/></button><button onClick={() => navigate('login')} className="rounded-2xl border border-white/90 bg-white/[.82] px-6 py-4 text-sm font-black text-[#0b1637] shadow-sm transition hover:border-blue-200 hover:bg-white">{t("Sign in")}</button></div>
          <div className="mt-9 grid max-w-[650px] gap-3 rounded-[24px] border border-white/90 bg-white/[.82] p-4 shadow-[0_13px_28px_rgba(50,103,173,.09)] sm:grid-cols-3 sm:gap-0 sm:divide-x rtl:divide-x-reverse sm:divide-blue-100"><div className="flex items-center gap-2.5 sm:pe-4"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><ShieldCheck size={19}/></span><span><strong className="block text-sm font-black">{t("Verified pros")}</strong><small className="text-xs font-semibold text-[#71809a]">{t("Trusted & reviewed")}</small></span></div><div className="flex items-center gap-2.5 sm:px-4"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-50 text-[#0967ff]"><CalendarDays size={19}/></span><span><strong className="block text-sm font-black">{t("Easy booking")}</strong><small className="text-xs font-semibold text-[#71809a]">{t("In minutes")}</small></span></div><div className="flex items-center gap-2.5 sm:ps-4"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-600"><Sparkles size={19}/></span><span><strong className="block text-sm font-black">{t("Local to Doha")}</strong><small className="text-xs font-semibold text-[#71809a]">{t("Services near you")}</small></span></div></div>
        </section>

        <section className="relative mx-auto w-full max-w-[800px] overflow-hidden rounded-[38px] border border-white/95 bg-white/[.55] p-3 shadow-[0_30px_72px_rgba(34,94,171,.22)] backdrop-blur-md">
          <div className="relative min-h-[440px] overflow-hidden rounded-[30px] sm:min-h-[510px]">
            <img src="/assets/doha-katara-crescent-hero.png" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-[1.03] object-cover saturate-[1.16]"/>
            <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(12,46,112,.46),rgba(20,80,163,.04)_52%,rgba(7,24,68,.50)),linear-gradient(0deg,rgba(8,34,87,.64),transparent_62%)]"/>
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full border-[24px] border-white/15"/><div className="absolute -left-10 bottom-24 h-36 w-36 rounded-full bg-[#3c9aff]/20 blur-2xl"/>
            <button onClick={() => navigate('all-services')} className="absolute left-5 right-5 top-5 flex items-center gap-3 rounded-2xl border border-white/85 bg-white/[.88] px-4 py-3 shadow-[0_10px_22px_rgba(9,41,98,.16)] backdrop-blur-xl"><Search size={21} className="text-[#0b3f9f]"/><span className="flex-1 text-sm font-semibold text-[#667897]">{t("Search for a service")}</span><span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-[#0967ff] shadow-sm"><LayoutGrid size={17}/></span></button>
            <div className="absolute start-6 top-[31%] hidden rounded-full border border-white/35 bg-[#0b3c91]/45 px-3 py-1.5 text-[11px] font-black uppercase tracking-[.14em] text-white/90 backdrop-blur-md sm:block">{t("Doha, Qatar")}</div>
            <button onClick={() => navigate('orders')} className="absolute start-5 end-5 top-[42%] overflow-hidden rounded-[24px] border border-white/85 bg-white/[.91] p-1 text-start shadow-[0_18px_36px_rgba(7,29,77,.24)] transition duration-300 hover:-translate-y-1 sm:start-auto sm:end-6 sm:w-[410px]"><div className="flex items-stretch gap-3 rounded-[20px] bg-[linear-gradient(135deg,rgba(255,255,255,.96)_0%,rgba(244,249,255,.90)_100%)] p-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#0967ff] to-[#56a9ff] text-white shadow-lg shadow-blue-200"><CalendarDays size={22}/></span><span className="min-w-0 flex-1"><span className="mt-1.5 block text-base font-black text-[#0b1637]">{t("Manage your bookings")}</span><span className="mt-1 block text-sm font-semibold text-[#64738f]">{t("Services, appointments and updates")}</span></span><ArrowRight size={19} className="mt-4 shrink-0 text-[#0967ff] rtl:rotate-180"/></div></button>
            <div className="absolute inset-x-5 bottom-5 grid gap-2 sm:grid-cols-3"><button onClick={() => homeCategory ? navigate('category-services', { categoryId: homeCategory.id }) : navigate('categories')} className="group flex items-center gap-3 rounded-2xl border border-white/85 bg-white/[.90] p-3.5 text-start shadow-[0_9px_19px_rgba(8,40,91,.15)] transition duration-300 hover:-translate-y-1 hover:bg-white"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#0967ff] transition group-hover:scale-105"><Home size={20}/></span><span><span className="block text-sm font-black text-[#0b1637]">{t("Home services")}</span><span className="mt-0.5 block text-[11px] font-bold text-[#71809a]">{t("Everyday help")}</span></span></button><button onClick={() => navigate('all-services')} className="group flex items-center gap-3 rounded-2xl border border-white/85 bg-white/[.90] p-3.5 text-start shadow-[0_9px_19px_rgba(8,40,91,.15)] transition duration-300 hover:-translate-y-1 hover:bg-white"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-600 transition group-hover:scale-105"><Sparkles size={20}/></span><span><span className="block text-sm font-black text-[#0b1637]">{t("Popular now")}</span><span className="mt-0.5 block text-[11px] font-bold text-[#71809a]">{t("Loved in Doha")}</span></span></button><button onClick={() => navigate('categories')} className="group flex items-center gap-3 rounded-2xl border border-white/85 bg-white/[.90] p-3.5 text-start shadow-[0_9px_19px_rgba(8,40,91,.15)] transition duration-300 hover:-translate-y-1 hover:bg-white"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600 transition group-hover:scale-105"><ShieldCheck size={20}/></span><span><span className="block text-sm font-black text-[#0b1637]">{t("Verified pros")}</span><span className="mt-0.5 block text-[11px] font-bold text-[#71809a]">{t("Book confidently")}</span></span></button></div>
          </div>
        </section>
      </main>

    </div>
  </div>
}
