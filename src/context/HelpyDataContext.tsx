import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getHelpyAccessToken, HelpyApiError, helpyApi, hasHelpyUserSession, helpyNotificationId, type HelpyAddressInput, type HelpyBanner, type HelpyCategory, type HelpyNotification, type HelpyProvider, type HelpyService } from '../api/helpy'
import { useNav } from './NavContext'
import type { HelpyProfileUpdate } from '../api/helpy'
import { getCustomerLanguage, useCustomerLanguage, type CustomerLanguage } from '../lib/customerLanguage'
import { desktopDiscoveryText, localizedCatalogField } from '../lib/desktopDiscoveryText'
import {
  catalogPointKey, dohaLocation, getCatalogRequestPoint, readCatalogPreference, resolveCatalogLocation,
  saveCatalogPreference, setCatalogRequestPoint, type CatalogLocation, type CatalogPreference,
} from '../lib/catalogLocation'

const pick = (value: Record<string, unknown>, ...keys: string[]) => keys.map(key => value[key]).find(item => item !== null && item !== undefined && item !== '')
const text = (value: unknown, fallback = '') => value === null || value === undefined ? fallback : String(value)
const number = (value: unknown, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback
const cleanText = (value: unknown) => text(value).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

export type LiveCategory = { id: number; name: string; image: string; count: number }
export type LiveBanner = { id: number; name: string; image: string; serviceId: number; targetType: string; targetId: number; redirectUrl?: string; raw: Record<string, unknown> }
export type LiveService = {
  id: string; serviceVendorMapId: number; serviceId: number; categoryId: number; vendorId: number
  bookingTypeId?: 1 | 2 | 3
  name: string; provider: string; category: string; price: number; rating: number; reviews: number
  image: string; description: string; duration: string; raw: Record<string, unknown>
}
export type LiveProvider = { id: number; name: string; image: string; rating: number; service?: LiveService; raw: Record<string, unknown> }
export type LiveDeal = { promoCodeId: number; originalPrice: number; price: number; service: LiveService; variesByBranch: boolean; branchId?: number }
export type LiveBusiness = { id: number; name: string; image: string; rating: number; about: string; services: LiveService[]; raw: Record<string, unknown> }
export type LiveProfile = { name: string; email: string; phone: string; about: string; image: string; memberSince: string; wallet: number | null; raw: Record<string, unknown> }
export type LiveAddress = { id: string; title: string; address: string; stateId: number; cityId: number; raw: Record<string, unknown> }
export type BookingState = 'confirmed' | 'requested' | 'completed' | 'cancelled' | 'declined' | 'expired' | 'in-progress' | 'awaiting-payment' | 'payment-failed' | 'other'
export type LiveBooking = {
  id: string; reference: string; service: string; provider: string; providerId: number
  date: string; time: string; appointmentStart: string; price: number; status: string; state: BookingState
  image: string; address: string; branchName: string
  totalMinor?: number
  services: Array<{ serviceId: number; name: string; quantity: number; image: string; totalMinor?: number }>
  raw: Record<string, unknown>
}

const categoryArtwork: Record<string, string> = {
  'home services': 'home-services', 'health care': 'health-care', healthcare: 'health-care',
  education: 'education', digital: 'digital', 'market place': 'marketplace', marketplace: 'marketplace',
  'car services': 'car-services', 'pet services': 'pet-services', pets: 'pet-services',
  mandoob: 'mandoob', deliveries: 'mandoob', laundry: 'laundry', 'salon & spa': 'salon-and-spa',
  'salon and spa': 'salon-and-spa',
}

function catalogImage(value: unknown): string {
  if (Array.isArray(value)) return value.map(catalogImage).find(Boolean) || ''
  if (value && typeof value === 'object') return catalogImage(pick(value as Record<string, unknown>, 'url', 'image_url', 'image', 'path'))
  if (typeof value !== 'string') return ''
  const url = value.trim()
  if (!/^https?:\/\/[^/?#]+\/[^?#]+/i.test(url) || /\/(?:default[-_]?image|deafult_user|default_user|placeholder|no[-_]?image)\./i.test(url)) return ''
  return url
}

function setupImages(row: Record<string, unknown>) {
  const photos = [catalogImage(row.all_service_images), catalogImage(row.all_service_images_small)]
  for (const [images, filenames] of [[row.all_service_images, row.service_image], [row.all_service_images_small, row.service_image_small]]) {
    if (!Array.isArray(images) || typeof filenames !== 'string') continue
    filenames.split(',').forEach((value, index) => {
      const name = value.trim()
      const origin = typeof images[index] === 'string' && images[index].match(/^(https?:\/\/[^/?#]+)\/?$/i)
      if (origin && /^[\w.-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(name)) photos.push(`${origin[1]}/service_setup/main/${encodeURIComponent(name)}`)
    })
  }
  return photos.find(Boolean) || ''
}

function mapCategory(item: HelpyCategory, locale: CustomerLanguage): LiveCategory {
  const raw = item as Record<string, unknown>
  const id = number(pick(raw, 'category_id', 'id'))
  const name = localizedCatalogField(raw, 'name', locale) || desktopDiscoveryText(locale, 'Category')
  const key = localizedCatalogField(raw, 'name', 'en').toLowerCase().replace(/\s+/g, ' ')
  const artwork = Object.prototype.hasOwnProperty.call(categoryArtwork, key) ? categoryArtwork[key] : ''
  return { id, name, image: artwork ? `/assets/customer-app/categories/${artwork}.png` : catalogImage(pick(raw, 'category_image_url', 'category_image')), count: number(pick(raw, 'service_count', 'services_count', 'total_services')) }
}

function isGiveawayHomepageBanner(banner: LiveBanner) {
  if (banner.targetType !== 'url' || banner.targetId !== 0 || banner.serviceId !== 0 || !banner.redirectUrl) return false
  const name = localizedCatalogField(banner.raw, 'name', 'en') || banner.name
  if (name.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ') !== 'helpy giveaway campaign') return false
  try {
    const url = new URL(banner.redirectUrl)
    return (url.origin === 'https://www.helpy.qa' || url.origin === 'https://helpy.qa') && url.href === url.origin + '/'
  } catch {
    return false
  }
}

function mapBanner(item: HelpyBanner, locale: CustomerLanguage): LiveBanner {
  const raw = item as Record<string, unknown>
  const image = (locale === 'ar' ? catalogImage(raw.banner_images_ar) : '') || catalogImage(pick(raw, 'banner_images', 'image_url', 'image'))
  const banner = {
    id: number(item.banner_id),
    name: localizedCatalogField(raw, 'name', locale) || desktopDiscoveryText(locale, 'Featured service'),
    image,
    serviceId: number(item.service_id),
    targetType: text(item.target_type),
    targetId: number(item.target_id),
    redirectUrl: typeof raw.redirect_url === 'string' ? raw.redirect_url : undefined,
    raw,
  }
  if (banner.targetType === 'giveaway' || isGiveawayHomepageBanner(banner)) {
    return { ...banner, targetType: 'giveaway', image: '/assets/customer-app/helpy-giveaway-raf-00134547.jpg' }
  }
  return banner
}

export function mapService(raw: Record<string, unknown>, categories: LiveCategory[] = [], locale: CustomerLanguage = getCustomerLanguage()): LiveService {
  const category = raw.category && typeof raw.category === 'object' ? raw.category as Record<string, unknown> : {}
  const vendor = raw.vendor && typeof raw.vendor === 'object' ? raw.vendor as Record<string, unknown> : {}
  const creator = raw.created_by && typeof raw.created_by === 'object' ? raw.created_by as Record<string, unknown> : {}
  const nestedService = raw.service && typeof raw.service === 'object' ? raw.service as Record<string, unknown> : {}
  const bookingType = raw.booking_type && typeof raw.booking_type === 'object' ? raw.booking_type as Record<string, unknown> : {}
  const bookingTypeId = number(raw.booking_type_id ?? bookingType.booking_type_id)
  const id = number(pick(raw, 'service_vendor_mapp_id', 'id'))
  const categoryId = number(pick(raw, 'category_id', 'service_category_id'))
  const image = catalogImage(pick(raw, 'service_image_url', 'service_setup_image_url', 'image_url', 'image')) || setupImages(raw) || catalogImage(pick(nestedService, 'service_image_url', 'image_url', 'image'))
  return {
    id: String(id || pick(raw, 'service_id', 'name') || crypto.randomUUID()),
    serviceVendorMapId: id,
    serviceId: number(pick(raw, 'service_id')),
    categoryId,
    vendorId: number(pick(raw, 'vendor_id', 'user_id', 'service_vendor_id') || pick(creator, 'id') || pick(vendor, 'id') || (typeof raw.created_by !== 'object' ? raw.created_by : undefined)),
    bookingTypeId: bookingTypeId === 1 || bookingTypeId === 2 || bookingTypeId === 3 ? bookingTypeId : undefined,
    name: localizedCatalogField(raw, 'name', locale) || localizedCatalogField(raw, 'service_name', locale) || desktopDiscoveryText(locale, 'Unnamed service'),
    provider: localizedCatalogField(creator, 'name', locale) || localizedCatalogField(vendor, 'name', locale) ||
      localizedCatalogField(raw, 'created_by_name', locale) || localizedCatalogField(raw, 'vendor_name', locale) ||
      localizedCatalogField(raw, 'provider_name', locale) || desktopDiscoveryText(locale, 'Service provider'),
    category: categories.find(value => value.id === categoryId)?.name || localizedCatalogField(category, 'name', locale) || desktopDiscoveryText(locale, 'Services'),
    price: number(pick(raw, 'price', 'service_price', 'amount')),
    rating: number(pick(raw, 'rating', 'rateing', 'average_rating')),
    reviews: number(pick(raw, 'review_count', 'reviews_count', 'total_reviews')),
    image,
    description: cleanText(localizedCatalogField(raw, 'description', locale) || localizedCatalogField(raw, 'service_description', locale)),
    duration: localizedCatalogField(raw, 'duration_text', locale) || text(pick(raw, 'duration_unit_text', 'service_duration', 'duration')),
    raw,
  }
}

export function groupBusinesses(services: LiveService[], locale: CustomerLanguage = getCustomerLanguage()): LiveBusiness[] {
  const grouped = new Map<number, LiveBusiness>()
  for (const service of services) {
    if (!service.vendorId || !service.serviceVendorMapId) continue
    const creator = service.raw.created_by && typeof service.raw.created_by === 'object' ? service.raw.created_by as Record<string, unknown> : {}
    const vendor = service.raw.vendor && typeof service.raw.vendor === 'object' ? service.raw.vendor as Record<string, unknown> : {}
    const image = catalogImage(pick(creator, 'vendor_profile_image_url', 'user_profile_image_url', 'profile_photo')) ||
      catalogImage(pick(vendor, 'vendor_profile_image_url', 'user_profile_image_url', 'profile_photo'))
    const current = grouped.get(service.vendorId)
    if (current) {
      current.services.push(service)
      current.image ||= image
      continue
    }
    grouped.set(service.vendorId, {
      id: service.vendorId,
      name: service.provider,
      image,
      rating: number(pick(creator, 'rateing', 'rating', 'average_rating'), service.rating),
      about: cleanText(localizedCatalogField(creator, 'about_me', locale) || localizedCatalogField(vendor, 'about_me', locale)),
      services: [service],
      raw: Object.keys(creator).length ? creator : vendor,
    })
  }
  return [...grouped.values()].sort((a, b) => b.services.length - a.services.length || b.rating - a.rating || a.name.localeCompare(b.name, locale) || a.id - b.id)
}

function mapProvider(item: HelpyProvider, categories: LiveCategory[], locale: CustomerLanguage): LiveProvider {
  const raw = item as Record<string, unknown>
  const setup = Array.isArray(item.service_setup) ? item.service_setup[0] : item.service_setup
  const mapped = setup && typeof setup === 'object' ? mapService(setup as HelpyService, categories, locale) : undefined
  const name = localizedCatalogField(raw, 'name', locale) || desktopDiscoveryText(locale, 'Service provider')
  const service = mapped ? { ...mapped, vendorId: number(pick(raw, 'id', 'vendor_id')), provider: name, image: mapped.image || text((setup as Record<string, unknown>).service_image_url) } : undefined
  return { id: number(pick(raw, 'id', 'vendor_id')), name, image: text(pick(raw, 'vendor_profile_image_url', 'user_profile_image_url', 'profile_photo')), rating: number(pick(raw, 'rateing', 'rating')), service, raw }
}

function mapAddress(value: unknown): LiveAddress {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const addressType = number(raw.address_type)
  const backendLabel = addressType === 1 ? 'Home' : addressType === 2 ? 'Work' : addressType === 3 ? 'Other' : ''
  const title = ['address_type_text', 'address_type_english', 'label', 'title', 'name']
    .map(key => text(raw[key]).trim())
    .find(candidate => candidate && !/^\d+$/.test(candidate)) || backendLabel || 'Saved address'
  return { id: text(pick(raw, 'user_address_id', 'id', 'address_id'), crypto.randomUUID()), title, address: text(pick(raw, 'full_address_english', 'full_address', 'address_english', 'address_en', 'address', 'street_address')), stateId: number(pick(raw, 'state_id')), cityId: number(pick(raw, 'city_id')), raw }
}

const bookingStates: Record<BookingState, string> = {
  confirmed: 'Confirmed', requested: 'Awaiting response', completed: 'Completed', cancelled: 'Cancelled',
  declined: 'Declined', expired: 'Expired', 'in-progress': 'In progress', 'awaiting-payment': 'Awaiting payment',
  'payment-failed': 'Payment failed', other: 'Booking',
}

function bookingState(raw: Record<string, unknown>, label: string, paymentStatus: unknown): BookingState {
  const code = String(raw.booking_status ?? '')
  const acceptance = String(raw.vendor_acceptance ?? '').toLowerCase()
  if (code === '2' || /^(booking )?completed$/.test(label)) return 'completed'
  if (acceptance === 'expired' || label.includes('expired')) return 'expired'
  if (acceptance === 'declined') return 'declined'
  if (code === '3' || /^(booking )?cancel+ed$/.test(label)) return 'cancelled'
  if (code === '4' && ['failed', 'فشل'].includes(String(paymentStatus).trim().toLowerCase())) return 'payment-failed'
  if (code === '4' || /declined|rejected/.test(label)) return 'declined'
  if (code === '5' || label === 'awaiting payment') return 'awaiting-payment'
  if (code === '1' || label === 'in progress') return 'in-progress'
  if (acceptance === 'requested' || /awaiting response|booking requested/.test(label)) return 'requested'
  if (code === '0' || ['accepted', 'confirmed'].includes(acceptance) || /^(booking )?confirmed$|^upcoming$/.test(label)) return 'confirmed'
  return 'other'
}

function bookingAmountMinor(value: unknown) {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined
  const decimal = String(value).trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(decimal)) return undefined
  const [units, fraction = ''] = decimal.split('.')
  const minor = Number(units + fraction.padEnd(2, '0'))
  return Number.isSafeInteger(minor) ? minor : undefined
}

export function mapBooking(value: unknown, status = 'Booking'): LiveBooking {
  const locale = getCustomerLanguage()
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const bookingItems: Record<string, unknown>[] = Array.isArray(raw.booking_items)
    ? raw.booking_items.map(item => item && typeof item === 'object' && !Array.isArray(item) ? item : {})
    : []
  const firstItem = bookingItems[0] ?? {}
  const objectAt = (...keys: string[]) => { const found = pick(raw, ...keys); return found && typeof found === 'object' ? found as Record<string, unknown> : {} }
  const nestedSetup = firstItem.service_setup && typeof firstItem.service_setup === 'object' ? firstItem.service_setup as Record<string, unknown> : {}
  const setup = Object.keys(nestedSetup).length ? nestedSetup : objectAt('service_setup', 'service_vendor_map', 'service_vendor_mapp', 'service_details')
  const nestedService = firstItem.service_details && typeof firstItem.service_details === 'object' ? firstItem.service_details as Record<string, unknown> : {}
  const service = Object.keys(nestedService).length ? nestedService : (Object.keys(objectAt('service')).length ? objectAt('service') : (setup.service && typeof setup.service === 'object' ? setup.service as Record<string, unknown> : setup))
  const nestedVendor = setup.created_by && typeof setup.created_by === 'object' ? setup.created_by as Record<string, unknown> : {}
  const vendor = Object.keys(nestedVendor).length ? nestedVendor : objectAt('vendor', 'provider', 'created_by')
  const info = objectAt('booking_detail')
  const savedAddress = info.user_address && typeof info.user_address === 'object' ? info.user_address as Record<string, unknown> : {}
  const address = objectAt('booking_address', 'address_data')
  const vendorSnapshot = objectAt('vendor_snapshot')
  const payment = objectAt('payment', 'payment_details')
  const state = bookingState(raw, text(pick(raw, 'booking_status_label', 'booking_status_lable', 'status_text', 'booking_status_text', 'order_status_text'), status).trim().toLowerCase(),
    pick(raw, 'payment_status') ?? payment.payment_status)
  const id = text(pick(raw, 'booking_id', 'id', 'order_id'))
  const appointmentStart = text(pick(raw, 'booking_local_date_time', 'booking_date_time'))
  const appointmentEnd = text(pick(raw, 'booking_local_end_datetime', 'booking_end_datetime'))
  const startTime = appointmentStart.match(/[ T](\d{2}:\d{2})/)?.[1]
  const endTime = appointmentEnd.match(/[ T](\d{2}:\d{2})/)?.[1]
  const bookingTotal = pick(raw, 'final_price', 'total_amount', 'payable_amount', 'total_price', 'price', 'amount')
  const firstItemTotal = pick(firstItem, 'final_price', 'total_price')
  const totalMinor = bookingAmountMinor(bookingTotal ?? (bookingItems.length === 1 ? firstItemTotal : undefined))
  const lineTotals = bookingItems.map(item => bookingAmountMinor(item.final_price))
  // Older records may put the entire appointment price on each service line.
  const verifiedLineTotals = totalMinor !== undefined && lineTotals.every((amount): amount is number => amount !== undefined) &&
    lineTotals.reduce((sum, amount) => sum + amount, 0) === totalMinor
  const services = bookingItems.map((item, index) => {
    const detail = item.service_setup && typeof item.service_setup === 'object' ? item.service_setup as Record<string, unknown> : {}
    return {
      serviceId: number(item.service_vendor_mapp_id || detail.service_vendor_mapp_id),
      name: (locale === 'ar' ? text(pick(item, 'service_name_ar', 'name_ar') || detail.name_ar) : '') ||
        localizedCatalogField(item, 'service_name', locale) || localizedCatalogField(item, 'name', locale) ||
        localizedCatalogField(detail, 'name', locale) || 'Booked service',
      quantity: number(item.quantity, 1) || 1,
      image: catalogImage(pick(detail, 'service_image_url', 'service_setup_image_url')) || setupImages(detail),
      totalMinor: verifiedLineTotals ? lineTotals[index] : bookingItems.length === 1 ? totalMinor : undefined,
    }
  })
  return {
    id, reference: text(raw.unique_booking_id, '#' + id),
    service: (services[0]?.name !== 'Booked service' && services[0]?.name) ||
      localizedCatalogField(raw, 'service_name', locale) || localizedCatalogField(service, 'name', locale) ||
      localizedCatalogField(service, 'service_name', locale) || localizedCatalogField(setup, 'name', locale) || 'Booked service',
    provider: (locale === 'ar' ? text(pick(firstItem, 'provider_name_ar', 'vendor_name_ar') || pick(raw, 'vendor_name_ar', 'provider_name_ar') || vendor.name_ar) : '') ||
      localizedCatalogField(firstItem, 'provider_name', locale) || localizedCatalogField(firstItem, 'vendor_name', locale) ||
      localizedCatalogField(raw, 'vendor_name', locale) || localizedCatalogField(raw, 'provider_name', locale) ||
      localizedCatalogField(raw, 'created_by_name', locale) || localizedCatalogField(vendor, 'name', locale) || 'Service provider',
    providerId: number(pick(raw, 'provider_id') || firstItem.provider_id || vendor.id),
    appointmentStart, services,
    date: appointmentStart.slice(0, 10) || text(pick(raw, 'selected_date', 'booking_date', 'date', 'service_date', 'scheduled_date')),
    time: startTime ? (endTime ? startTime + ' – ' + endTime : startTime) : text(pick(raw, 'selected_time', 'booking_time', 'time', 'slot', 'booking_slot')),
    price: number(bookingTotal ?? firstItemTotal ?? pick(payment, 'total_amount', 'amount')),
    totalMinor,
    status: state === 'other' ? text(pick(raw, 'booking_status_label', 'status_text'), status) : bookingStates[state],
    state,
    image: services[0]?.image || catalogImage(pick(raw, 'service_image', 'service_setup_image_url', 'image_url')),
    address: (locale === 'ar' ? text(raw.booking_branch_address_ar) : '') || localizedCatalogField(vendorSnapshot, 'address', locale) ||
      localizedCatalogField(raw, 'user_address', locale) || localizedCatalogField(raw, 'service_address', locale) ||
      localizedCatalogField(raw, 'address', locale) || localizedCatalogField(savedAddress, 'full_address', locale) ||
      localizedCatalogField(savedAddress, 'address', locale) || localizedCatalogField(address, 'address', locale) ||
      localizedCatalogField(address, 'full_address', locale),
    branchName: localizedCatalogField(raw, 'booking_branch_name', locale),
    raw,
  }
}

type NotificationState = {
  token: string | null
  rows: HelpyNotification[]
  loading: boolean
  error: boolean
}

type DataContext = {
  loading: boolean; accountLoading: boolean; bookingError: string; error: string; directoryError: boolean; dealsError: boolean; banners: LiveBanner[]; categories: LiveCategory[]; services: LiveService[]; featured: LiveService[]; deals: LiveDeal[]; providers: LiveProvider[]; businesses: LiveBusiness[]
  profile: LiveProfile | null; addresses: LiveAddress[]; addressError: string; bookings: LiveBooking[]; walletHistory: unknown[]; walletHistoryError: boolean
  notifications: HelpyNotification[]; notificationsLoading: boolean; notificationsError: boolean
  catalogLocation: CatalogLocation; catalogLocationKey: string; catalogAddresses: LiveAddress[]
  chooseCatalogLocation: (preference: CatalogPreference) => void
  refreshCatalog: () => Promise<void>; refreshAccount: () => Promise<void>
  refreshNotifications: () => Promise<void>
  markNotificationsRead: (id?: string) => Promise<void>
  updateProfile: (input: HelpyProfileUpdate) => Promise<void>
  addAddress: (input: HelpyAddressInput) => Promise<void>
}

const Context = createContext<DataContext>(null as never)
const emptyAddresses: LiveAddress[] = []

export function HelpyDataProvider({ children, catalogLocationEnabled = false }: { children: ReactNode; catalogLocationEnabled?: boolean }) {
  const { sessionRevision } = useNav()
  const locale = useCustomerLanguage()
  const [loading, setLoading] = useState(true)
  const [accountLoading, setAccountLoading] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [error, setError] = useState('')
  const [directoryError, setDirectoryError] = useState(false)
  const [dealsError, setDealsError] = useState(false)
  const [banners, setBanners] = useState<LiveBanner[]>([])
  const [categories, setCategories] = useState<LiveCategory[]>([])
  const [services, setServices] = useState<LiveService[]>([])
  const [featured, setFeatured] = useState<LiveService[]>([])
  const [deals, setDeals] = useState<LiveDeal[]>([])
  const [providers, setProviders] = useState<LiveProvider[]>([])
  const [profile, setProfile] = useState<LiveProfile | null>(null)
  const [addresses, setAddresses] = useState<LiveAddress[]>([])
  const [addressError, setAddressError] = useState('')
  const [bookings, setBookings] = useState<LiveBooking[]>([])
  const [walletHistory, setWalletHistory] = useState<unknown[]>([])
  const [walletHistoryError, setWalletHistoryError] = useState(false)
  const [notificationState, setNotificationState] = useState<NotificationState>({ token: null, rows: [], loading: false, error: false })
  const notificationRead = useRef<{ token: string; locale: CustomerLanguage; controller: AbortController; promise: Promise<void> }>()
  const loadedAccountToken = useRef<string | null>(null)
  const [locationChoice, setLocationChoice] = useState<{ sessionRevision: number; preference: CatalogPreference }>()
  const catalogSession = catalogLocationEnabled && hasHelpyUserSession() ? getHelpyAccessToken() : null
  const catalogAddresses = catalogSession && catalogSession === loadedAccountToken.current ? addresses : emptyAddresses
  const accountId = catalogSession && catalogSession === loadedAccountToken.current && profile
    ? text(pick(profile.raw, 'id', 'user_id')) || undefined : undefined
  const storedPreference = useMemo(() => readCatalogPreference(accountId), [accountId])
  const activePreference = locationChoice?.sessionRevision === sessionRevision ? locationChoice.preference : storedPreference
  const catalogLocation = useMemo(
    () => catalogLocationEnabled ? resolveCatalogLocation(activePreference, catalogAddresses) : dohaLocation,
    [activePreference, catalogAddresses, catalogLocationEnabled],
  )
  // Current browser location only drives client-side distances. Reuse a
  // service location already supplied by Helpy, or Doha, for API requests.
  const catalogRequestPoint = catalogLocation.kind === 'saved' ? catalogLocation.point : dohaLocation.point
  const catalogLocationKey = catalogPointKey(catalogRequestPoint)

  const chooseCatalogLocation = useCallback((preference: CatalogPreference) => {
    setLocationChoice({ sessionRevision, preference })
    saveCatalogPreference(accountId, preference)
  }, [accountId, sessionRevision])

  useLayoutEffect(() => {
    if (!catalogLocationEnabled) return
    setCatalogRequestPoint(catalogRequestPoint, catalogSession)
    return () => setCatalogRequestPoint(dohaLocation.point, null)
  }, [catalogRequestPoint, catalogLocationEnabled, catalogSession])

  const businesses = useMemo(() => groupBusinesses(services, locale), [services, locale])
  const catalogRequest = useRef<{ key: string; promise: Promise<void>; controller: AbortController } | null>(null)
  const catalogLocale = useRef(locale)
  const catalogPoint = useRef(catalogLocationKey)
  const catalogGeneration = useRef(0)

  const refreshCatalog = useCallback(() => {
    const key = locale + ':' + catalogLocationKey
    if (catalogRequest.current?.key === key) return catalogRequest.current.promise
    catalogRequest.current?.controller.abort()
    const controller = new AbortController()
    const generation = ++catalogGeneration.current
    const current = () => catalogGeneration.current === generation && getCustomerLanguage() === locale
      && catalogPointKey(getCatalogRequestPoint(hasHelpyUserSession() ? getHelpyAccessToken() : null)) === catalogLocationKey
    if (catalogLocale.current !== locale) {
      catalogLocale.current = locale
      setCategories([]); setBanners([]); setFeatured([]); setProviders([]); setServices([]); setDeals([])
      setDirectoryError(false)
      setDealsError(false)
    }
    if (catalogPoint.current !== catalogLocationKey) {
      catalogPoint.current = catalogLocationKey
      setFeatured([]); setProviders([]); setServices([]); setDeals([])
      setDirectoryError(false)
      setDealsError(false)
    }
    setLoading(true)
    setError('')
    const load = async () => {
      const categoriesRequest = helpyApi.getCategories().then(rows => {
        const mapped = rows.map(row => mapCategory(row, locale)).filter(category => category.id > 0)
        if (current()) setCategories(mapped)
        return mapped
      })
      const categoriesForMapping = categoriesRequest.catch(() => [])
      const [dealResult, directoryResult, ...otherResults] = await Promise.allSettled([
        helpyApi.getHomeDeals(controller.signal).then(async rows => {
          const categories = await categoriesForMapping
          if (!current()) return
          setDeals(rows.flatMap(row => {
            if (!row.service || typeof row.service !== 'object') return []
            const service = mapService(row.service as Record<string, unknown>, categories, locale)
            const promoCodeId = number(row.promo_code_id)
            const originalPrice = number(pick(row, 'original_price', 'total_price'))
            const price = number(row.final_price)
            if (!service.vendorId || !service.serviceVendorMapId || !Number.isSafeInteger(promoCodeId) || promoCodeId <= 0 || price <= 0 || price >= originalPrice) return []
            return [{ service, promoCodeId, originalPrice, price, variesByBranch: row.varies_by_branch === true, branchId: number(row.vendor_branch_id) || undefined }]
          }))
        }),
        helpyApi.getProviderDirectory(undefined, controller.signal).then(async rows => {
          const categories = await categoriesForMapping
          if (current()) setServices(rows.map(row => mapService(row, categories, locale)))
        }),
        categoriesRequest,
        helpyApi.getBanners(true).then(rows => {
          if (current()) setBanners(rows.map(row => mapBanner(row, locale)).filter(banner => Boolean(banner.image)))
        }),
        helpyApi.getFeaturedServices(0, controller.signal).then(async rows => {
          const categories = await categoriesForMapping
          if (current()) setFeatured(rows.map(row => mapService(row, categories, locale)))
        }),
        helpyApi.getTopProviders(controller.signal).then(async rows => {
          const categories = await categoriesForMapping
          if (current()) setProviders(rows.map(row => mapProvider(row, categories, locale)))
        }),
      ])
      if (!current()) return
      setDirectoryError(directoryResult.status === 'rejected')
      setDealsError(dealResult.status === 'rejected')
      if ([dealResult, directoryResult, ...otherResults].some(result => result.status === 'rejected')) {
        setError(desktopDiscoveryText(locale, 'Some catalog information couldn’t load.'))
      }
    }
    const promise = load().catch(() => {
      if (!current()) return
      setError(desktopDiscoveryText(locale, 'Some catalog information couldn’t load.'))
      setDirectoryError(true)
      setDealsError(true)
    }).finally(() => {
      if (catalogGeneration.current !== generation) return
      catalogRequest.current = null
      if (current()) setLoading(false)
    })
    catalogRequest.current = { key, promise, controller }
    return promise
  }, [catalogLocationKey, locale])

  const refreshNotifications = useCallback((replace = false) => {
    const token = hasHelpyUserSession() ? getHelpyAccessToken() : null
    const language = getCustomerLanguage()
    const previousRead = notificationRead.current
    if (!replace && previousRead?.token === token && previousRead.locale === language && !previousRead.controller.signal.aborted) {
      return previousRead.promise
    }
    previousRead?.controller.abort()
    if (!token) {
      notificationRead.current = undefined
      setNotificationState(previous => previous.token === null ? previous : { token: null, rows: [], loading: false, error: false })
      return Promise.resolve()
    }

    const controller = new AbortController()
    const isCurrent = () => notificationRead.current?.controller === controller
      && !controller.signal.aborted && getHelpyAccessToken() === token && getCustomerLanguage() === language
    const timeout = setTimeout(() => {
      if (isCurrent()) setNotificationState(previous => ({ ...previous, loading: false, error: true }))
      controller.abort()
    }, 15_000)

    setNotificationState(previous => ({
      token, rows: previous.token === token ? previous.rows : [], loading: true, error: false,
    }))
    const promise = helpyApi.getNotifications(token, controller.signal).then(rows => {
      if (isCurrent()) setNotificationState({ token, rows, loading: false, error: false })
    }).catch(() => {
      if (isCurrent()) setNotificationState(previous => ({ ...previous, loading: false, error: true }))
    }).finally(() => {
      clearTimeout(timeout)
      if (notificationRead.current?.controller === controller) notificationRead.current = undefined
    })
    notificationRead.current = { token, locale: language, controller, promise }
    return promise
  }, [])

  const markNotificationsRead = useCallback(async (id?: string) => {
    const token = hasHelpyUserSession() ? getHelpyAccessToken() : null
    if (!token) return
    const opened = id === undefined && notificationState.token === token
      ? new Set(notificationState.rows.map(helpyNotificationId)) : new Set([id])
    if (id === undefined) await helpyApi.markAllNotificationsRead(token)
    else await helpyApi.markNotificationRead(token, id)
    if (getHelpyAccessToken() !== token || !hasHelpyUserSession()) return
    setNotificationState(previous => previous.token === token ? {
      ...previous,
      rows: previous.rows.map(row => opened.has(helpyNotificationId(row)) ? { ...row, is_read: 1 } : row),
    } : previous)
    await refreshNotifications(true)
  }, [notificationState.rows, notificationState.token, refreshNotifications])

  const accountRequestId = useRef(0)
  const refreshAccount = useCallback(async () => {
    const requestId = ++accountRequestId.current
    const sessionToken = hasHelpyUserSession() ? getHelpyAccessToken() : null
    if (loadedAccountToken.current !== sessionToken) {
      loadedAccountToken.current = sessionToken
      setProfile(null); setAddresses([]); setBookings([]); setWalletHistory([])
    }
    setAccountLoading(Boolean(sessionToken))
    setBookingError('')
    setAddressError('')
    setWalletHistoryError(false)
    if (!sessionToken) return
    try {
      const profileRequest = helpyApi.getUserProfile().catch(cause => {
        if (cause instanceof HelpyApiError && cause.status === 401 && getHelpyAccessToken() === sessionToken) helpyApi.clearSession()
        throw cause
      })
      const [profileRow, addressRows, bookingRows, walletRows] = await Promise.allSettled([
        profileRequest, helpyApi.getAddresses(), helpyApi.getBookings(), helpyApi.getWalletHistory(),
      ])
      if (requestId !== accountRequestId.current || getHelpyAccessToken() !== sessionToken || !hasHelpyUserSession()) return
      if (profileRow.status === 'fulfilled') {
        const profileRaw = profileRow.value
        const wallet = profileRaw.wallet && typeof profileRaw.wallet === 'object' ? profileRaw.wallet as Record<string, unknown> : {}
        const balance = pick(wallet, 'balance', 'wallet_balance', 'amount') ?? pick(profileRaw, 'wallet_balance', 'wallet')
        const parsedBalance = typeof balance === 'number' || (typeof balance === 'string' && balance.trim()) ? Number(balance) : NaN
        setProfile({ name: text(pick(profileRaw, 'name_english', 'name')), email: text(profileRaw.email), phone: text(profileRaw.phone_number), about: text(pick(profileRaw, 'about_me_english', 'about_me')), image: text(pick(profileRaw, 'user_profile_image_url', 'profile_photo')), memberSince: text(pick(profileRaw, 'member_since', 'created_at_formatted')), wallet: Number.isFinite(parsedBalance) ? parsedBalance : null, raw: profileRaw })
      }
      if (addressRows.status === 'fulfilled' && Array.isArray(addressRows.value)) setAddresses(addressRows.value.map(mapAddress))
      else setAddressError('Saved addresses couldn’t load.')
      if (bookingRows.status === 'fulfilled') {
        const mapped = bookingRows.value.map(row => mapBooking(row)).filter(row => row.id)
        setBookings([...new Map(mapped.map(row => [row.id, row])).values()])
      } else setBookingError('Bookings couldn’t load.')
      if (walletRows.status === 'fulfilled' && Array.isArray(walletRows.value)) setWalletHistory(walletRows.value)
      else setWalletHistoryError(true)
    } catch (cause) {
      if (requestId !== accountRequestId.current) return
      if (!hasHelpyUserSession()) {
        setProfile(null); setAddresses([]); setBookings([]); setWalletHistory([])
      } else setBookingError('Bookings couldn’t load.')
    }
    finally { if (requestId === accountRequestId.current) setAccountLoading(false) }
  }, [])

  useEffect(() => { void refreshCatalog() }, [refreshCatalog])
  useEffect(() => { void refreshAccount() }, [locale, refreshAccount, sessionRevision])
  useEffect(() => { void refreshNotifications() }, [locale, refreshNotifications, sessionRevision])
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (!document.hidden && hasHelpyUserSession()) void refreshNotifications()
    }
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      notificationRead.current?.controller.abort()
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [refreshNotifications])

  const sessionToken = hasHelpyUserSession() ? getHelpyAccessToken() : null
  const ownsNotifications = Boolean(sessionToken) && notificationState.token === sessionToken

  const value = useMemo<DataContext>(() => ({
    loading, accountLoading, bookingError, error, directoryError, dealsError, banners, categories, services, featured, deals, providers, businesses, profile, addresses, addressError, bookings, walletHistory, walletHistoryError,
    notifications: ownsNotifications ? notificationState.rows : [],
    notificationsLoading: ownsNotifications ? notificationState.loading : Boolean(sessionToken),
    notificationsError: ownsNotifications && notificationState.error,
    catalogLocation, catalogLocationKey, catalogAddresses, chooseCatalogLocation,
    refreshCatalog, refreshAccount, refreshNotifications, markNotificationsRead,
    updateProfile: async input => { await helpyApi.updateUserProfile(input); await refreshAccount() },
    addAddress: async input => { await helpyApi.storeAddress(input); await refreshAccount() },
  }), [loading, accountLoading, bookingError, error, directoryError, dealsError, banners, categories, services, featured, deals, providers, businesses, profile, addresses, addressError, bookings, walletHistory, walletHistoryError, ownsNotifications, notificationState, sessionToken, catalogLocation, catalogLocationKey, catalogAddresses, chooseCatalogLocation, refreshCatalog, refreshAccount, refreshNotifications, markNotificationsRead])

  return <Context.Provider value={value}>{children}</Context.Provider>
}

export const useHelpyData = () => useContext(Context)
