import { CalendarClock, Check, FileCheck, MapPin, MessageSquare, Smartphone, Star, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  bookingManagement, hasBookingReview, qatarBookingTime, type CancellationReason, type RescheduleSlot,
} from '../api/bookingManagement'
import { bookingSandboxEnabled } from '../api/bookingSandbox'
import { HelpyApiError, helpyApi, type HelpyBookingTracking } from '../api/helpy'
import { mapBooking, type LiveBooking } from '../context/HelpyDataContext'
import { bookingTimeText, useBookingText } from './DesktopBookingText'

type Action = 'cancel' | 'reschedule' | 'review' | 'depart' | 'arrive' | 'accept_delivery' | 'request_changes'
type VerifiedChange = { booking: LiveBooking } | { tracking: HelpyBookingTracking }
type Options = { reasons: CancellationReason[] } | { slots: RescheduleSlot[] } | { error: true }

const actionDetails = {
  cancel: { label: 'Cancel booking', icon: X },
  reschedule: { label: 'Reschedule booking', icon: CalendarClock },
  review: { label: 'Leave a review', icon: Star },
  depart: { label: 'On my way', icon: MapPin },
  arrive: { label: 'I’m here', icon: Check },
  accept_delivery: { label: 'Accept delivery', icon: FileCheck },
  request_changes: { label: 'Request changes', icon: MessageSquare },
}
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#dce8f7] bg-white px-4 py-2 text-sm font-bold text-[#0967ff] hover:bg-[#eef5ff] disabled:opacity-55'
const input = 'w-full rounded-xl border border-[#dce8f7] bg-white p-3 text-sm font-medium text-[#102044] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-55'
const days = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Qatar', year: 'numeric', month: '2-digit', day: '2-digit' })

function dateAfter(date: string, offset: number) {
  const result = new Date(date + 'T12:00:00+03:00')
  result.setUTCDate(result.getUTCDate() + offset)
  return days.format(result)
}

function bookingActions(booking: LiveBooking, tracking?: HelpyBookingTracking) {
  const choices: Action[] = []
  const flags = booking.raw.customer_actions as Record<string, unknown> | undefined
  if (booking.state === 'requested' || booking.state === 'confirmed' || booking.state === 'in-progress') {
    if (flags?.reschedule === true) choices.push('reschedule')
    if (flags?.cancel === true) choices.push('cancel')
  }
  if (booking.state === 'completed' && !hasBookingReview(booking.raw) && booking.providerId > 0 && booking.services.some(service => service.serviceId > 0)) {
    choices.push('review')
  }
  if (tracking?.active && String(tracking.booking_id) === booking.id) {
    if (tracking.booking_type_id === 1 && tracking.booking_status === 0 && !tracking.arrived_at) choices.push('depart', 'arrive')
    if (tracking.delivery?.review_status === 'pending') choices.push('accept_delivery', 'request_changes')
  }
  return choices
}

function actionLabel(action: Action, booking: LiveBooking, tracking?: HelpyBookingTracking) {
  if (action === 'cancel' && booking.state === 'requested') return 'Cancel request'
  if (action === 'depart' && tracking?.departed_at) return 'Update ETA'
  return actionDetails[action].label
}

