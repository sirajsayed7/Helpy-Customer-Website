import { getCustomerLanguage, type CustomerLanguage } from '../lib/customerLanguage'
import { dohaLocation, getCatalogRequestPoint } from '../lib/catalogLocation'
import { bookingSandboxEnabled } from './bookingSandbox'
import type { SandboxBookingRequest } from './desktopCheckout'

const DEFAULT_API_BASE = 'https://admin.helpyapp.tech/api/v1'
const TOKEN_KEY = 'helpy_session_token'
const SESSION_KIND_KEY = 'helpy_session_kind'
const FIREBASE_CUSTOM_TOKEN_KEY = 'helpy_firebase_custom_token'
const FIREBASE_SESSION_KEY = 'helpy_firebase_session'
export const HELPY_AUTH_CHANGED_EVENT = 'helpy-auth-changed'

type RequestMethod = 'GET' | 'POST' | 'DELETE'
type QueryValue = string | number | boolean | null | undefined

export type HelpyProfileUpdate = {
  name: string
  nameAr: string
  email: string
  phoneNumber: string
  aboutMe?: string
  photo?: File
}

export function validHelpyProfilePhoto(file: File) {
  return ['image/jpeg', 'image/png'].includes(file.type) && file.size > 0 && file.size <= 2 * 1024 * 1024
}
type FormValue = QueryValue | FormValue[] | { [key: string]: FormValue }

export type HelpyEnvelope<T> = {
  status: boolean
  message: string
  data: T
  code: number
  token?: string
}

export type HelpyCategory = {
  category_id: number
  name: string
  name_ar: string
  description: string | null
  description_ar: string | null
  category_image: string | null
  category_image_url: string | null
}

export type HelpyBanner = {
  banner_id: number
  name: string
  service_id: number | null
  target_type: string | null
  target_id: number | null
  banner_images: unknown
}

export type HelpyRegion = {
  id: number
  name: string
  name_ar: string
}

export type HelpyCity = HelpyRegion & {
  state_id: number
  state_code: string | null
  country_id: number | null
  country_code: string | null
  latitude: string | null
  longitude: string | null
}

export type HelpyService = Record<string, unknown> & {
  service_vendor_mapp_id: number
  category_id: number
  service_id: number
  name: string
  name_ar: string
  price: number | string
  rating: number | string | null
  service_image: string | null
  service_image_small: string | null
}

export type HelpyProvider = Record<string, unknown> & {
  id: number
  name: string
  name_ar: string
  profile_photo: string | null
  user_profile_image_url: string | null
  vendor_profile_image_url: string | null
  rateing: number | string | null
  weekly_bookings_count: number | null
  service_setup: unknown
}

export type Paginated<T> = {
  total_records: number
  page: number
  limit: number
  data: T[]
}

export type HelpyServiceReview = {
  id: string
  name: string
  body: string
  rating?: number
  avatar?: string
  image?: string
}

type ReviewPageOptions = { page: number; signal?: AbortSignal }

function reviewImage(value: unknown) {
  if (typeof value !== 'string') return undefined
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || /\/(?:default|deafult)[-_][^/]+\.[^/]+$/i.test(url.pathname)) {
      return undefined
    }
    return url.href
  } catch { return undefined }
}

function publicReviews(records: unknown[]): HelpyServiceReview[] {
  return records.flatMap(value => {
    if (!value || typeof value !== 'object') return []
    const row = value as Record<string, unknown>
    const id = String(row.review_id ?? '')
    if (!/^[1-9]\d*$/.test(id)) return []
    const score = Number(row.rating)
    const rating = Number.isFinite(score) && score >= 1 && score <= 5 ? score : undefined
    const name = typeof row.user_name === 'string' ? row.user_name.trim() : ''
    const body = typeof row.review === 'string' ? row.review.trim() : ''
    const image = reviewImage(row.review_thumbnail_url) || reviewImage(row.review_image_url)
    if (rating === undefined && !body && !image) return []
    return [{
      id,
      name: name && !/^\S+@\S+\.\S+$/.test(name) ? name : 'Helpy customer',
      body,
      rating,
      image,
      avatar: reviewImage(row.user_profile_url),
    }]
  })
}

export type HelpyServiceSort = 'recently_added' | 'price_low_high' | 'price_high_low'

type CatalogPageOptions = {
  categoryId?: number
  page?: number
  limit?: number
  sort?: HelpyServiceSort
  providerDirectory?: boolean
  signal?: AbortSignal
}

export type HelpyAvailabilitySlot = {
  day: string
  slot: string
  date: string
  isAvailable: boolean | number
  isBooked?: boolean | number | null
  booking_date_time?: string
  booking_end_datetime?: string
}

