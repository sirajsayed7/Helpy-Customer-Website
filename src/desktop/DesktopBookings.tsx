import { ArrowRight, CalendarDays, Check, Clock3, FileText, Laptop, MapPin, MessageCircle, RefreshCw, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { HelpyApiError, helpyApi, type HelpyBookingTracking } from '../api/helpy'
import { canOpenBookingChat } from '../api/bookingChat'
import { mapBooking, useHelpyData, type BookingState, type LiveBooking } from '../context/HelpyDataContext'
import { useNav } from '../context/NavContext'
import { useDesktopCart } from './DesktopCart'
import { bookingTimeText, useBookingText } from './DesktopBookingText'
import DesktopBookingManagement from './DesktopBookingManagement'
import DesktopSandboxPayment from './DesktopSandboxPayment'

const panel = 'rounded-2xl border border-[#dce8f7] bg-white p-5 shadow-sm md:p-6'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0967ff] px-4 py-2 text-sm font-bold text-white hover:bg-[#0755d4] disabled:opacity-60'
const alternate = 'inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#dce8f7] bg-white px-4 py-2 text-sm font-bold text-[#0967ff] hover:bg-[#eef5ff]'
const inactive = new Set<BookingState>(['completed', 'cancelled', 'declined', 'expired', 'payment-failed'])
const outcomeDescriptions: Partial<Record<BookingState, string>> = {
  requested: 'Waiting for {provider} to confirm.',
  declined: '{provider} declined this request.',
  expired: '{provider} didn’t respond in time.',
  'payment-failed': 'The payment for this booking didn’t go through.',
}

function qatarTimestamp(value: string) {
  const normalized = value.trim().replace(' ', 'T')
  const hasTimeZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)
  return Date.parse(hasTimeZone ? normalized : normalized + '+03:00')
}

function displayDate(date: string, format: Intl.DateTimeFormat) {
  const value = date.slice(0, 10)
  const time = qatarTimestamp(value + 'T12:00:00')
  return Number.isFinite(time) ? format.format(time) : date
}

function isPast(booking: LiveBooking) {
  if (inactive.has(booking.state)) return true
  if (['confirmed', 'requested', 'in-progress', 'awaiting-payment'].includes(booking.state)) return false
  const startsAt = qatarTimestamp(booking.appointmentStart)
  return Number.isFinite(startsAt) && startsAt < Date.now()
}

function Status({ booking }: { booking: LiveBooking }) {
  const { t } = useBookingText()
  const color = booking.state === 'completed' ? 'bg-emerald-50 text-emerald-800'
    : booking.state === 'requested' || booking.state === 'awaiting-payment' ? 'bg-amber-50 text-amber-800'
    : inactive.has(booking.state) ? 'bg-slate-100 text-slate-700' : 'bg-[#e9f3ff] text-[#0758dc]'
  return <span className={'w-fit rounded-full px-3 py-1 text-xs font-bold ' + color}>{t(booking.status)}</span>
}

function safeHttps(value: string | null | undefined) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined
  } catch { return undefined }
}