export default function DesktopBookingManagement({ booking, tracking, fresh, refreshBooking, onChanged }: {
  booking: LiveBooking
  tracking?: HelpyBookingTracking
  fresh: boolean
  refreshBooking: () => void
  onChanged: (change: VerifiedChange) => void
}) {
  const { t } = useBookingText()
  const [active, setActive] = useState<Action>()
  const [notice, setNotice] = useState('')
  const sandbox = bookingSandboxEnabled()
  const actions = fresh ? bookingActions(booking, tracking) : []
  const reviewed = booking.state === 'completed' && hasBookingReview(booking.raw)

  if (!actions.length && !active && !notice && !reviewed) return null
  return <div className="mt-5 flex flex-col items-start gap-3 border-t border-[#dce8f7] pt-4">
    {notice && <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800">
      <Check size={17} />{t(notice)}
    </p>}
    {reviewed && notice !== 'Review submitted.' && <p className="flex items-center gap-2 text-sm font-bold text-emerald-800"><Check size={16} />{t('Review submitted.')}</p>}
    {actions.length > 0 && (sandbox ? <div className="flex flex-wrap gap-2">
      {actions.map(action => {
        const Icon = actionDetails[action].icon
        return <button key={action} type="button"
          className={secondary + (action === 'cancel' ? ' border-rose-100 text-rose-700 hover:bg-rose-50' : '')}
          onClick={() => { setNotice(''); setActive(action) }}>
          <Icon size={16} /> {t(actionLabel(action, booking, tracking))}
        </button>
      })}
    </div> : <a className={secondary} href="https://onelink.to/zv7wrj/" target="_blank" rel="noopener noreferrer">
      <Smartphone size={16} /> {t('Manage in the Helpy app')}
    </a>)}
    {active && <ActionDialog key={active} action={active} booking={booking} tracking={tracking}
      allowed={sandbox && actions.includes(active)} close={() => setActive(undefined)}
      refreshBooking={refreshBooking}
      onConfirmed={(change, message) => { setNotice(message); setActive(undefined); onChanged(change) }} />}
  </div>
}