export type HelpyCheckoutItem = { service_vendor_mapp_id: number; quantity: number }
export type HelpyServiceBranch = { id: number; name: string; name_ar?: string; address: string; address_ar?: string; price_minor: number; duration_minutes: number }
export type HelpyBookingTracking = {
  booking_id: string
  booking_type_id: 1 | 2 | 3
  booking_status: number
  active: boolean
  scheduled_at: string | null
  destination: { name: string | null; address: string | null; latitude: number | null; longitude: number | null } | null
  departed_at: string | null
  arrived_at: string | null
  started_at: string | null
  completed_at: string | null
  eta_minutes: number | null
  position: { latitude: number; longitude: number } | null
  position_at: string | null
  meeting_scheduled: boolean
  meeting_url: string | null
  delivery: { id: string; name: string; sent_at: string; review_status: 'pending' | 'accepted' | 'changes_requested'; reviewed_at: string | null } | null
}
export type HelpyCheckoutQuote = {
  total_minor: number
  duration_minutes: number
  vendor_branch_id: number | null
  digital_booking?: boolean
  tap_checkout?: boolean
  services: Array<HelpyCheckoutItem & { total_minor: number; duration_minutes: number }>
  slots: Array<Pick<HelpyAvailabilitySlot, 'date' | 'slot'> & { booking_date_time: string; booking_end_datetime: string }>
}

export type HelpyGiveaway = {
  campaign: {
    start_date?: string
    end_date?: string
    starts_at: string
    closes_at: string
    draws: string[]
    server_time: string
    entry_cost_minor: number
  }
  leaders: Array<{ rank: number; display_name: string | null; entries: number; is_you: boolean }>
  me: { rank: number | null; entries: number }
}

export type HelpyAddressInput = {
  id?: string
  isDefault?: boolean
  addressType?: 1 | 2 | 3
  title: string
  address: string
  countryId?: number
  stateId: number
  cityId: number
  buildingNumber?: string
  zone?: string
  street?: string
  floor?: string
  apartment?: string
  landmark?: string
  latitude?: number
  longitude?: number
  notes?: string
  arabic?: { address?: string; building?: string; street?: string; landmark?: string }
}

export type HelpyBookingPreflight = {
  wallet_balance: string
  final_price: string
  wallet_cover_amount: string
  shortage_amount: string
  can_wallet_fully_cover: number
  can_proceed: number
  payment_type: string
  next_step: string
}

export type HelpyBookingInput = {
  service_vendor_mapp_id: number
  user_id: number
  provider_id: number
  booking_type: number
  booking_date_time: string
  booking_end_datetime: string
  total_price: string
  payment_type: 'online' | 'tap'
  promo_code_id?: number
  promo_code_discount_percentage?: string
  discount_amount?: string
  wallet_balance?: string
  wallet_amount?: string
  payment_gateway_amount: string
  final_price: string
  location: string
  requirements?: string
  booking_address: string
  booking_address_id: string | number
  payment_status?: string
  services: Array<{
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
    total_price: string
    discount_price: string
    final_price: string
  }>
}

export type HelpyTapCheckout = {
  returnCode: string
  hasError: boolean
  gateway: string
  mode?: 'test' | 'live'
  paymentReference: string
  resultObj?: {
    id?: string
    status?: string
    payUrl?: string
    amount?: string
    currency?: string
  }
}

export class HelpyApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly response?: unknown,
    readonly retryAfterSeconds?: number,
  ) {
    super(message)
    this.name = 'HelpyApiError'
  }
}

const runtimeEnv = import.meta.env as Record<string, string | boolean | undefined>

function readToken() {
  if (typeof window === 'undefined') return null
  const savedToken = window.localStorage.getItem(TOKEN_KEY)
  if (savedToken && window.localStorage.getItem(SESSION_KIND_KEY) === 'user') return savedToken

  const tabToken = window.sessionStorage.getItem(TOKEN_KEY)
  if (tabToken && window.sessionStorage.getItem(SESSION_KIND_KEY) === 'user') {
    // Carry existing signed-in tabs across the storage change on their next visit.
    try {
      window.localStorage.setItem(TOKEN_KEY, tabToken)
      window.localStorage.setItem(SESSION_KIND_KEY, 'user')
      for (const key of [FIREBASE_CUSTOM_TOKEN_KEY, FIREBASE_SESSION_KEY]) {
        const value = window.sessionStorage.getItem(key)
        if (value) window.localStorage.setItem(key, value)
        window.sessionStorage.removeItem(key)
      }
      window.sessionStorage.removeItem(TOKEN_KEY)
      window.sessionStorage.removeItem(SESSION_KIND_KEY)
    } catch { /* Keep the existing tab session when persistent storage is unavailable. */ }
  }
  return tabToken
}

export function getHelpyAccessToken() {
  return readToken()
}