export function DesktopBookingList() {
  const { language, t, format } = useBookingText()
  const { isLoggedIn, navigate } = useNav()
  const { bookings, bookingError, accountLoading, refreshAccount } = useHelpyData()
  const [past, setPast] = useState(false)
  const time = (booking: LiveBooking) => qatarTimestamp(booking.appointmentStart) || qatarTimestamp(booking.date + 'T12:00:00') || 0
  const visible = bookings.filter(booking => isPast(booking) === past)
    .sort((a, b) => past ? time(b) - time(a) : time(a) - time(b))

  return <div className="space-y-5">
    <h1 className="text-4xl font-extrabold tracking-[-.05em]">{t("My bookings")}</h1>
    {!isLoggedIn ? <section className={panel}>
      <p className="font-semibold">{t("Sign in to view your bookings and track your appointments.")}</p>
      <button className={primary + ' mt-4'} onClick={() => navigate('login', { returnTo: { screen: 'orders' } })}>{t("Sign in")}</button>
    </section> : <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-xl border border-[#dce8f7] bg-white p-1" aria-label={t('Booking history')}>
          {[false, true].map(value => <button key={String(value)} aria-pressed={past === value} onClick={() => setPast(value)}
            className={'rounded-lg px-5 py-2 text-sm font-bold ' + (past === value ? 'bg-[#0967ff] text-white' : 'text-[#526482] hover:bg-[#eef5ff]')}>
            {t(value ? 'Past' : 'Upcoming')}
          </button>)}
        </div>
        <button className={alternate} disabled={accountLoading} onClick={() => void refreshAccount()}><RefreshCw size={15} /> {t("Refresh")}</button>
      </div>
      {bookingError && <p className={panel + ' text-sm text-red-700'} role="alert">{t(bookingError)} <button className="font-bold underline" onClick={() => void refreshAccount()}>{t("Try again")}</button></p>}
      {visible.length ? <div className="grid gap-4 lg:grid-cols-2">
        {visible.map(booking => <a className={panel + ' group flex items-start gap-4 hover:border-[#96bcf9]'} key={booking.id}
          href={'/?bookingId=' + encodeURIComponent(booking.id) + '#order-detail'} onClick={event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            navigate('order-detail', { id: booking.id })
          }}>
          <span className="grid h-14 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#edf5ff] text-[#0967ff]">
            {booking.image ? <img className="h-full w-full object-contain" src={booking.image} alt="" /> : <CalendarDays size={21} />}
          </span>
          <span className="grid min-w-0 flex-1 gap-1">
            <span className="text-xs font-bold text-[#526482]"><bdi>{booking.reference}</bdi></span>
            <strong className="text-base leading-snug group-hover:text-[#0967ff]">{t(booking.service)}</strong>
            <span className="text-sm text-[#526482]">{t(booking.provider)}</span>
            <span className="mt-1 text-sm font-semibold">{[displayDate(booking.date, format.day), bookingTimeText(booking.time, language)].filter(Boolean).join(' · ')}</span>
            <span className="mt-1"><Status booking={booking} /></span>
          </span>
          <ArrowRight className="shrink-0 text-[#0967ff] rtl:rotate-180" size={16} />
        </a>)}
      </div> : !bookingError && <section className={panel} role="status">
        <h2 className="text-xl font-bold">{t(accountLoading ? 'Loading bookings…' : past ? 'No past bookings' : 'No upcoming bookings')}</h2>
        {!accountLoading && !past && <button className={primary + ' mt-4'} onClick={() => navigate('providers')}>{t("Browse services")} <ArrowRight size={16} className="rtl:rotate-180" /></button>}
      </section>}
    </>}
  </div>
}

