import { lazy, useState } from 'react'
import { ArrowLeft, Bell, CalendarDays, Heart, MapPin, Wallet } from 'lucide-react'
import { helpyNotificationId, isUnreadHelpyNotification } from '../api/helpy'
import { useHelpyData } from '../context/HelpyDataContext'
import { useNav } from '../context/NavContext'
import { StatusBar } from '../components/shared'
import { DesktopSavedProvider, SaveButton, useDesktopSaved } from '../desktop/DesktopSaved'
import { customerDirection, useCustomerLanguage } from '../lib/customerLanguage'
import { customerText } from '../lib/customerLanguageText'
import { mobileServiceParams } from '../mobileCatalog'

const DesktopHelp = lazy(() => import('../desktop/DesktopHelp'))

/* ── shared sub-page shell ── */
function Shell({ title, sub, children, rightEl }: { title:string;sub?:string;children:React.ReactNode;rightEl?:React.ReactNode }) {
  const { goBack, canGoBack, navigate } = useNav()
  return (
    <div className="flex flex-col flex-1 bg-[#F4F6FF] overflow-hidden">
      <StatusBar/>
      <div className="flex items-center justify-between px-4 pt-1 pb-3 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={canGoBack ? goBack : () => navigate('home')} aria-label="Back"
            className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center"><ArrowLeft size={20} className="text-gray-600" aria-hidden="true"/></button>
          <div><p className="text-[18px] font-bold text-gray-900">{title}</p>{sub&&<p className="text-[11px] text-gray-400">{sub}</p>}</div>
        </div>
        {rightEl}
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-28 space-y-4">{children}</div>
    </div>
  )
}

const currency = new Intl.NumberFormat('en-QA', { style: 'currency', currency: 'QAR' })