export function getHelpyFirebaseCustomToken() {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(FIREBASE_CUSTOM_TOKEN_KEY) || window.sessionStorage.getItem(FIREBASE_CUSTOM_TOKEN_KEY)
}

export function clearHelpyFirebaseCustomToken() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(FIREBASE_CUSTOM_TOKEN_KEY)
    window.sessionStorage.removeItem(FIREBASE_CUSTOM_TOKEN_KEY)
  }
}

export function hasHelpySession() {
  return Boolean(readToken())
}

export function hasHelpyUserSession() {
  if (!readToken()) return false
  return window.localStorage.getItem(SESSION_KIND_KEY) === 'user' || window.sessionStorage.getItem(SESSION_KIND_KEY) === 'user'
}

export type HelpyNotification = Record<string, unknown>

export function helpyNotificationId(notification: HelpyNotification) {
  const id = notification.notification_history_id ?? notification.id ?? notification.notification_id
  return typeof id === 'number' || typeof id === 'string' ? String(id).trim() : ''
}

export function isUnreadHelpyNotification(notification: HelpyNotification) {
  if (notification.read_at) return false
  const value = notification.is_read
  return !['1', 'true', 'read'].includes(String(value ?? '').trim().toLowerCase())
    && (value != null || String(notification.status ?? '').trim().toLowerCase() !== 'read')
}

function writeToken(token: string, kind: 'guest' | 'user') {
  if (typeof window !== 'undefined') {
    if (kind === 'guest') {
      window.sessionStorage.setItem(TOKEN_KEY, token)
      window.sessionStorage.setItem(SESSION_KIND_KEY, kind)
      return
    }
    for (const key of [FIREBASE_CUSTOM_TOKEN_KEY, FIREBASE_SESSION_KEY]) {
      window.localStorage.removeItem(key)
      window.sessionStorage.removeItem(key)
    }
    try {
      window.localStorage.setItem(TOKEN_KEY, token)
      window.localStorage.setItem(SESSION_KIND_KEY, kind)
      window.sessionStorage.removeItem(TOKEN_KEY)
      window.sessionStorage.removeItem(SESSION_KIND_KEY)
    } catch {
      window.localStorage.removeItem(TOKEN_KEY)
      window.localStorage.removeItem(SESSION_KIND_KEY)
      window.sessionStorage.setItem(TOKEN_KEY, token)
      window.sessionStorage.setItem(SESSION_KIND_KEY, kind)
    }
    window.dispatchEvent(new CustomEvent(HELPY_AUTH_CHANGED_EVENT, { detail: { localSignIn: true } }))
  }
}

function writeFirebaseCustomToken(value: unknown) {
  if (typeof window !== 'undefined' && typeof value === 'string' && value.trim()) {
    if (window.localStorage.getItem(SESSION_KIND_KEY) === 'user') window.localStorage.setItem(FIREBASE_CUSTOM_TOKEN_KEY, value)
    else window.sessionStorage.setItem(FIREBASE_CUSTOM_TOKEN_KEY, value)
  }
}

function toSearchParams(values: Record<string, QueryValue>) {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value !== null && value !== undefined) params.set(key, String(value))
  })
  return params
}

function appendFormValue(params: URLSearchParams, key: string, value: FormValue) {
  if (value === null || value === undefined) return
  if (Array.isArray(value)) {
    value.forEach((item, index) => appendFormValue(params, `${key}[${index}]`, item))
    return
  }
  if (typeof value === 'object') {
    Object.entries(value).forEach(([childKey, item]) => appendFormValue(params, `${key}[${childKey}]`, item))
    return
  }
  params.append(key, String(value))
}

function toFormParams(values: Record<string, FormValue>) {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => appendFormValue(params, key, value))
  return params
}

class HelpyApiClient {
  // Keep every local request same-origin so Vite can proxy it to the API without
  // the browser applying the production site's CORS policy to localhost.
  private readonly baseUrl = String(runtimeEnv.DEV ? '/api/v1' : (runtimeEnv.VITE_HELPY_API_BASE || DEFAULT_API_BASE)).replace(/\/$/, '')
  private guestPromise: Promise<string> | null = null