function TrackingPanel({ tracking, stale }: { tracking: HelpyBookingTracking; stale: boolean }) {
  const { t, format } = useBookingText()
  const [deliveryError, setDeliveryError] = useState('')
  const [openingDelivery, setOpeningDelivery] = useState(false)
  const [deliveryUrl, setDeliveryUrl] = useState<{ deliveryId: string; url: string }>()
  const physical = tracking.booking_type_id !== 2
  const branch = tracking.booking_type_id === 1
  const delivery = tracking.delivery
  const destination = tracking.destination
  const coordinate = destination && Number.isFinite(destination.latitude) && Number.isFinite(destination.longitude)
    ? destination.latitude + ',' + destination.longitude : destination?.address
  const directions = coordinate ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(coordinate) : undefined
  const meeting = tracking.active && !stale ? safeHttps(tracking.meeting_url) : undefined
  const steps = [{ label: 'Appointment scheduled', time: tracking.scheduled_at, done: true }]
  if (physical) steps.push(
    { label: branch ? 'On my way' : 'Provider on the way', time: tracking.departed_at, done: Boolean(tracking.departed_at) },
    { label: branch ? 'Checked in' : 'Provider arrived', time: tracking.arrived_at, done: Boolean(tracking.arrived_at) },
  )
  steps.push({ label: !physical && tracking.meeting_scheduled ? 'Session started' : 'In progress', time: tracking.started_at,
    done: Boolean(tracking.started_at) || [1, 2].includes(tracking.booking_status) })
  if (delivery) {
    steps.push({ label: 'Ready for review', time: delivery.sent_at, done: true })
    if (delivery.review_status !== 'pending') steps.push({
      label: delivery.review_status === 'accepted' ? 'Delivery accepted' : 'Changes requested', time: delivery.reviewed_at, done: true,
    })
  }
  steps.push({ label: 'Completed', time: tracking.completed_at, done: tracking.booking_status === 2 })

  async function prepareDelivery() {
    if (!delivery) return
    setOpeningDelivery(true)
    setDeliveryError('')
    try {
      const result = await helpyApi.getBookingDelivery(String(tracking.booking_id))
      const url = safeHttps(result?.url)
      if (!url) throw new Error('Invalid delivery link')
      setDeliveryUrl({ deliveryId: delivery.id, url })
    } catch { setDeliveryError('The delivery couldn’t be opened. Try again.') }
    finally { setOpeningDelivery(false) }
  }

  return <section className={panel}>
    <h2 className="text-xl font-extrabold">{t("Booking progress")}</h2>
    {stale && <p className="mt-2 text-sm text-[#526482]" role="status">{t("Showing the last tracking update.")}</p>}
    <ol className="mt-5 grid gap-4" aria-label={t('Progress timeline')}>
      {steps.map(step => {
        const time = step.time ? qatarTimestamp(step.time) : NaN
        return <li key={step.label} className="flex items-center gap-3">
          <span className={'grid h-7 w-7 shrink-0 place-items-center rounded-full ' + (step.done ? 'bg-[#0967ff] text-white' : 'border border-[#d6e5f8] bg-[#f3f7fd] text-[#6b7d97]')}>
            {step.done ? <Check size={15} /> : <Clock3 size={13} />}
          </span>
          <span className="flex-1 text-sm font-bold">{t(step.label)}</span>
          {Number.isFinite(time) && <span className="text-xs text-[#526482]">{format.time.format(time)}</span>}
        </li>
      })}
    </ol>
    {tracking.active && physical && tracking.departed_at && !tracking.arrived_at && !stale && tracking.eta_minutes !== null &&
      <p className="mt-5 flex items-center gap-2 rounded-xl bg-[#edf5ff] px-3 py-2.5 text-sm font-bold text-[#0758dc]">
        <Truck size={17} /> {t('About {count} min away', { count: tracking.eta_minutes })}
      </p>}
    {destination && (destination.name || destination.address) && <div className="mt-5 rounded-xl bg-[#f1f6ff] p-4 text-sm">
      {destination.name && <strong className="block">{destination.name}</strong>}
      {destination.address && <p className="mt-1 text-[#526482]">{destination.address}</p>}
      {directions && <a className="mt-2 inline-block font-bold text-[#0967ff]" target="_blank" rel="noopener noreferrer" href={directions}>{t("Get directions")}</a>}
    </div>}
    {meeting && <a className={primary + ' mt-5'} href={meeting} rel="noopener noreferrer" target="_blank"><Laptop size={16} /> {t("Join session")}</a>}
    {delivery && <div className="mt-5 border-t border-[#dce8f7] pt-4">
      <p className="break-words font-bold">{delivery.name}</p>
      {deliveryUrl?.deliveryId === delivery.id
        ? <a className={alternate + ' mt-2'} href={deliveryUrl.url} target="_blank" rel="noopener noreferrer"><FileText size={16} /> {t("Open delivery")}</a>
        : <button className={alternate + ' mt-2'} disabled={openingDelivery} onClick={() => void prepareDelivery()}>
            <FileText size={16} /> {t(openingDelivery ? 'Preparing link…' : 'View delivery')}
          </button>}
      {deliveryError && <p className="mt-2 text-sm text-red-700" role="alert">{t(deliveryError)}</p>}
    </div>}
  </section>
}

type Snapshot = { booking?: LiveBooking; tracking?: HelpyBookingTracking; trackingStale?: boolean; failed?: boolean }

