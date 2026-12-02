import { getHelpyAccessToken, helpyApi, type HelpyCheckoutQuote, type HelpyServiceBranch } from './helpy'
import { isTapChargeId, rememberSandboxTapCharge } from './sandboxTapReturn'
import type { LiveAddress, LiveBooking, LiveService } from '../context/HelpyDataContext'

const requestStorage = 'helpy-web-sandbox-booking-attempt'
const unavailable = 'A hosted Tap sandbox payment is unavailable for this booking.'
let lastAttempt: { fingerprint: string; id: string } | undefined

export function clearSandboxBookingAttempt() {
  lastAttempt = undefined
  try { window.sessionStorage.removeItem(requestStorage) } catch {}
}

type CheckoutLine = { service: LiveService; quantity: number }
export type CheckoutSlot = Pick<HelpyCheckoutQuote['slots'][number], 'date' | 'booking_date_time' | 'booking_end_datetime'>
type BookingSelection = {
  lines: CheckoutLine[]
  slot: CheckoutSlot
  address?: LiveAddress
  branch?: HelpyServiceBranch
  online: boolean
  totalMinor: number
  promoCodeId?: number
  userId: number
  userName: string
}

export type SandboxBookingRequest = {
  checkout_request_id: string
  expected_total_minor: number
  service_vendor_mapp_id: number
  user_id: number
  provider_id: number
  booking_type: number
  booking_date_time: string
  booking_end_datetime: string
  vendor_branch_id?: number
  booking_address_id?: number
  booking_address?: string
  location: string
  payment_type: 'online'
  promo_code_id?: number
  services: {
    user_id: number
    service_id: number
    provider_id: number
    service_type_id: number
    category_id: number
    service_vendor_mapp_id: number
    category_name: string
    name: string
    user_name: string
    service_name: string
    service_type_name: string
    provider_name: string
    quantity: number
  }[]
}

const positiveId = (value: number) => Number.isSafeInteger(value) && value > 0
const validMinor = (value: number) => Number.isSafeInteger(value) && value >= 0
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}