function textField(row: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = row[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return ''
}

function PreviewState({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return <div className="rounded-2xl bg-white p-6 text-center shadow-sm" role="status">
    <p className="text-sm font-semibold text-slate-600">{text}</p>
    {action && onAction && <button type="button" onClick={onAction}
      className="mt-4 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-bold text-white">{action}</button>}
  </div>
}

function NotificationsPage() {
  const { navigate, isLoggedIn } = useNav()
  const { notifications, notificationsLoading, notificationsError, markNotificationsRead, refreshNotifications } = useHelpyData()
  const [marking, setMarking] = useState(false)
  const [couldNotMark, setCouldNotMark] = useState(false)
  const unread = notifications.filter(isUnreadHelpyNotification).length

  async function markRead(id?: string) {
    if (marking) return
    setMarking(true)
    setCouldNotMark(false)
    try {
      await markNotificationsRead(id)
    } catch {
      setCouldNotMark(true)
    } finally {
      setMarking(false)
    }
  }

  return <Shell title="Notifications" sub={isLoggedIn && unread ? `${unread} unread` : undefined}
    rightEl={isLoggedIn && unread > 0 && <button type="button" disabled={marking} onClick={() => void markRead()}
      className="text-brand-500 text-xs font-bold disabled:opacity-50">Mark all read</button>}>
    {!isLoggedIn ? <PreviewState text="Sign in to view your notifications." action="Sign in"
      onAction={() => navigate('login', { returnTo: { screen: 'notifications' } })} /> : <>
      {notificationsError && <PreviewState text="Notifications couldn’t load." action="Try again" onAction={() => void refreshNotifications()} />}
      {couldNotMark && <p role="alert" className="text-sm font-semibold text-rose-700">The read status couldn’t be updated.</p>}
      {notifications.length ? <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl bg-white shadow-sm">
        {notifications.map((row, index) => {
          const id = helpyNotificationId(row)
          const title = textField(row, 'title', 'notification_title', 'subject') || 'Helpy update'
          const body = textField(row, 'message', 'body', 'description', 'notification_message')
          const time = textField(row, 'created_at_formatted', 'time_ago', 'created_at', 'date')
          const unread = isUnreadHelpyNotification(row)
          return <li key={id || index} className={unread ? 'bg-blue-50/30' : ''}>
            <article className="flex items-start gap-3 p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand-500"><Bell size={17} aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-gray-900"><bdi>{title}</bdi></p>
                {body && <p className="mt-0.5 text-xs leading-relaxed text-slate-600"><bdi>{body}</bdi></p>}
                {time && <p className="mt-2 text-[11px] text-slate-500"><bdi>{time}</bdi></p>}
                {unread && id && <button type="button" disabled={marking} onClick={() => void markRead(id)}
                  className="mt-2 text-xs font-bold text-brand-500 disabled:opacity-50">Mark as read</button>}
              </div>
            </article>
          </li>
        })}
      </ul> : !notificationsError && <PreviewState text={notificationsLoading ? 'Loading notifications…' : 'No notifications yet.'} />}
    </>}
  </Shell>
}

function OrderDetailPage() {
  const { params, navigate, isLoggedIn } = useNav()
  const { bookings, accountLoading, bookingError, refreshAccount } = useHelpyData()
  const id = String(params?.id ?? params?.booking?.id ?? '')
  const booking = isLoggedIn && id ? bookings.find(item => item.id === id) : undefined
  const date = booking && [booking.date, booking.time !== booking.date && booking.time].filter(Boolean).join(' · ')
  const hasTotal = booking && (booking.price > 0 || /^0+(?:\.0+)?$/.test(textField(booking.raw, 'final_price', 'total_amount', 'payable_amount', 'total_price')))

  return <Shell title="Order Details">
    {!id ? <PreviewState text="Choose a booking to see its details." action="My bookings" onAction={() => navigate('orders')} />
      : !isLoggedIn ? <PreviewState text="Sign in to see this booking." action="Sign in"
        onAction={() => navigate('login', { returnTo: { screen: 'order-detail', params: { id } } })} />
      : !booking ? <PreviewState text={accountLoading ? 'Loading booking…' : bookingError ? 'The booking couldn’t load.' : 'This booking is unavailable.'}
        action={accountLoading ? undefined : bookingError ? 'Try again' : 'My bookings'}
        onAction={() => bookingError ? void refreshAccount() : navigate('orders')} /> : <>
        <article className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-brand-500"><bdi>{booking.reference}</bdi></p>
              <h2 className="mt-1 text-base font-bold text-gray-900"><bdi>{booking.service}</bdi></h2>
              <p className="text-sm text-gray-600"><bdi>{booking.provider}</bdi></p>
            </div>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-center text-[11px] font-bold text-brand-500"><bdi>{booking.status}</bdi></span>
          </div>
          {date && <p className="flex items-center gap-2 text-sm text-slate-600"><CalendarDays size={16} aria-hidden="true" /><bdi>{date}</bdi></p>}
          {(booking.address || booking.branchName) && <p className="flex items-center gap-2 text-sm text-slate-600">
            <MapPin size={16} aria-hidden="true" /><bdi>{[booking.branchName, booking.address].filter(Boolean).join(' · ')}</bdi>
          </p>}
          {hasTotal && <p className="flex flex-wrap items-baseline justify-between gap-2 border-t border-gray-100 pt-3 text-sm font-bold text-slate-700">
            <span>{booking.state === 'requested' || booking.state === 'awaiting-payment' ? 'Quoted total' : 'Booking total'}</span>
            <bdi>{currency.format(booking.price)}</bdi>
          </p>}
        </article>
      </>}
  </Shell>
}

function WalletPage() {
  const { navigate, isLoggedIn } = useNav()
  const { profile, walletHistory, walletHistoryError, accountLoading, refreshAccount } = useHelpyData()
  const transactions = walletHistory.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const row = value as Record<string, unknown>
    const id = textField(row, 'id', 'wallet_history_id', 'transaction_id')
    const type = textField(row, 'type').toLowerCase()
    const amountText = textField(row, 'amount', 'wallet_amount', 'transaction_amount')
    const amount = amountText ? Number(amountText) : NaN
    if (!id || !Number.isFinite(amount) || (type !== 'credit' && type !== 'debit')) return []
    const title = textField(row, 'description', 'title', 'remarks') || (type === 'credit' ? 'Wallet credit' : 'Wallet debit')
    const date = textField(row, 'formatted_created_at', 'created_at_formatted', 'created_at', 'date')
    return [{ id, type, amount: Math.abs(amount), title, date }]
  })
  const balance = profile?.wallet

  return <Shell title="My Wallet" sub="Balance and payment history"
    rightEl={isLoggedIn && <button type="button" disabled={accountLoading} onClick={() => void refreshAccount()}
      className="text-brand-500 text-xs font-bold disabled:opacity-50">Refresh</button>}>
    {!isLoggedIn ? <PreviewState text="Sign in to view your wallet." action="Sign in"
      onAction={() => navigate('login', { returnTo: { screen: 'wallet' } })} /> : <>
      <section className="rounded-3xl bg-gradient-to-br from-blue-700 via-brand-500 to-sky-500 p-6 text-white">
        <h2 className="text-sm font-bold text-blue-50">Available balance</h2>
        <p className="mt-1 text-3xl font-black">{balance != null ? currency.format(balance) : accountLoading ? '—' : 'Unavailable'}</p>
      </section>
      <section aria-label="Wallet activity">
        <h2 className="mb-3 text-sm font-bold text-gray-900">Wallet activity</h2>
        {walletHistoryError && <PreviewState text="Wallet activity couldn’t load." action="Try again" onAction={() => void refreshAccount()} />}
        {transactions.length ? <ul className="mt-3 divide-y divide-gray-100 overflow-hidden rounded-2xl bg-white shadow-sm">
          {transactions.map(({ id, type, amount, title, date }) => <li key={id} className="flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand-500"><Wallet size={17} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-gray-900"><bdi>{title}</bdi></p>
              {date && <p className="text-[11px] text-slate-500"><bdi>{date}</bdi></p>}
            </div>
            <bdi className="text-end text-sm font-bold text-gray-900">{type === 'credit' ? '+' : '−'} {currency.format(amount)}</bdi>
          </li>)}
        </ul> : !walletHistoryError && <PreviewState text={accountLoading ? 'Loading wallet activity…' : 'No wallet activity yet.'} />}
      </section>
    </>}
  </Shell>
}