export function DesktopBookingDetails({ id }: { id: string }) {
  const { language, t, format } = useBookingText()
  const { bookings, refreshAccount } = useHelpyData()
  const { isLoggedIn, navigate } = useNav()
  const { restore, carts } = useDesktopCart()
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [revision, setRevision] = useState(0)
  const valid = /^[1-9]\d*$/.test(id)
  useEffect(() => {
    if (!isLoggedIn || !valid) return
    const session = new AbortController()
    let inFlight = false
    let poll = true
    let trackingSupported = true
    const refresh = async () => {
      if (inFlight || document.hidden || session.signal.aborted) return
      inFlight = true
      const request = new AbortController()
      const cancel = () => request.abort()
      session.signal.addEventListener('abort', cancel, { once: true })
      const timeout = window.setTimeout(cancel, 12000)
      try {
        const [details, tracking] = await Promise.allSettled([
          helpyApi.getBookingDetails(id, request.signal),
          trackingSupported ? helpyApi.getBookingTracking(id, request.signal) : Promise.resolve(undefined),
        ])
        if (session.signal.aborted) return
        if (tracking.status === 'rejected' && tracking.reason instanceof HelpyApiError && [403, 404, 405].includes(tracking.reason.status)) trackingSupported = false
        const row = details.status === 'fulfilled' ? details.value[0] : undefined
        const booking = row ? mapBooking(row) : undefined
        if (booking?.id === id && inactive.has(booking.state)) poll = false
        setSnapshot(previous => ({
          booking: booking?.id === id ? booking : details.status === 'rejected' ? previous?.booking : undefined,
          failed: details.status === 'rejected',
          tracking: tracking.status === 'fulfilled' ? tracking.value : trackingSupported ? previous?.tracking : undefined,
          trackingStale: tracking.status === 'rejected',
        }))
      } finally {
        window.clearTimeout(timeout)
        session.signal.removeEventListener('abort', cancel)
        inFlight = false
      }
    }
    const onVisible = () => { if (!document.hidden) void refresh() }
    document.addEventListener('visibilitychange', onVisible)
    void refresh()
    const timer = window.setInterval(() => { if (poll) void refresh() }, 8000)
    return () => {
      session.abort()
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(timer)
    }
  }, [id, isLoggedIn, language, revision, valid])

  if (!isLoggedIn) return <section className={panel}>
    <h1 className="text-2xl font-extrabold">{t("Sign in to see this booking")}</h1>
    <button className={primary + ' mt-4'} onClick={() => navigate('login', { returnTo: { screen: 'order-detail', params: { id } } })}>{t("Sign in")}</button>
  </section>
  const booking = snapshot?.booking || bookings.find(item => item.id === id)
  if (!booking) return <section className={panel} role="status">
    <h1 className="text-2xl font-extrabold">{t(!valid ? 'This booking link is incomplete' : !snapshot ? 'Loading booking…' : snapshot.failed ? 'Booking couldn’t load' : 'Booking not found')}</h1>
    {snapshot?.failed && <button className={primary + ' mt-4'} onClick={() => setRevision(revision + 1)}>{t("Try again")}</button>}
    <button className={alternate + ' mt-4 ms-2'} onClick={() => navigate('orders')}>{t("My bookings")}</button>
  </section>

  const tracking = snapshot?.tracking
  const wasRequested = ['requested', 'declined', 'expired'].includes(booking.state)
  const outcome = outcomeDescriptions[booking.state]
  const hasExisting = carts.some(cart => cart.vendorId === booking.providerId)
  const canBookAgain = inactive.has(booking.state) && booking.providerId > 0 && (hasExisting ||
    (booking.services.length > 0 && booking.services.every(item => Number.isSafeInteger(item.serviceId) && item.serviceId > 0 && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 10)))
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="mb-1 text-sm font-bold text-[#526482]"><bdi>{booking.reference}</bdi></p>
        <h1 className="text-4xl font-extrabold tracking-[-.05em]">{t(booking.service)}</h1>
        <p className="mt-2 text-[#526482]">{t(booking.provider)}</p>
      </div>
      <Status booking={booking} />
    </div>
    {outcome && <p className="rounded-xl border border-[#dce8f7] bg-white px-4 py-3 text-sm font-semibold text-[#526482]" role="status">
      {t(outcome, { provider: booking.provider })}
    </p>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,.72fr)]">
      <section className={panel}>
        <h2 className="text-xl font-extrabold">{t("Appointment details")}</h2>
        {snapshot?.failed && <p className="mt-3 text-sm text-[#526482]" role="status">{t("Showing the last booking details.")} <button className="font-bold underline" onClick={() => setRevision(revision + 1)}>{t("Refresh")}</button></p>}
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-[#f1f6ff] p-4">
            <dt className="flex items-center gap-2 text-[#526482]"><CalendarDays size={16} /> {t(wasRequested ? 'Requested time'
              : booking.state === 'cancelled' ? 'Original appointment' : 'Date and time')}</dt>
            <dd className="mt-2 font-bold">{[displayDate(booking.date, format.day), bookingTimeText(booking.time, language)].filter(Boolean).join(' · ') || t('To be confirmed')}</dd>
          </div>
          <div className="rounded-xl bg-[#f1f6ff] p-4">
            <dt className="flex items-center gap-2 text-[#526482]"><MapPin size={16} /> {t("Location")}</dt>
            <dd className="mt-2 font-bold">{[booking.branchName, booking.address].filter(Boolean).join(' · ') || t(tracking?.booking_type_id === 2 ? 'Online' : 'To be confirmed')}</dd>
          </div>
        </dl>
        {!!booking.services.length && <ul className="mt-4 divide-y divide-[#dce8f7]">
          {booking.services.map((item, index) => <li key={item.serviceId + ':' + index} className="flex justify-between gap-3 py-3 text-sm font-semibold">
            <span className="min-w-0 [overflow-wrap:anywhere]">{t(item.name)}</span>
            <span className="flex shrink-0 flex-wrap justify-end gap-x-4 gap-y-1 text-end">
              <span className="whitespace-nowrap text-[#526482]">× {format.number.format(item.quantity)}</span>
              {item.totalMinor !== undefined && <bdi>{format.currency.format(item.totalMinor / 100)}</bdi>}
            </span>
          </li>)}
        </ul>}
        {booking.totalMinor !== undefined && <p className="mt-3 flex justify-between gap-3 border-t border-[#dce8f7] pt-4 font-extrabold">
          {t(wasRequested ? 'Quoted total' : 'Total')} <bdi>{format.currency.format(booking.totalMinor / 100)}</bdi>
        </p>}
        <div className="mt-5 flex flex-wrap gap-3">
          {canBookAgain && <button className={primary} onClick={() => {
            restore(booking.providerId, booking.services)
            navigate('booking-checkout', { vendorId: booking.providerId })
          }}>{t(hasExisting ? 'View booking cart' : 'Book again')} <ArrowRight size={16} className="rtl:rotate-180" /></button>}
          {canOpenBookingChat(booking) && <button className={alternate} onClick={() => navigate('chat-thread', { id: booking.id })}>
            <MessageCircle size={16} /> {t("Message provider")}
          </button>}
          <button className={alternate} onClick={() => navigate('contact-us', { reference: booking.reference })}>{t("Report a problem")}</button>
        </div>
        {snapshot?.booking && <DesktopBookingManagement booking={booking} fresh={!snapshot.failed}
          refreshBooking={() => setRevision(value => value + 1)}
          tracking={snapshot.trackingStale ? undefined : tracking} onChanged={change => {
            setSnapshot(current => 'booking' in change
              ? { ...current, booking: change.booking, failed: false }
              : { ...current, tracking: change.tracking, trackingStale: false })
            setRevision(value => value + 1)
            void refreshAccount()
          }} />}
        <DesktopSandboxPayment key={id} booking={booking} fresh={!!snapshot?.booking && !snapshot.failed}
          refreshBooking={() => setRevision(value => value + 1)} />
      </section>
      {tracking && (tracking.active || tracking.booking_status === 2) && <TrackingPanel key={id} tracking={tracking} stale={Boolean(snapshot.trackingStale)} />}
    </div>
  </div>
}