function ActionDialog({ action, booking, tracking, allowed, close, refreshBooking, onConfirmed }: {
  action: Action
  booking: LiveBooking
  tracking?: HelpyBookingTracking
  allowed: boolean
  close: () => void
  refreshBooking: () => void
  onConfirmed: (change: VerifiedChange, message: string) => void
}) {
  const { t, language, format } = useBookingText()
  const labelId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const submission = useRef<AbortController>()
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [error, setError] = useState('')
  const today = days.format(new Date())
  const lastDay = dateAfter(today, 29)
  const [date, setDate] = useState(() => booking.date >= today && booking.date <= lastDay ? booking.date : today)
  const [reason, setReason] = useState<number>()
  const [selection, setSelection] = useState('')
  const [rating, setRating] = useState(0)
  const [message, setMessage] = useState('')
  const [eta, setEta] = useState(tracking?.departed_at && tracking.eta_minutes ? String(tracking.eta_minutes) : '')
  const [reload, setReload] = useState(0)
  const [options, setOptions] = useState<{ key: string; data: Options }>()
  const optionKey = [action, booking.id, language, action === 'reschedule' ? date : '', reload].join('/')
  const choices = options?.key === optionKey ? options.data : undefined
  const reasons = choices && 'reasons' in choices ? choices.reasons : []
  const slots = choices && 'slots' in choices ? choices.slots : []
  const slot = slots.find(option => option.start === selection)
  const dateAllowed = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today && date <= lastDay
  const invalidEta = eta !== '' && (!/^\d+$/.test(eta) || Number(eta) < 1 || Number(eta) > 120)
  const etaReady = !invalidEta && (!tracking?.departed_at || (eta !== '' && Number(eta) !== tracking.eta_minutes))
  const ready = allowed && !uncertain && (action === 'cancel' ? reasons.some(row => row.id === reason)
    : action === 'reschedule' ? dateAllowed && Boolean(slot)
      : action === 'review' ? rating > 0 && message.trim().length > 0
        : action === 'depart' ? etaReady : action === 'request_changes' ? message.trim().length > 0 : true)
  const selectedDate = qatarBookingTime(date + 'T12:00:00')
  const provider = booking.provider
  const title = action === 'depart' ? 'Share your estimated arrival'
    : action === 'arrive' ? 'Confirm arrival'
      : action === 'accept_delivery' ? 'Accept this delivery?'
        : action === 'review' ? 'Review this booking' : actionLabel(action, booking, tracking)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => {
      submission.current?.abort()
      submission.current = undefined
      element?.close()
    }
  }, [])

  useEffect(() => {
    if (!allowed || (action !== 'cancel' && action !== 'reschedule') || (action === 'reschedule' && !dateAllowed)) return
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 12000)
    const load = action === 'cancel' ? bookingManagement.reasons(controller.signal).then(reasons => ({ reasons }))
      : bookingManagement.times(booking.id, date, controller.signal).then(slots => ({
        slots: slots.filter(item => qatarBookingTime(item.start) !== qatarBookingTime(booking.appointmentStart)),
      }))
    let current = true
    void load.then(data => { if (current) setOptions({ key: optionKey, data }) })
      .catch(() => { if (current) setOptions({ key: optionKey, data: { error: true } }) })
    return () => { current = false; controller.abort(); window.clearTimeout(timeout) }
  }, [action, allowed, booking.appointmentStart, booking.id, date, dateAllowed, optionKey])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || submission.current || !bookingSandboxEnabled()) return
    setError('')
    setBusy(true)
    const controller = new AbortController()
    submission.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 24000)
    try {
      const change = await applyChange(action, booking, tracking, { reason, slot, rating, message, eta }, controller.signal)
      if (submission.current !== controller) return
      onConfirmed(change, action === 'cancel' ? (booking.state === 'requested' ? 'Request cancelled.' : 'Booking cancelled.')
        : action === 'reschedule' ? 'Booking rescheduled.' : action === 'review' ? 'Review submitted.' : 'Tracking updated.')
    } catch (cause) {
      if (submission.current !== controller) return
      const rejected = cause instanceof HelpyApiError && [401, 403, 404, 409, 422].includes(cause.status)
      setError(rejected ? 'This booking changed. Check its latest status and try again.'
        : 'The change couldn’t be confirmed. Check the booking details before trying again.')
      if (!rejected) {
        setUncertain(true)
        refreshBooking()
      }
      if (action === 'reschedule') {
        setSelection('')
        setReload(value => value + 1)
      }
    } finally {
      window.clearTimeout(timeout)
      if (submission.current === controller) {
        submission.current = undefined
        setBusy(false)
      }
    }
  }

  return <dialog ref={dialog} aria-labelledby={labelId}
    onCancel={event => { event.preventDefault(); if (!submission.current) close() }}
    className="fixed bottom-auto left-1/2 right-auto top-1/2 m-0 max-h-[min(90dvh,780px)] w-[min(94vw,580px)] max-w-none -translate-x-1/2 -translate-y-1/2 rounded-[28px] border border-blue-100 bg-white p-0 text-[#102044] shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-sm">
    <form onSubmit={event => void submit(event)} className="space-y-4 p-5 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-semibold text-[#526482]" dir="auto">{booking.reference}</p>
          <h2 id={labelId} className="text-2xl font-extrabold">{t(title)}</h2>
        </div>
        <button type="button" onClick={close} disabled={busy} aria-label={t('Close')}
          className="rounded-xl p-2 text-[#526482] hover:bg-blue-50 disabled:opacity-50"><X size={20} /></button>
      </div>
      {!allowed ? <p role="status" className="text-sm text-[#526482]">{t('This booking changed. Check its latest status and try again.')}</p> : <>
        {action === 'cancel' && <>
          <p className="text-sm leading-6 text-[#526482]">{t(booking.state === 'requested'
            ? 'This will cancel your request with {provider}.' : 'This will cancel your appointment with {provider}.', { provider })}</p>
          {booking.state !== 'requested' && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            {t('A cancellation fee may apply. Any refund goes to your Helpy wallet.')}
          </p>}
          <label className="grid gap-2 text-sm font-bold">
            {t('Reason for cancellation')}
            <select className={input} value={reason ?? ''} onChange={event => setReason(Number(event.target.value))} disabled={busy || !reasons.length}>
              <option value="">{t('Choose a reason')}</option>
              {reasons.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
            </select>
          </label>
        </>}
        {action === 'reschedule' && <>
          <label className="grid gap-2 text-sm font-bold">
            {t('Appointment date')}
            <input type="date" value={date} min={today} max={lastDay} className={input} disabled={busy}
              onChange={event => { setDate(event.target.value); setSelection(''); setError('') }} />
          </label>
          {booking.branchName && <p className="text-sm text-[#526482]">{t('Branch')} · <bdi>{booking.branchName}</bdi></p>}
          {dateAllowed && slots.length > 0 && <fieldset className="space-y-2" disabled={busy}>
            <legend className="text-sm font-bold">{t('Available times in Qatar')}{Number.isFinite(selectedDate) && ' · ' + format.day.format(selectedDate)}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {slots.map(row => <label key={row.start} className={'flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border p-2 text-sm font-bold ' +
                (selection === row.start ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-[#dce8f7]')}>
                <input type="radio" name="reschedule-time" checked={selection === row.start} onChange={() => setSelection(row.start)} className="accent-blue-600" />
                <bdi dir="ltr">{bookingTimeText(row.label, language)}</bdi>
              </label>)}
            </div>
          </fieldset>}
        </>}
        {action === 'review' && <>
          <p className="text-sm leading-6 text-[#526482]">{t('How was your experience with {provider}?', { provider })}</p>
          <fieldset className="flex flex-wrap gap-2" disabled={busy}>
            <legend className="mb-2 text-sm font-bold">{t('Rating')}</legend>
            {[1, 2, 3, 4, 5].map(value => <label key={value} className="relative grid size-11 cursor-pointer place-items-center rounded-xl bg-blue-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-600">
              <input type="radio" name="rating" checked={rating === value} onChange={() => setRating(value)}
                aria-label={t(value === 1 ? '{count} star' : '{count} stars', { count: value })} className="sr-only" />
              <Star size={22} aria-hidden="true" className={value <= rating ? 'fill-amber-400 text-amber-600' : 'text-[#526482]'} />
            </label>)}
          </fieldset>
        </>}
        {action === 'depart' && <label className="grid gap-2 text-sm font-bold">
          {t('Minutes until arrival')}
          <input inputMode="numeric" value={eta} maxLength={3} disabled={busy} className={input} dir="ltr"
            onChange={event => setEta(event.target.value.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) % 16)))} />
          <span className="font-medium text-[#526482]">{t(invalidEta ? 'Enter 1 to 120 minutes.' : 'You can share how many minutes away you are.')}</span>
        </label>}
        {action === 'arrive' && <p className="text-sm text-[#526482]">{t('This lets your provider know you’ve arrived.')}</p>}
        {action === 'accept_delivery' && <p className="text-sm text-[#526482]">{t('This tells your provider you’ve approved the file.')}</p>}
        {(action === 'review' || action === 'request_changes') && <label className="grid gap-2 text-sm font-bold">
          {t(action === 'review' ? 'Your review' : 'Tell your provider what you’d like changed.')}
          <textarea rows={4} value={message} onChange={event => setMessage(event.target.value)} className={input}
            dir="auto" disabled={busy} maxLength={action === 'request_changes' ? 1000 : undefined} />
        </label>}
        {(action === 'cancel' || (action === 'reschedule' && dateAllowed)) && (!choices ?
          <p role="status" className="text-sm text-[#526482]">{t(action === 'cancel' ? 'Loading cancellation reasons…' : 'Checking availability…')}</p>
          : 'error' in choices ? <p role="alert" className="text-sm text-rose-800">{t(action === 'cancel' ? 'Cancellation reasons couldn’t load.' : 'Available times couldn’t load.')} <button
            type="button" onClick={() => setReload(value => value + 1)} className="font-bold underline">{t('Try again')}</button></p>
            : !reasons.length && !slots.length ? <p role="status" className="text-sm text-[#526482]">
              {t(action === 'cancel' ? 'No cancellation reasons are available.' : 'No available times on this date. Choose another day.')}
            </p> : null)}
      </>}
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-800">{t(error)}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-blue-100 pt-4">
        <button type="button" className={secondary} disabled={busy} onClick={close}>{t('Close')}</button>
        <button type="submit" disabled={!ready || busy}
          className={'min-h-11 rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-55 ' +
            (action === 'cancel' ? 'bg-rose-700 hover:bg-rose-800' : 'bg-[#0967ff] hover:bg-[#0755d4]')}>
          {t(busy ? 'Saving…' : action === 'reschedule' ? 'Confirm new time' : action === 'review' ? 'Submit review'
            : action === 'depart' ? tracking?.departed_at ? 'Update ETA' : eta ? 'Share ETA' : 'Continue without ETA'
              : action === 'request_changes' ? 'Send request' : action === 'arrive' ? 'Confirm arrival' : actionLabel(action, booking, tracking))}
        </button>
      </div>
    </form>
  </dialog>
}

