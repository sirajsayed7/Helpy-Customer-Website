import { bookingSandboxEnabled } from './bookingSandbox'
import { getHelpyAccessToken, hasHelpyUserSession, HelpyApiError, type HelpyBookingTracking } from './helpy'
import { getCustomerLanguage } from '../lib/customerLanguage'

const env = import.meta.env as Record<string, string | boolean | undefined>
const apiBase = String(env.DEV ? '/api/v1' : env.VITE_HELPY_API_BASE || 'https://admin.helpyapp.tech/api/v1').replace(/\/$/, '')

export type CancellationReason = { id: number; label: string }
export type RescheduleSlot = { start: string; end: string; label: string }
export type CustomerTrackingAction =
  | { action: 'depart'; eta_minutes?: number }
  | { action: 'arrive' }
  | { action: 'accept_delivery'; delivery_id: string }
  | { action: 'request_changes'; delivery_id: string; note: string }

type RequestBody = URLSearchParams | CustomerTrackingAction

async function request<T>(path: string, signal: AbortSignal, body?: RequestBody) {
  if (body && !bookingSandboxEnabled()) throw new Error('Booking changes are available in the Helpy app.')
  const token = getHelpyAccessToken()
  if (!token || !hasHelpyUserSession()) throw new HelpyApiError('Sign in to manage this booking.', 401)
  const form = body instanceof URLSearchParams
  const headers = new Headers({
    Accept: 'application/json',
    Authorization: 'Bearer ' + token,
    language: getCustomerLanguage(),
    lan: '25.2854',
    long: '51.5310',
  })
  if (body) headers.set('Content-Type', form ? 'application/x-www-form-urlencoded' : 'application/json')
  const response = await fetch(apiBase + '/' + path, {
    headers, signal, method: body ? 'POST' : 'GET', body: form ? body : JSON.stringify(body), cache: 'no-store', redirect: 'error',
  })
  const payload = await response.json().catch(() => null) as { status?: boolean; data?: T } | null
  if (!response.ok || payload?.status !== true) {
    throw new HelpyApiError('Couldn’t update the booking.', response.status)
  }
  return payload.data as T
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function bookingKey(id: string) {
  if (!/^[1-9]\d*$/.test(id)) throw new Error('This booking link is incomplete')
  return id
}

export function qatarBookingTime(value: string) {
  const normalized = value.trim().replace(' ', 'T')
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/i.test(normalized)) return NaN
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)
  return Date.parse(hasZone ? normalized : normalized + '+03:00')
}

export function hasBookingReview(raw: Record<string, unknown>) {
  return [true, 1, '1'].includes(raw.is_review_added as boolean | number | string) ||
    (typeof raw.review === 'object' && raw.review !== null && Object.keys(raw.review).length > 0)
}

export const bookingManagement = {
  async reasons(signal: AbortSignal) {
    const language = getCustomerLanguage()
    const rows = await request<Record<string, unknown>[]>('get-booking-cancel-reason-list', signal)
    if (!Array.isArray(rows)) throw new Error('Cancellation reasons couldn’t load.')
    const reasons = rows.flatMap(row => {
      if (!row || (row.applicable_for && row.applicable_for !== 'customer')) return []
      const id = Number(row.booking_cancel_reason_id)
      const label = (language === 'ar' ? cleanText(row.reason_ar) : cleanText(row.reason_en)) || cleanText(row.reason)
      return Number.isSafeInteger(id) && id > 0 && label ? [{ id, label }] : []
    })
    return [...new Map(reasons.map(reason => [reason.id, reason])).values()]
  },
  async times(id: string, day: string, signal: AbortSignal) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Choose an appointment date.')
    const query = new URLSearchParams({ booking_id: bookingKey(id), date: day })
    const rows = await request<Record<string, unknown>[]>('get-booking-reschedule-times?' + query.toString(), signal)
    if (!Array.isArray(rows)) throw new Error('Available times couldn’t load.')
    const slots = rows.flatMap(row => {
      if (!row) return []
      const start = cleanText(row.booking_date_time)
      const end = cleanText(row.booking_end_datetime)
      const label = cleanText(row.slot)
      return row.date === day && label && qatarBookingTime(end) > qatarBookingTime(start) && qatarBookingTime(start) > Date.now()
        ? [{ start, end, label }] : []
    })
    return [...new Map(slots.map(slot => [slot.start, slot])).values()].sort((a, b) => qatarBookingTime(a.start) - qatarBookingTime(b.start))
  },
  cancel(id: string, reasonId: number, userId: unknown, signal: AbortSignal) {
    const form = new URLSearchParams({
      booking_id: bookingKey(id), booking_cancel_reason_id: String(reasonId), self_service: '1',
    })
    if (Number.isSafeInteger(Number(userId)) && Number(userId) > 0) form.set('user_id', String(userId))
    return request<unknown>('cancel-booking', signal, form)
  },
  reschedule(id: string, slot: RescheduleSlot, signal: AbortSignal) {
    return request<unknown>('reschedule-booking', signal, new URLSearchParams({
      booking_id: bookingKey(id), booking_date_time: slot.start, booking_end_datetime: slot.end,
    }))
  },
  review(id: string, providerId: number, serviceIds: number[], rating: number, review: string, signal: AbortSignal) {
    const form = new URLSearchParams({
      booking_id: bookingKey(id), provider_id: String(providerId), rating: String(rating), review: review.trim(),
    })
    serviceIds.forEach((serviceId, index) => form.append('service_vendor_mapp_id[' + index + ']', String(serviceId)))
    return request<unknown>('add-review', signal, form)
  },
  async tracking(id: string, action: CustomerTrackingAction, signal: AbortSignal) {
    const result = await request<HelpyBookingTracking>('booking-tracking/' + bookingKey(id), signal, action)
    if (String(result?.booking_id) !== id) throw new Error('Unexpected booking tracking response')
    return result
  },
}