  private async request<T>(
    path: string,
    options: {
      method?: RequestMethod
      query?: Record<string, QueryValue>
      form?: Record<string, FormValue>
      json?: Record<string, unknown>
      multipart?: Record<string, QueryValue | File>
      authenticated?: boolean
      accessToken?: string
      keepalive?: boolean
      useCatalogLocation?: boolean
      signal?: AbortSignal
    } = {},
  ): Promise<HelpyEnvelope<T>> {
    const { method = 'GET', query, form, json, multipart, authenticated = true, useCatalogLocation = false } = options
    const coordinates = useCatalogLocation
      ? getCatalogRequestPoint(hasHelpyUserSession() ? readToken() : null)
      : dohaLocation.point
    const queryString = query ? `?${toSearchParams(query).toString()}` : ''
    const headers = new Headers({
      Accept: 'application/json',
      language: getCustomerLanguage(),
      lan: String(coordinates.latitude),
      long: String(coordinates.longitude),
    })

    if (authenticated) {
      const token = options.accessToken || readToken() || await this.ensureGuestSession()
      headers.set('Authorization', `Bearer ${token}`)
    }

    let body: BodyInit | undefined
    if (json) {
      body = JSON.stringify(json)
      headers.set('Content-Type', 'application/json')
    } else if (form) {
      body = toFormParams(form)
      headers.set('Content-Type', 'application/x-www-form-urlencoded')
    }
    if (multipart) {
      const multipartBody = new FormData()
      Object.entries(multipart).forEach(([key, value]) => {
        if (typeof File !== 'undefined' && value instanceof File) {
          multipartBody.set(key, value)
        } else if (value !== null && value !== undefined) {
          multipartBody.set(key, String(value))
        }
      })
      body = multipartBody
    }

    const response = await fetch(`${this.baseUrl}/${path.replace(/^\//, '')}${queryString}`, {
      method,
      headers,
      body,
      keepalive: options.keepalive,
      signal: options.signal,
    })

    const payload = await response.json().catch(() => null) as HelpyEnvelope<T> | null
    if (!response.ok || !payload?.status) {
      const retryAfter = response.status === 429 ? response.headers.get('Retry-After') : null
      const retryAfterSeconds = retryAfter && /^\d+$/.test(retryAfter)
        ? Number(retryAfter) : retryAfter ? Math.ceil((Date.parse(retryAfter) - Date.now()) / 1000) : undefined
      throw new HelpyApiError(payload?.message || `Helpy API request failed (${response.status})`, response.status, payload,
        retryAfterSeconds !== undefined && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0 ? retryAfterSeconds : undefined)
    }
    return payload
  }

  async ensureGuestSession() {
    const existing = readToken()
    if (existing) return existing
    if (this.guestPromise) return this.guestPromise

    this.guestPromise = this.request<Record<string, unknown>>('guest-user', { authenticated: false })
      .then(response => {
        if (!response.token) throw new HelpyApiError('Guest session response did not include a token', 200, response)
        writeToken(response.token, 'guest')
        return response.token
      })
      .finally(() => { this.guestPromise = null })

    return this.guestPromise
  }

  clearSession() {
    if (typeof window !== 'undefined') {
      for (const key of [TOKEN_KEY, SESSION_KIND_KEY, FIREBASE_CUSTOM_TOKEN_KEY, FIREBASE_SESSION_KEY]) {
        window.localStorage.removeItem(key)
        window.sessionStorage.removeItem(key)
      }
      window.dispatchEvent(new Event(HELPY_AUTH_CHANGED_EVENT))
    }
  }