async function verifyChange<T>(write: () => Promise<unknown>, read: () => Promise<T | undefined>, changed: (value: T) => boolean, signal: AbortSignal) {
  let failure: unknown
  try { await write() } catch (cause) { failure = cause }
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    const current = await read().catch(() => undefined)
    if (current && changed(current)) return current
    if (failure instanceof HelpyApiError && failure.status >= 400 && failure.status < 500) throw failure
    if (attempt < 2) await new Promise(resolve => window.setTimeout(resolve, 350))
  }
  throw failure ?? new Error('Booking change did not appear in refreshed details.')
}

async function applyChange(action: Action, booking: LiveBooking, tracking: HelpyBookingTracking | undefined, input: {
  reason?: number; slot?: RescheduleSlot; rating: number; message: string; eta: string
}, signal: AbortSignal): Promise<VerifiedChange> {
  const { reason, slot, rating, message, eta } = input
  const id = booking.id
  const read = async () => {
    const rows = await helpyApi.getBookingDetails(id, signal)
    const updated = rows[0] && mapBooking(rows[0])
    return updated?.id === id ? updated : undefined
  }
  if (action === 'cancel' && reason) return {
    booking: await verifyChange(() => bookingManagement.cancel(id, reason, booking.raw.user_id, signal), read,
      current => current.state === 'cancelled', signal),
  }
  if (action === 'reschedule' && slot) return {
    booking: await verifyChange(() => bookingManagement.reschedule(id, slot, signal), read,
      current => [current.raw.booking_local_date_time, current.raw.booking_date_time].some(value => typeof value === 'string' && qatarBookingTime(value) === qatarBookingTime(slot.start)) &&
        [current.raw.booking_local_end_datetime, current.raw.booking_end_datetime].some(value => typeof value === 'string' && qatarBookingTime(value) === qatarBookingTime(slot.end)), signal),
  }
  if (action === 'review') {
    const serviceIds = [...new Set(booking.services.map(service => service.serviceId).filter(id => Number.isSafeInteger(id) && id > 0))]
    return { booking: await verifyChange(() => bookingManagement.review(id, booking.providerId, serviceIds, rating, message, signal), read,
      current => hasBookingReview(current.raw), signal) }
  }
  const readTracking = () => helpyApi.getBookingTracking(id, signal)
  if (action === 'arrive') return {
    tracking: await verifyChange(() => bookingManagement.tracking(id, { action }, signal), readTracking, current => Boolean(current.arrived_at), signal),
  }
  if (action === 'depart') return {
    tracking: await verifyChange(() => bookingManagement.tracking(id, { action, ...(eta !== '' && { eta_minutes: Number(eta) }) }, signal),
      readTracking, current => Boolean(current.departed_at) && (eta === '' || Number(current.eta_minutes) === Number(eta)), signal),
  }
  const delivery = tracking?.delivery
  if (delivery && (action === 'accept_delivery' || action === 'request_changes')) {
    return { tracking: await verifyChange(
      () => bookingManagement.tracking(id, action === 'accept_delivery' ? { action, delivery_id: delivery.id }
        : { action, delivery_id: delivery.id, note: message.trim() }, signal),
      readTracking, current => current.delivery?.id === delivery.id && current.delivery.review_status === (action === 'accept_delivery' ? 'accepted' : 'changes_requested'), signal,
    ) }
  }
  throw new Error('Invalid booking action.')
}