function localTimestamp(value: unknown) {
  if (typeof value !== 'string') return undefined
  const match = /^(\d{4}-\d{2}-\d{2})[ T]([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(value)
  if (!match) return undefined
  const date = new Date(match[1] + 'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== match[1]) return undefined
  return value.replace('T', ' ')
}

export function readCheckoutSlot(value: unknown): CheckoutSlot | undefined {
  const row = record(value)
  const start = localTimestamp(row.booking_date_time)
  const end = localTimestamp(row.booking_end_datetime)
  if (!start || !end || end <= start || row.date !== start.slice(0, 10)) return undefined
  return { date: row.date, booking_date_time: start, booking_end_datetime: end }
}

function attemptId(fingerprint: string) {
  if (lastAttempt?.fingerprint === fingerprint) return lastAttempt.id
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(requestStorage) || 'null')
    if (saved?.fingerprint === fingerprint && /^[a-f0-9-]{36}$/i.test(String(saved?.id))) {
      lastAttempt = { fingerprint, id: String(saved.id) }
      return lastAttempt.id
    }
  } catch { /* The current checkout can still proceed when storage is unavailable. */ }
  const id = window.crypto.randomUUID()
  lastAttempt = { fingerprint, id }
  try { window.sessionStorage.setItem(requestStorage, JSON.stringify(lastAttempt)) } catch {}
  return id
}

export function sandboxBookingRequest(input: BookingSelection): SandboxBookingRequest {
  const { lines, slot, address, branch, online, totalMinor, promoCodeId, userId, userName } = input
  const first = lines[0]?.service
  const appointment = readCheckoutSlot(slot)
  const type = online ? 2 : first?.bookingTypeId || 1
  const atBranch = branch && type === 1
  const addressId = online || atBranch ? undefined : Number(address?.id)
  if (!first || !appointment ||
    !positiveId(userId) || !userName || !validMinor(totalMinor) ||
    (branch && !positiveId(branch.id)) || (promoCodeId !== undefined && !positiveId(promoCodeId)) ||
    (addressId !== undefined && (!positiveId(addressId) || !address?.address.trim())) ||
    lines.some(({ service, quantity }) => service.vendorId !== first.vendorId || !Number.isSafeInteger(quantity) ||
      quantity < 1 || quantity > 10 || ![service.vendorId, service.serviceId, service.categoryId, service.serviceVendorMapId].every(positiveId)) ||
    new Set(lines.map(line => line.service.serviceVendorMapId)).size !== lines.length) {
    throw new Error('Review the services, appointment time and location before continuing.')
  }
  const { booking_date_time: start, booking_end_datetime: end } = appointment
  const fingerprint = JSON.stringify([
    userId, first.vendorId, start, end, type, branch?.id, addressId, totalMinor, promoCodeId,
    lines.map(line => [line.service.serviceVendorMapId, line.quantity]),
  ])
  return {
    checkout_request_id: attemptId(fingerprint),
    expected_total_minor: totalMinor,
    service_vendor_mapp_id: first.serviceVendorMapId,
    user_id: userId,
    provider_id: first.vendorId,
    booking_type: type,
    booking_date_time: start,
    booking_end_datetime: end,
    vendor_branch_id: branch?.id,
    booking_address_id: addressId,
    booking_address: addressId ? address?.address : undefined,
    location: online ? 'Online' : atBranch ? branch.name : address?.title || address?.address || '',
    payment_type: 'online',
    promo_code_id: promoCodeId,
    services: lines.map(({ service, quantity }) => ({
      user_id: userId,
      service_id: service.serviceId,
      provider_id: service.vendorId,
      service_type_id: type,
      category_id: service.categoryId,
      service_vendor_mapp_id: service.serviceVendorMapId,
      category_name: service.category,
      name: service.name,
      user_name: userName,
      service_name: service.name,
      service_type_name: service.name,
      provider_name: service.provider,
      quantity,
    })),
  }
}

export function isPendingSandboxTap(booking: LiveBooking) {
  const payment = record(booking.raw.payment)
  return /^[1-9]\d*$/.test(booking.id) && Number(booking.raw.booking_status) === 5 &&
    /^[a-f0-9-]{36}$/i.test(String(booking.raw.checkout_request_id ?? '')) &&
    String(payment.payment_method ?? booking.raw.payment_type ?? '').toLowerCase() === 'tap' &&
    ['pending', 'قيد الانتظار'].includes(String(payment.payment_status ?? booking.raw.payment_status).toLowerCase()) &&
    Number.isSafeInteger(Math.round(booking.price * 100)) && booking.price > 0
}

type HostedPayment = { kind: 'hosted'; url: string } | { kind: 'checking' }

export async function getSandboxHostedPayment(booking: LiveBooking, signal?: AbortSignal): Promise<HostedPayment> {
  if (!isPendingSandboxTap(booking)) throw new Error('This booking is no longer awaiting a sandbox payment.')
  const accessToken = getHelpyAccessToken()
  const payload = await helpyApi.prepareSandboxTap(booking.id, signal)
  if (!accessToken || signal?.aborted || getHelpyAccessToken() !== accessToken) throw new Error(unavailable)
  // Helpy returns the authenticated webhook result when Tap has already completed the charge.
  if (payload.charge && !payload.gateway) return { kind: 'checking' }
  const result = record(payload.resultObj)
  const hosted = record(payload.tapHostedCharge)
  const amount = /^\d+(?:\.\d{1,2})?$/.test(String(result.amount)) ? Math.round(Number(result.amount) * 100) : NaN
  if (payload.gateway !== 'tap' || payload.hasError !== false || payload.mode !== 'test' || hosted.live_mode === true ||
    result.currency !== 'QAR' || amount !== Math.round(booking.price * 100)) {
    throw new Error('Tap returned a different payment amount or environment.')
  }
  const status = String(hosted.status ?? result.status ?? '').toUpperCase()
  if (['CAPTURED', 'PAID', 'SUCCESS', 'AUTHORIZED'].includes(status)) return { kind: 'checking' }
  if (!['INITIATED', 'PENDING'].includes(status) || typeof result.payUrl !== 'string') {
    throw new Error(unavailable)
  }
  let url: URL
  try { url = new URL(result.payUrl) } catch { throw new Error(unavailable) }
  if (url.protocol !== 'https:' || url.hostname !== 'sandbox.payments.tap.company' || url.port ||
    url.username || url.password) throw new Error(unavailable)
  const chargeId = hosted.id ?? result.id
  if (!isTapChargeId(chargeId) || (isTapChargeId(result.id) && result.id !== chargeId) ||
    (record(hosted.metadata).booking_id != null && String(record(hosted.metadata).booking_id) !== booking.id)) {
    throw new Error(unavailable)
  }
  await rememberSandboxTapCharge(booking, chargeId, accessToken, signal)
  if (signal?.aborted || getHelpyAccessToken() !== accessToken) throw new Error(unavailable)
  return { kind: 'hosted', url: url.href }
}