  async signOut() {
    const accessToken = hasHelpyUserSession() ? readToken() : null
    this.clearSession()
    if (!accessToken) return

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8_000)
    try {
      await this.request('logout', {
        method: 'POST',
        accessToken,
        form: { device_id: '' },
        keepalive: true,
        signal: controller.signal,
      })
    } catch {
      // A failed revocation must not keep a local session or clear a replacement session.
    } finally {
      clearTimeout(timeout)
    }
  }

  async getOtpType() {
    return (await this.request<unknown>('get-otp-type', { authenticated: false })).data
  }

  async sendLoginOtp(email: string) {
    return (await this.request<unknown>('otp-send', {
      method: 'POST',
      authenticated: false,
      form: {
        phone_number: '',
        email,
        user_type: 'user',
        otp_type: 'email',
        type: 'login',
      },
    })).data
  }

  async sendRegistrationOtp(input: { email: string; phoneNumber: string }) {
    return (await this.request<unknown>('otp-send', {
      method: 'POST',
      authenticated: false,
      form: {
        phone_number: input.phoneNumber,
        email: input.email,
        user_type: 'user',
        otp_type: 'email',
        type: 'register',
      },
    })).data
  }

  async registerUser(input: { name: string; email: string; phoneNumber: string; code: string }) {
    const response = await this.request<Record<string, unknown>>('user-register', {
      method: 'POST',
      authenticated: false,
      form: {
        name: input.name,
        email: input.email,
        phone_number: input.phoneNumber,
        user_type: 'user',
        otp_code: input.code,
        otp_type: 'email',
        type: 'register',
      },
    })
    if (!response.token) throw new HelpyApiError('Registration response did not include a token', 200, response)
    writeToken(response.token, 'user')
    writeFirebaseCustomToken(response.data?.firebaseToken)
    return response.data
  }

  async loginWithOtp(input: {
    email: string
    code: string
    deviceId: string
    deviceType: 'web' | 'android' | 'ios'
    deviceToken?: string
  }) {
    const response = await this.request<Record<string, unknown>>('login', {
      method: 'POST',
      authenticated: false,
      form: {
        phone_number: '',
        email: input.email,
        user_type: 'user',
        otp_type: 'email',
        otp_code: input.code,
        type: 'login',
        device_id: input.deviceId,
        device_type: input.deviceType,
        device_token: input.deviceToken || '',
      },
    })
    if (!response.token) throw new HelpyApiError('Login response did not include a token', 200, response)
    writeToken(response.token, 'user')
    writeFirebaseCustomToken(response.data?.firebaseToken)
    return response.data
  }

  async setLanguage(language = 'en') {
    return (await this.request<unknown[]>('user-language', { method: 'POST', form: { language } })).data
  }

  async getBanners(includeGiveaway = false) {
    return (await this.request<HelpyBanner[]>('get-banner-list', { query: includeGiveaway ? { include_giveaway: 1 } : undefined })).data
  }

  async getHomeDeals(signal?: AbortSignal) {
    return (await this.request<Array<Record<string, unknown>>>('get-home-deals', {
      query: { serviceSetupImageSize: '375_240' }, useCatalogLocation: true, signal,
    })).data
  }

  async getDealPrice(serviceId: number, promoCodeId: number, branchId?: number, signal?: AbortSignal) {
    return (await this.request<Record<string, unknown>>(`services/${serviceId}/home-deals/${promoCodeId}`, {
      query: { vendor_branch_id: branchId }, signal,
    })).data
  }

  async getGiveaway(signal: AbortSignal) {
    return (await this.request<HelpyGiveaway>('giveaway/leaderboard', { signal })).data
  }

  async getCategories(categoryImageSize = '64_64') {
    return (await this.request<HelpyCategory[]>('get-category-list', { query: { categoryImageSize, provider_directory: 1 } })).data
  }

  async getFeaturedServices(categoryId = 0, signal?: AbortSignal) {
    return (await this.request<HelpyService[]>('get-featured-services-List', {
      query: { category_id: categoryId, serviceSetupImageSize: '375_240', serviceImageSize: '375_240' }, useCatalogLocation: true, signal,
    })).data
  }

  async getTopProviders(signal?: AbortSignal) {
    return (await this.request<HelpyProvider[]>('get-top-service-provider-list', {
      query: { userImageSize: '100_100', serviceSetupImageSize: '164_164', limit: 12 }, useCatalogLocation: true, signal,
    })).data
  }

  async getServices({ categoryId, page = 1, limit = 20, sort = 'recently_added', providerDirectory, signal }: CatalogPageOptions = {}) {
    const values = {
      page, category_id: categoryId, service_id: 0, sort_by: sort, limit,
      provider_directory: providerDirectory ? 1 : undefined,
      provider_category_id: providerDirectory ? categoryId : undefined,
      serviceSetupImageSize: '375_240', serviceImageSize: '375_240',
    }
    return (await this.request<Paginated<HelpyService>>('featured-services-List', {
      method: 'POST', query: values, form: values, signal, useCatalogLocation: true,
    })).data
  }

  async getProviderDirectory(categoryId?: number, signal?: AbortSignal) {
    const limit = 100
    const services = new Map<number, HelpyService>()
    for (let page = 1; ; page++) {
      const result = await this.getServices({ categoryId, page, limit, providerDirectory: true, signal })
      if (!Array.isArray(result?.data)) throw new Error('The provider directory response is incomplete.')
      const count = services.size
      for (const service of result.data) {
        const id = Number(service.service_vendor_mapp_id || service.id)
        if (Number.isSafeInteger(id) && id > 0) services.set(id, service)
      }
      // Full pages can continue even when an older backend undercounts grouped rows.
      if (result.data.length < (Number(result.limit) || limit) || services.size === count) break
    }
    return [...services.values()]
  }

  async searchServices(search: string, signal?: AbortSignal) {
    return (await this.request<HelpyService[]>('global-search', {
      method: 'POST', form: { search, serviceSetupImageSize: '375_240', serviceImageSize: '375_240' }, signal, useCatalogLocation: true,
    })).data
  }

  async getVendorDetails(serviceVendorMapId: number, signal?: AbortSignal) {
    const values = { service_vendor_mapp_id: serviceVendorMapId, serviceSetupImageSize: '375_240', userImageSize: '100_100' }
    return (await this.request<HelpyService>('vendor-details', { method: 'POST', query: values, form: values, signal })).data
  }

  async getVendorMenu(vendorId: number, signal?: AbortSignal) {
    return (await this.request<{
      provider?: Record<string, unknown>
      provider_categories?: Array<Record<string, unknown>>
      sections?: Array<{ id: number; name: string; services?: HelpyService[] }>
      uncategorized?: HelpyService[]
    }>('vendor-menu', {
      query: { vendor_id: vendorId, serviceSetupImageSize: '375_240', userImageSize: '100_100' }, signal,
    })).data
  }

  async getReviews(serviceVendorMapId: number, rating?: number): Promise<HelpyServiceReview[]>
  async getReviews(serviceVendorMapId: number, rating: number, options: ReviewPageOptions): Promise<Paginated<HelpyServiceReview>>
  async getReviews(serviceVendorMapId: number, rating = 0, options?: ReviewPageOptions) {
    const { data } = await this.request<unknown[] | Paginated<unknown>>('get-reviews-list', {
      method: 'POST', signal: options?.signal,
      form: {
        service_vendor_mapp_id: serviceVendorMapId, rating, page: options?.page,
        revieImageSize: '100_100', userImageSize: '100_100',
      },
    })
    if (!options && Array.isArray(data)) return publicReviews(data)
    if (options && data && !Array.isArray(data) && Array.isArray(data.data)) {
      const total = Number(data.total_records)
      const limit = Number(data.limit)
      const page = Number(data.page)
      if (Number.isSafeInteger(total) && total >= 0 && Number.isSafeInteger(limit) && limit > 0 && page === options.page) {
        return { data: publicReviews(data.data), total_records: total, limit, page }
      }
    }
    throw new Error('Unexpected review list response.')
  }

  async getVendorServices(vendorId: number, categoryId: number) {
    const values = { vendor_id: vendorId, category_id: categoryId }
    return (await this.request<HelpyService[]>('vendor-service-offered', {
      method: 'POST', query: values, form: values,
    })).data
  }

  async getVendorAvailability(vendorId: number, date: string, serviceVendorMapId?: number, signal?: AbortSignal) {
    const slots = (await this.request<HelpyAvailabilitySlot[]>('vendor-availability', {
      method: 'POST', signal, form: { vendor_id: vendorId, date, service_vendor_mapp_id: serviceVendorMapId },
    })).data
    if (!Array.isArray(slots)) throw new Error('Unexpected provider availability response.')
    return slots.filter(slot => slot && typeof slot === 'object').map(slot => ({
      ...slot,
      // Older responses use isAvailable=1 for a booked or elapsed slot.
      isAvailable: [false, 0, '0', true, 1, '1'].includes(slot.isAvailable) &&
        Number(slot.isAvailable) === (slot.isBooked == null ? 0 : 1) && Number(slot.isBooked) !== 1,
    }))
  }

  async getCheckoutAvailability(items: HelpyCheckoutItem[], date: string, branchId?: number, promoCodeId?: number, signal?: AbortSignal) {
    const { data } = await this.request<HelpyCheckoutQuote>('checkout-availability', {
      method: 'POST', signal,
      json: { services: items, date, vendor_branch_id: branchId, promo_code_id: promoCodeId },
    })
    return data
  }

  async getServiceBranches(serviceVendorMapId: number, signal?: AbortSignal) {
    try {
      const { data } = await this.request<{ branches: HelpyServiceBranch[] }>(`services/${serviceVendorMapId}/branches`, { signal })
      return data.branches
    } catch (cause) {
      if (cause instanceof HelpyApiError && cause.status === 404) return []
      throw cause
    }
  }

  async getStates() {
    return (await this.request<HelpyRegion[]>('get-state')).data
  }

  async getCities(stateId: number) {
    return (await this.request<HelpyCity[]>('get-city', { method: 'POST', form: { state_id: stateId } })).data
  }

  async getPolicy(signal?: AbortSignal) {
    return (await this.request<Record<string, string>>('policy', { authenticated: false, signal })).data
  }

  async sendCustomerSupport(input: { name: string; email: string; message: string }, signal?: AbortSignal) {
    if (!hasHelpyUserSession()) throw new Error('Sign in to contact Helpy support.')
    await this.request('contact-us', { method: 'POST', form: input, signal })
  }

  async getUserProfile({ accessToken, signal }: { accessToken?: string; signal?: AbortSignal } = {}) {
    if (accessToken !== undefined &&
      (!accessToken || !hasHelpyUserSession() || readToken() !== accessToken)) {
      throw new HelpyApiError('Sign in to see your profile.', 401)
    }
    const { data } = await this.request<Record<string, unknown>>('get-user-profile', { accessToken, signal })
    if (accessToken !== undefined && (!hasHelpyUserSession() || readToken() !== accessToken)) {
      throw new HelpyApiError('Sign in to see your profile.', 401)
    }
    return data
  }

  async getNotifications(accessToken: string, signal: AbortSignal) {
    const { data } = await this.request<unknown>('get-notification-history-list', { accessToken, signal })
    if (!Array.isArray(data)) throw new Error('Helpy returned an invalid notification list.')
    return data.filter((row): row is HelpyNotification => row !== null && typeof row === 'object' && !Array.isArray(row))
  }

  async markNotificationRead(accessToken: string, notificationId: string) {
    return (await this.request<unknown>('notification-mark-as-read', { method: 'POST', accessToken, form: { notification_history_id: notificationId } })).data
  }

  async markAllNotificationsRead(accessToken: string) {
    return (await this.request<unknown>('notification-mark-all-as-read', { method: 'POST', accessToken })).data
  }

  async getUnseenOrderCount() {
    return (await this.request<{ count: number }>('unseen-order-count')).data
  }

  async getBookings(status?: 0 | 1 | 2 | 3 | 4 | 5) {
    return (await this.request<unknown[]>('booking-list', {
      query: { status, serviceSetupImageSize: '375_240', userImageSize: '100_100' },
    })).data
  }

  async getBookingDetails(bookingId: string | number, signal?: AbortSignal) {
    return (await this.request<Record<string, unknown>[]>('get-booking-details', {
      signal,
      query: { booking_id: bookingId, serviceSetupImageSize: '375_240', userImageSize: '100_100' },
    })).data
  }

  async getBookingTracking(bookingId: string, signal?: AbortSignal) {
    const { data } = await this.request<HelpyBookingTracking>(`booking-tracking/${encodeURIComponent(bookingId)}`, { signal })
    if (String(data?.booking_id) !== bookingId || ![1, 2, 3].includes(data.booking_type_id)) throw new Error('Unexpected tracking response')
    return data
  }

  async getBookingDelivery(bookingId: string) {
    return (await this.request<{ url: string }>(`booking-tracking/${encodeURIComponent(bookingId)}/delivery-link`)).data
  }

  async bookingPreflight(serviceVendorMapId: number, paymentType: 'online' | 'tap' = 'online') {
    return (await this.request<HelpyBookingPreflight>('booking-preflight', {
      method: 'POST',
      form: { service_vendor_mapp_id: serviceVendorMapId, payment_type: paymentType },
    })).data
  }

  async createBooking(input: HelpyBookingInput) {
    if (!bookingSandboxEnabled() || !hasHelpyUserSession()) throw new Error('Booking writes require a signed-in sandbox session.')
    return (await this.request<Record<string, unknown>>('add-booking', {
      method: 'POST',
      form: input,
    })).data
  }

  async createTapPayment(input: { bookingId: string | number; firstName?: string; lastName?: string; email?: string; phone?: string }) {
    if (!bookingSandboxEnabled() || !hasHelpyUserSession()) throw new Error('Payment writes require a signed-in sandbox session.')
    return (await this.request<HelpyTapCheckout>('tap/create', {
      method: 'POST',
      form: {
        booking_id: input.bookingId,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        use_sdk_payment: 0,
      },
    })).data
  }

  async reserveSandboxBooking(input: SandboxBookingRequest, signal?: AbortSignal) {
    if (!bookingSandboxEnabled() || !hasHelpyUserSession()) throw new Error('Booking writes require a signed-in sandbox session.')
    return (await this.request<{ booking_id?: number | string }>('add-booking', {
      method: 'POST', json: { ...input }, signal,
    })).data
  }

  async prepareSandboxTap(bookingId: string, signal?: AbortSignal) {
    if (!bookingSandboxEnabled() || !hasHelpyUserSession()) throw new Error('Payment writes require a signed-in sandbox session.')
    return (await this.request<Record<string, unknown>>('tap/create', {
      method: 'POST', json: { booking_id: bookingId, use_sdk_payment: false }, signal,
    })).data
  }

  async reconcileSandboxTap(bookingId: string, chargeId: string, accessToken: string, signal: AbortSignal) {
    if (!bookingSandboxEnabled() || !hasHelpyUserSession() || readToken() !== accessToken ||
      !/^[1-9]\d*$/.test(bookingId) || !/^chg_[a-z\d_-]{1,124}$/i.test(chargeId)) {
      throw new Error('Payment writes require a signed-in sandbox session.')
    }
    await this.request('tap/reconcile-booking', {
      method: 'POST', accessToken, signal, json: { booking_id: bookingId, charge_id: chargeId },
    })
  }

  async getWalletHistory() {
    return (await this.request<unknown[]>('wallet-history')).data
  }

  async getAddresses() {
    return (await this.request<unknown[]>('get-addresses')).data
  }

  async getFavorites({ accessToken, signal, serviceSetupImageSize = '50_50' }: {
    accessToken?: string
    signal?: AbortSignal
    serviceSetupImageSize?: '50_50' | '375_240'
  } = {}): Promise<Record<string, unknown>[]> {
    const activeToken = hasHelpyUserSession() ? readToken() : null
    if (!activeToken || (accessToken !== undefined && accessToken !== activeToken)) {
      throw new HelpyApiError('Sign in to see your saved services.', 401)
    }
    const { data } = await this.request<unknown>('my-favorites', {
      accessToken: activeToken, signal, query: { serviceSetupImageSize },
    })
    if (!hasHelpyUserSession() || readToken() !== activeToken) {
      throw new HelpyApiError('Sign in to see your saved services.', 401)
    }
    if (!Array.isArray(data) || !data.every((row): row is Record<string, unknown> =>
      row !== null && typeof row === 'object' && !Array.isArray(row))) {
      throw new HelpyApiError('The saved services response is incomplete.', 502)
    }
    return data
  }

  async toggleFavoriteService({ accessToken, userId, serviceVendorMapId, providerId, signal }: {
    accessToken: string
    userId: number
    serviceVendorMapId: number
    providerId: number
    signal?: AbortSignal
  }): Promise<void> {
    if (!accessToken || !hasHelpyUserSession() || readToken() !== accessToken) {
      throw new HelpyApiError('Sign in to update your saved services.', 401)
    }
    if (![userId, serviceVendorMapId, providerId].every(id => Number.isSafeInteger(id) && id > 0)) {
      throw new HelpyApiError('This service is unavailable.', 422)
    }
    // A timeout does not tell us whether the server flipped membership.
    await this.request('favorites-add-remove', {
      method: 'POST', accessToken, signal,
      form: { user_id: userId, service_vendor_mapp_id: serviceVendorMapId, provider_id: providerId },
    })
  }

  async updateUserProfile(input: HelpyProfileUpdate) {
    const accessToken = hasHelpyUserSession() ? readToken() : null
    if (!accessToken) throw new HelpyApiError('Sign in to update your profile.', 401)
    if (input.photo && !validHelpyProfilePhoto(input.photo)) throw new HelpyApiError('Choose a JPG or PNG photo up to 2 MB.', 422)
    return (await this.request<Record<string, unknown>>('update-user-profile', {
      method: 'POST', accessToken,
      multipart: {
        name: input.name,
        name_ar: input.nameAr,
        email: input.email,
        phone_number: input.phoneNumber,
        about_me: input.aboutMe || '',
        profile_photo: input.photo && new File([input.photo], input.photo.type === 'image/png' ? 'profile.png' : 'profile.jpg', { type: input.photo.type }),
      },
    })).data
  }

  async updateCustomerLanguage(language: CustomerLanguage, accessToken: string) {
    if (!hasHelpyUserSession() || readToken() !== accessToken) {
      throw new HelpyApiError('Sign in to change your account language.', 401)
    }
    await this.request('user-language', { method: 'POST', form: { language }, accessToken })
  }

  async storeAddress(input: HelpyAddressInput) {
    const addressType = input.addressType ?? (/^home$/i.test(input.title.trim()) ? 1 : /^(work|office)$/i.test(input.title.trim()) ? 2 : 3)
    return (await this.request<Record<string, unknown>>('store-address', {
      method: 'POST',
      multipart: {
        user_address_id: input.id,
        address_type: addressType,
        address: input.address,
        address_ar: input.arabic?.address ?? '',
        country_id: input.countryId ?? 179,
        state_id: input.stateId,
        city_id: input.cityId,
        flat_or_building: input.buildingNumber,
        flat_or_building_ar: input.arabic?.building ?? '',
        postal_code: input.zone,
        locality_or_street: input.street,
        locality_or_street_ar: input.arabic?.street ?? '',
        landmark: input.landmark || '',
        landmark_ar: input.arabic?.landmark ?? '',
        latitude: input.latitude,
        latitute: input.latitude,
        longitude: input.longitude,
        is_default: input.isDefault ? 1 : 0,
      },
    })).data
  }

  async deleteAddress(id: string) {
    return (await this.request<unknown>(`delete-address/${encodeURIComponent(id)}`, { method: 'DELETE' })).data
  }

  async requestAccountDeletion(input: { email: string; reason?: string }) {
    return (await this.request<{ email: string }>('account-deletion-requests', {
      method: 'POST',
      authenticated: false,
      form: {
        email: input.email.trim().toLowerCase(),
        reason: input.reason?.trim() || '',
        confirm: 1,
      },
    })).data
  }

  async confirmAccountDeletion(token: string) {
    return (await this.request<{ verified_at: string }>('account-deletion-requests/confirm', {
      method: 'POST',
      authenticated: false,
      form: { token: token.trim() },
    })).data
  }
}

export const helpyApi = new HelpyApiClient()
