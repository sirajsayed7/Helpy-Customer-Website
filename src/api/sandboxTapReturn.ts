import type { LiveBooking } from '../context/HelpyDataContext'
import { bookingSandboxEnabled } from './bookingSandbox'
import { getHelpyAccessToken, hasHelpyUserSession, helpyApi } from './helpy'

const storagePrefix = 'helpy-sandbox-tap:'
const bookingIdPattern = /^[1-9]\d*$/
const reservationPattern = /^[a-f0-9-]{36}$/i
const sessionPattern = /^[a-f0-9]{64}$/

export const isTapChargeId = (value: unknown): value is string =>
  typeof value === 'string' && /^chg_[a-z\d_-]{1,124}$/i.test(value)

type TapBinding = {
  bookingId: string
  reservationId: string
  chargeId: string
  session: string
  totalMinor: number
  status: 'prepared' | 'returned' | 'submitted'
}

function validBinding(value: Partial<TapBinding> | null): value is TapBinding {
  return !!value && bookingIdPattern.test(String(value.bookingId ?? '')) &&
    reservationPattern.test(String(value.reservationId ?? '')) && isTapChargeId(value.chargeId) &&
    sessionPattern.test(String(value.session ?? '')) && typeof value.totalMinor === 'number' &&
    Number.isSafeInteger(value.totalMinor) && value.totalMinor > 0 &&
    (value.status === 'prepared' || value.status === 'returned' || value.status === 'submitted')
}

function readBinding(bookingId: string) {
  if (!bookingIdPattern.test(bookingId)) return undefined
  try {
    const value = JSON.parse(localStorage.getItem(storagePrefix + bookingId) ?? 'null') as Partial<TapBinding> | null
    return validBinding(value) && value.bookingId === bookingId ? value : undefined
  } catch { return undefined }
}

function saveBinding(binding: TapBinding) {
  try { localStorage.setItem(storagePrefix + binding.bookingId, JSON.stringify(binding)) } catch {
    throw new Error('This browser couldn’t save the test payment to resume it.')
  }
}

function localAccessToken() {
  return bookingSandboxEnabled() && hasHelpyUserSession() ? getHelpyAccessToken() : null
}

async function identifySession(accessToken: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(accessToken))
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
}

function callbackCharge(url: URL) {
  const values = url.searchParams.getAll('tap_id')
  return values.length === 1 && isTapChargeId(values[0]) ? values[0] : undefined
}

function matchesBooking(binding: TapBinding | undefined, booking: LiveBooking, session: string): binding is TapBinding {
  return !!binding && binding.bookingId === booking.id && binding.session === session &&
    binding.reservationId === booking.raw.checkout_request_id && binding.totalMinor === Math.round(booking.price * 100)
}

export async function rememberSandboxTapCharge(booking: LiveBooking, chargeId: string, accessToken: string, signal?: AbortSignal) {
  const session = await identifySession(accessToken)
  if (signal?.aborted || localAccessToken() !== accessToken) return
  const existing = readBinding(booking.id)
  if (matchesBooking(existing, booking, session) && existing.chargeId === chargeId) return
  const binding = {
    bookingId: booking.id, reservationId: String(booking.raw.checkout_request_id), chargeId, session,
    totalMinor: Math.round(booking.price * 100), status: 'prepared' as const,
  }
  if (!validBinding(binding)) return
  saveBinding(binding)
}

export async function resolveSandboxTapReturn(url: URL) {
  const accessToken = localAccessToken()
  const chargeId = callbackCharge(url)
  const explicit = url.searchParams.getAll('bookingId')
  if (!accessToken || !chargeId || explicit.length > 1) return undefined
  const session = await identifySession(accessToken)
  if (localAccessToken() !== accessToken) return undefined
  const matches = (binding?: TapBinding) => binding?.chargeId === chargeId && binding.session === session
  if (explicit.length) return matches(readBinding(explicit[0])) ? explicit[0] : undefined
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key?.startsWith(storagePrefix)) continue
      const id = key.slice(storagePrefix.length)
      if (matches(readBinding(id))) return id
    }
  } catch { return undefined }
  return undefined
}

export async function sandboxTapPaymentState(booking: LiveBooking, awaitingPayment: boolean, signal: AbortSignal) {
  const accessToken = localAccessToken()
  if (!accessToken) return undefined
  const session = await identifySession(accessToken)
  if (signal.aborted || localAccessToken() !== accessToken) return undefined
  const binding = readBinding(booking.id)
  if (!matchesBooking(binding, booking, session)) return undefined
  if (!awaitingPayment && booking.state === 'awaiting-payment') return undefined
  const url = new URL(window.location.href)
  const returnedCharge = url.searchParams.has('tap_id') ? callbackCharge(url) : undefined
  if (returnedCharge === binding.chargeId && url.searchParams.get('bookingId') === booking.id) {
    if (awaitingPayment && binding.status === 'prepared') {
      binding.status = 'returned'
      saveBinding(binding)
    }
    url.searchParams.delete('tap_id')
    window.history.replaceState(window.history.state, '', url)
  }
  if (!awaitingPayment) {
    try { localStorage.removeItem(storagePrefix + booking.id) } catch {}
    return undefined
  }
  return binding.status
}

export async function reconcileReturnedSandboxTap(booking: LiveBooking, signal: AbortSignal) {
  const accessToken = localAccessToken()
  if (!accessToken) return
  const session = await identifySession(accessToken)
  if (signal.aborted || localAccessToken() !== accessToken) return
  const reconcile = async () => {
    const binding = readBinding(booking.id)
    if (!matchesBooking(binding, booking, session) || binding.status !== 'returned' ||
      signal.aborted || localAccessToken() !== accessToken) return
    await helpyApi.reconcileSandboxTap(booking.id, binding.chargeId, accessToken, signal)
    const latest = readBinding(booking.id)
    if (matchesBooking(latest, booking, session) && latest.chargeId === binding.chargeId && localAccessToken() === accessToken) {
      saveBinding({ ...latest, status: 'submitted' })
    }
  }
  if (navigator.locks) await navigator.locks.request(storagePrefix + booking.id, { signal }, reconcile)
  else await reconcile()
}