function FavoritesPage() {
  const { navigate } = useNav()
  const { account, saved } = useDesktopSaved()
  const services = new Map(account.services.map(service => [service.serviceVendorMapId, service]))
  return <Shell title="My Favorites">
    {!account.signedIn ? <PreviewState text="Sign in to see your favorites." action="Sign in" onAction={() => navigate('login')} /> : <>
      {account.failed && <PreviewState text="Favorites couldn’t load." action="Try again" onAction={account.refresh} />}
      {saved.services.length ? <ul className="space-y-3">{saved.services.map(id => {
        const service = services.get(id)
        return <li key={id} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-blue-50 text-brand-500">
            {service?.image ? <img src={service.image} alt="" className="h-full w-full object-contain" /> : <Heart size={17} aria-hidden="true" />}
          </span>
          {service ? <a href={'/?app-preview=1&serviceVendorMapId=' + id + '#service-detail'} className="min-w-0 flex-1"
            onClick={event => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              navigate('service-detail', mobileServiceParams(service))
            }}>
            <span className="block text-sm font-bold text-gray-900"><bdi>{service.name}</bdi></span>
            <span className="block text-xs text-slate-600"><bdi>{service.provider}</bdi></span>
          </a> : <span className="flex-1 text-sm font-bold text-slate-600">Unavailable service</span>}
          <SaveButton kind="services" id={id} name={service?.name || 'Unavailable service'} vendorId={service?.vendorId} />
        </li>
      })}</ul> : !account.failed && <PreviewState text={account.loading ? 'Loading favorites…' : 'No favorites yet.'}
        action={account.loading ? undefined : 'Browse services'} onAction={() => navigate('all-services')} />}
    </>}
  </Shell>
}

function AddressesPage() {
  const { navigate, isLoggedIn } = useNav()
  const { addresses, addressError, accountLoading, refreshAccount } = useHelpyData()
  return <Shell title="Saved addresses">
    {!isLoggedIn ? <PreviewState text="Sign in to view your saved addresses." action="Sign in"
      onAction={() => navigate('login', { returnTo: { screen: 'addresses' } })} /> : <>
      {addressError && <PreviewState text={addressError} action="Try again" onAction={() => void refreshAccount()} />}
      {addresses.length ? <ul className="divide-y divide-gray-100 rounded-2xl bg-white shadow-sm">
        {addresses.map(address => <li key={address.id} className="flex items-start gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand-500"><MapPin size={17} aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900"><bdi>{address.title}</bdi></p>
            <p className="text-xs text-slate-600"><bdi>{address.address}</bdi></p>
          </div>
        </li>)}
      </ul> : !addressError && <PreviewState text={accountLoading ? 'Loading saved addresses…' : 'No saved addresses yet.'} />}
    </>}
  </Shell>
}

function PhoneHelp({ policy }: { policy?: 'terms' | 'privacy' }) {
  const { params, goBack, canGoBack, navigate } = useNav()
  const locale = useCustomerLanguage()
  const reference = typeof params?.reference === 'string' ? params.reference : undefined
  const topic = params?.topic === 'provider' ? 'provider' : undefined
  return <main lang={locale} dir={customerDirection(locale)} className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#f4f7ff] px-4 pb-28 pt-3">
    <button type="button" onClick={canGoBack ? goBack : () => navigate('home')} aria-label={customerText(locale, 'Back')}
      className="grid h-11 w-11 place-items-center rounded-xl bg-white text-gray-600 shadow-sm">
      <ArrowLeft size={20} className="rtl:rotate-180" aria-hidden="true" />
    </button>
    <DesktopHelp key={policy ?? topic ?? reference} policy={policy} reference={reference} topic={topic} />
  </main>
}

/* ── Router: render the right page based on screen name ── */
export default function HelperPages({ screen }: { screen: string }) {
  switch (screen) {
    case 'notifications':  return <NotificationsPage/>
    case 'order-detail':   return <OrderDetailPage/>
    case 'wallet':         return <WalletPage/>
    case 'favorites':      return <DesktopSavedProvider><FavoritesPage/></DesktopSavedProvider>
    case 'addresses':      return <AddressesPage/>
    case 'contact-us':     return <PhoneHelp/>
    case 'terms':          return <PhoneHelp policy="terms"/>
    case 'privacy':        return <PhoneHelp policy="privacy"/>
    default:               return <Shell title="Helpy"><PreviewState text="This page is unavailable in the website preview." /></Shell>
  }
}
