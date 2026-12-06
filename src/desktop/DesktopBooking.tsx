import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowRight, CalendarDays, Clock3, Home, Laptop, MapPin, Minus, Plus, ShoppingBag, Store, Trash2 } from 'lucide-react'
import { getHelpyAccessToken, HelpyApiError, helpyApi, type HelpyAddressInput, type HelpyAvailabilitySlot, type HelpyCheckoutItem, type HelpyCheckoutQuote, type HelpyServiceBranch } from '../api/helpy'
import { bookingSandboxEnabled } from '../api/bookingSandbox'
import { readCheckoutSlot, sandboxBookingRequest, type CheckoutSlot } from '../api/desktopCheckout'
import { mapService, useHelpyData, type LiveService } from '../context/HelpyDataContext'
import { useNav } from '../context/NavContext'
import { useDesktopCart } from './DesktopCart'
import { SaveButton } from './DesktopSaved'
import { DesktopServiceGallery } from './DesktopServiceMedia'

import { bookingTimeText, useBookingText } from './DesktopBookingText'
const panel = 'min-w-0 rounded-2xl border border-[#dce8f7] bg-white p-5 shadow-sm md:p-6'
const action = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0967ff] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0755d4] disabled:cursor-not-allowed disabled:bg-[#e9f0fa] disabled:text-[#526482]'
const AddressLocationDialog = lazy(() => import('./DesktopAccountViews').then(module => ({ default: module.AddressLocationDialog })))
const locationTypes = {
  1: { label: 'At the provider', Icon: Store },
  2: { label: 'Online', Icon: Laptop },
  3: { label: 'At your doorstep', Icon: Home },
}

function qatarDate() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Qatar', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

function CartServicePhoto({ service }: { service: LiveService }) {
  const [failed, setFailed] = useState('')
  return <div className="grid h-14 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#eef5ff]">
    {service.image && failed !== service.image
      ? <img className="h-full w-full min-w-0 object-contain" src={service.image} alt="" onError={() => setFailed(service.image)} />
      : <ShoppingBag size={20} className="text-[#608bc6]" aria-hidden="true" />}
  </div>
}

export function DesktopServiceDetails({ serviceId, initial, promoCodeId, branchId }: {
  serviceId: number; initial?: LiveService; promoCodeId?: number; branchId?: number
}) {
  const { navigate, isLoggedIn } = useNav()
  const { language, t, format } = useBookingText()
  const { carts, add, update } = useDesktopCart()
  const { categories } = useHelpyData()
  const [raw, setRaw] = useState<Record<string, unknown>>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [useRegularPrice, setUseRegularPrice] = useState(false)
  const [deal, setDeal] = useState<{ price?: number; original?: number; unavailable?: boolean }>()
  useEffect(() => {
    if (!serviceId) return
    const controller = new AbortController()
    setError('')
    void helpyApi.getVendorDetails(serviceId, controller.signal).then(row => {
      if (controller.signal.aborted) return
      if (!row || Number(row.service_vendor_mapp_id) !== serviceId) setError('This service is no longer available.')
      else setRaw(row)
    }).catch(() => {
      if (!controller.signal.aborted) setError('Service details couldn’t load.')
    })
    return () => controller.abort()
  }, [language, serviceId, retry])

  useEffect(() => {
    if (!promoCodeId || !serviceId || useRegularPrice) return
    const controller = new AbortController()
    setDeal(undefined)
    void helpyApi.getDealPrice(serviceId, promoCodeId, branchId, controller.signal).then(row => {
      if (controller.signal.aborted) return
      const price = Number(row.final_price)
      const original = Number(row.original_price ?? row.total_price)
      if (Number(row.promo_code_id) !== promoCodeId || !Number.isFinite(original) || price <= 0 || !(price < original)) {
        setDeal({ unavailable: true })
      } else setDeal({ price, original })
    }).catch(() => {
      if (!controller.signal.aborted) setDeal({ unavailable: true })
    })
    return () => controller.abort()
  }, [serviceId, promoCodeId, branchId, useRegularPrice, retry])

  const service = raw ? mapService(raw, categories, language) : initial ? mapService(initial.raw, categories, language) : undefined
  if (!service) return <section className={panel} role="status">
    <h1 className="text-2xl font-bold">{t(error || (serviceId ? 'Loading service…' : 'This service link is incomplete.'))}</h1>
    {error && <button className={action + ' mt-4'} onClick={() => setRetry(retry + 1)}>{t("Try again")}</button>}
  </section>

  const location = service.bookingTypeId ? locationTypes[service.bookingTypeId] : undefined
  const minutes = Number(service.raw.duration_minutes)
  const quantity = carts.find(cart => cart.vendorId === service.vendorId)?.lines.find(line => line.serviceId === serviceId)?.quantity || 0
  const wantsDeal = Boolean(promoCodeId && !useRegularPrice)
  return <div data-service-detail className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(290px,.5fr)]">
    <section className={panel}>
      <DesktopServiceGallery service={service} initial={initial} />
      <div className="px-1 pb-1 pt-6 md:px-2">
        <p className="text-sm font-bold text-[#0967ff]">
          {service.vendorId ? <a href={'/businesses/' + service.vendorId + '/'} onClick={event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            navigate('business-detail', { vendorId: service.vendorId })
          }}>{service.provider}</a> : service.provider}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-[-.05em] md:text-4xl">{service.name}</h1>
        <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold text-[#375171]">
          {location && <span className="inline-flex items-center gap-2 rounded-full bg-[#eef5ff] px-3 py-1.5"><location.Icon size={15} />{t(location.label)}</span>}
          {minutes > 0 && <span className="inline-flex items-center gap-2 rounded-full bg-[#eef5ff] px-3 py-1.5"><Clock3 size={15} />{t('{count} min', { count: minutes })}</span>}
        </div>
        {service.description && <p className="mt-5 max-w-3xl text-[15px] leading-7 text-[#526482]">{service.description}</p>}
        {!!service.reviews && <button className="mt-5 text-sm font-bold text-[#0967ff]" onClick={() => navigate('reviews', { serviceVendorMapId: serviceId })}>
          {t('Read reviews ({count})', { count: service.reviews })}
        </button>}
      </div>
    </section>
    <aside className={panel + ' lg:sticky lg:top-28'}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">{t("Book this service")}</h2>
        <SaveButton kind="services" id={serviceId} name={service.name} vendorId={service.vendorId} />
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight">
        {wantsDeal ? (deal?.price ? format.currency.format(deal.price) : t(deal?.unavailable ? 'Deal unavailable' : 'Checking price…'))
          : service.price > 0 ? format.currency.format(service.price) : t('Price on request')}
      </p>
      {wantsDeal && deal?.original && <p className="mt-1 text-sm text-[#526482]"><del>{format.currency.format(deal.original)}</del></p>}
      {wantsDeal && deal?.unavailable && <div className="mt-3 flex flex-wrap gap-3 text-sm font-bold text-[#0967ff]">
        <button onClick={() => setRetry(retry + 1)}>{t("Try again")}</button>
        <button onClick={() => setUseRegularPrice(true)}>{t("Use regular price")}</button>
      </div>}
      {error && <p className="mt-3 text-sm text-red-700" role="alert">{t(error)} <button onClick={() => setRetry(retry + 1)} className="font-bold underline">{t("Try again")}</button></p>}
      {raw && service.vendorId > 0 && service.price > 0 && !bookingSandboxEnabled() && !wantsDeal && <button className={action + ' mt-5 w-full'} onClick={() => {
        const params = { serviceVendorMapId: serviceId }
        if (isLoggedIn) navigate('appointment', params)
        else navigate('login', { returnTo: { screen: 'appointment', params } })
      }}>{t('Choose appointment')} <ArrowRight size={16} className="rtl:rotate-180" /></button>}
      {raw && service.vendorId > 0 && service.price > 0 && <button className={action + ' mt-5 w-full'}
        disabled={wantsDeal && !deal?.price} onClick={() => {
        if (useRegularPrice && quantity) update(service.vendorId, serviceId, quantity, null)
        else add(service, wantsDeal ? promoCodeId : undefined)
        navigate('booking-checkout', { vendorId: service.vendorId, branchId: wantsDeal ? branchId : undefined })
      }}>{t(quantity ? 'View booking cart' : 'Add to booking')} <ArrowRight size={16} className="rtl:rotate-180" /></button>}
      {!raw && !error && <p className="mt-4 text-sm text-[#526482]" role="status">{t("Checking service details…")}</p>}
    </aside>
  </div>
}

type BookingService = { item: LiveService; branches: HelpyServiceBranch[] }
type Inventory = { key: string; services: Map<number, BookingService>; unavailable: number[]; problem?: string }
type CheckoutQuote = Omit<HelpyCheckoutQuote, 'slots'> & { slots: CheckoutSlot[] }
type QuoteResult = { key: string; quote?: CheckoutQuote; legacyTimes?: string[]; problem?: string }

function legacyProviderTimes(slots: HelpyAvailabilitySlot[], date: string) {
  const now = Date.now()
  const times = slots.flatMap(slot => {
    if (slot.isAvailable !== true || slot.date !== date || typeof slot.slot !== 'string') return []
    const match = /^((?:[01]\d|2[0-3]):[0-5]\d)(?::[0-5]\d)?\s*[-–]\s*((?:[01]\d|2[0-3]):[0-5]\d)(?::[0-5]\d)?$/.exec(slot.slot.trim())
    if (!match || match[1] === match[2] || Date.parse(date + 'T' + match[1] + ':00+03:00') <= now) return []
    return [match[1] + ' – ' + match[2]]
  })
  return [...new Set(times)].sort()
}

function readCheckoutQuote(quote: HelpyCheckoutQuote, items: HelpyCheckoutItem[], branchId?: number): CheckoutQuote | undefined {
  if (!quote || !Number.isSafeInteger(quote.total_minor) || quote.total_minor < 0 || !Array.isArray(quote.slots) ||
    !Array.isArray(quote.services) || quote.services.length !== items.length ||
    !items.every(item => quote.services.some(row => row?.service_vendor_mapp_id === item.service_vendor_mapp_id && row.quantity === item.quantity)) ||
    (quote.vendor_branch_id ?? 0) !== (branchId ?? 0)) return undefined
  const slots = quote.slots.map(readCheckoutSlot)
  if (!slots.every((slot): slot is CheckoutSlot => slot !== undefined) ||
    new Set(slots.map(slot => slot.booking_date_time)).size !== slots.length) return undefined
  return { ...quote, slots }
}

function appointmentLabel(slot: CheckoutSlot, visibleDate?: string) {
  const endDate = slot.booking_end_datetime.slice(0, 10)
  const clock = (value: string) => value.endsWith(':00') ? value.slice(11, 16) : value.slice(11)
  const showStartDate = slot.date !== visibleDate || slot.date !== endDate
  const start = [showStartDate ? slot.date : '', clock(slot.booking_date_time)].filter(Boolean).join(' ')
  const end = [slot.date !== endDate ? endDate : '', clock(slot.booking_end_datetime)].filter(Boolean).join(' ')
  return start + ' – ' + end
}

export function DesktopBookingReview({ vendorId, previousDate, previousSlot, previousBranch }: {
  vendorId?: number; previousDate?: string; previousSlot?: string; previousBranch?: number
}) {
  const { navigate, isLoggedIn } = useNav()
  const { language, t, format } = useBookingText()
  const { addresses, addressError, accountLoading, businesses, profile, refreshAccount } = useHelpyData()
  const { carts, update, clear } = useDesktopCart()
  const active = vendorId ?? carts[carts.length - 1]?.vendorId ?? 0
  const lines = carts.find(cart => cart.vendorId === active)?.lines || []
  const serviceIds = lines.map(line => line.serviceId).join(',')
  const [date, setDate] = useState(() => previousDate && /^\d{4}-\d\d-\d\d$/.test(previousDate) && previousDate >= qatarDate() ? previousDate : qatarDate())
  const [branchId, setBranchId] = useState(previousBranch ?? 0)
  const [addressId, setAddressId] = useState('')
  const [addressDialog, setAddressDialog] = useState<Set<string>>()
  const [pendingAddress, setPendingAddress] = useState<{ previousIds: Set<string>; input: HelpyAddressInput }>()
  const [addressNotice, setAddressNotice] = useState(false)
  const [slotId, setSlotId] = useState(previousSlot || '')
  const [retry, setRetry] = useState(0)
  const [inventory, setInventory] = useState<Inventory>()
  const [result, setResult] = useState<QuoteResult>()
  const [reservationError, setReservationError] = useState('')
  const [reserving, setReserving] = useState(false)
  const reservedRequest = useRef(false)
  const checkoutMounted = useRef(true)
  const inventoryKey = [active, serviceIds, retry, language].join('/')

  useEffect(() => {
    checkoutMounted.current = true
    return () => { checkoutMounted.current = false }
  }, [])

  useEffect(() => {
    if (!serviceIds) return
    const controller = new AbortController()
    const ids = serviceIds.split(',').map(Number)
    const load = async () => {
      const services = new Map<number, BookingService>()
      const unavailable: number[] = []
      for (const [index, response] of (await Promise.allSettled(ids.map(async id => {
        const row = await helpyApi.getVendorDetails(id, controller.signal)
        if (!row) return undefined
        const item = mapService(row, [], language)
        if (item.vendorId !== active || item.serviceVendorMapId !== id || item.price <= 0) return undefined
        const branches = await helpyApi.getServiceBranches(id, controller.signal)
        return { item, branches }
      }))).entries()) {
        if (controller.signal.aborted) return
        if (response.status === 'rejected') {
          setInventory({ key: inventoryKey, services: new Map(), unavailable: [], problem: 'Couldn’t load every service. Try again.' })
          return
        }
        if (response.value) services.set(ids[index], response.value)
        else unavailable.push(ids[index])
      }
      if (!controller.signal.aborted) setInventory({ key: inventoryKey, services, unavailable })
    }
    void load()
    return () => controller.abort()
  }, [active, inventoryKey, language, serviceIds])

  const current = inventory?.key === inventoryKey ? inventory : undefined
  const serviceEntries = current ? [...current.services.values()] : []
  const needsBranch = serviceEntries.some(entry => entry.branches.length > 0)
  const branches = serviceEntries[0]?.branches.filter(branch => serviceEntries.every(entry => entry.branches.some(offer => offer.id === branch.id))) || []
  const branch = branches.find(item => item.id === branchId) ?? branches[0]
  const branchAddress = language === 'ar' ? branch?.address_ar || branch?.address : branch?.address
  const selectedBranch = branch?.id
  const types = new Set(serviceEntries.map(entry => entry.item.bookingTypeId ?? 1))
  const incompatibleTypes = types.size > 1
  const online = types.size === 1 && types.has(2)
  const usableAddresses = addresses.filter(item => /^[1-9]\d*$/.test(item.id) && item.address.trim())
  const address = pendingAddress ? undefined
    : usableAddresses.find(item => item.id === addressId) || usableAddresses.find(item => Number(item.raw.is_default) === 1) || usableAddresses[0]
  const quoteItemsKey = lines.map(line => line.serviceId + ':' + line.quantity).join(',')
  const promotions = [...new Set(lines.flatMap(line => line.promoCodeId ? [line.promoCodeId] : []))]
  const promoCodeId = promotions.length === 1 ? promotions[0] : undefined
  const quoteKey = [inventoryKey, quoteItemsKey, date, selectedBranch ?? 0, promoCodeId ?? 0].join('/')
  const canQuote = Boolean(date >= qatarDate() && current && !current.problem && !current.unavailable.length && lines.length &&
    promotions.length <= 1 && !incompatibleTypes && (!needsBranch || selectedBranch))
  const sandbox = bookingSandboxEnabled()

  useEffect(() => {
    if (!pendingAddress || accountLoading || addressError) return
    const { previousIds, input } = pendingAddress
    const matches = addresses.filter(item => /^[1-9]\d*$/.test(item.id) && !previousIds.has(item.id) &&
      item.address.trim() && item.stateId === input.stateId && item.cityId === input.cityId &&
      Number(item.raw.address_type) === input.addressType && String(item.raw.address ?? '').trim() === input.address &&
      String(item.raw.flat_or_building ?? '').trim() === input.buildingNumber &&
      String(item.raw.locality_or_street ?? '').trim() === input.street && String(item.raw.postal_code ?? '').trim() === input.zone)
    if (matches.length !== 1) return
    setAddressId(matches[0].id)
    setPendingAddress(undefined)
    setAddressNotice(true)
  }, [accountLoading, addressError, addresses, pendingAddress])

  useEffect(() => {
    if (!canQuote) return
    const controller = new AbortController()
    const items = quoteItemsKey.split(',').map(item => {
      const [id, quantity] = item.split(':').map(Number)
      return { service_vendor_mapp_id: id, quantity }
    })
    void helpyApi.getCheckoutAvailability(items, date, selectedBranch, promoCodeId, controller.signal).then(payload => {
      if (controller.signal.aborted) return
      const quote = readCheckoutQuote(payload, items, selectedBranch)
      if (!quote) {
        setResult({ key: quoteKey, problem: 'The booking quote changed. Check availability again.' })
      } else setResult({ key: quoteKey, quote })
    }).catch(async cause => {
      if (controller.signal.aborted) return
      const [item] = items
      if (!sandbox && !needsBranch && !branchId && !selectedBranch && !promoCodeId &&
        items.length === 1 && item.quantity === 1 && cause instanceof HelpyApiError && cause.status === 404) {
        const slots = await helpyApi.getVendorAvailability(active, date, item.service_vendor_mapp_id, controller.signal).catch(() => undefined)
        if (controller.signal.aborted) return
        if (slots) {
          setResult({ key: quoteKey, legacyTimes: legacyProviderTimes(slots, date) })
          return
        }
      }
      setResult({ key: quoteKey, problem: 'Availability couldn’t load for these services.' })
    })
    return () => controller.abort()
  }, [active, branchId, canQuote, date, needsBranch, promoCodeId, quoteItemsKey, quoteKey, sandbox, selectedBranch])

  const quoteResult = result?.key === quoteKey ? result : undefined
  const quote = quoteResult?.quote
  const selected = quote?.slots.find(slot => slot.booking_date_time === slotId)
  const legacyTimes = quoteResult?.legacyTimes
  const onlineAppointment = quote?.digital_booking ?? online
  const needAddress = !onlineAppointment && !(branch && types.has(1))
  const currentBusiness = businesses.find(business => business.id === active)?.name || serviceEntries[0]?.item.provider
  const openProvider = () => navigate('business-detail', { vendorId: active })
  const resetAppointment = () => { setSlotId(''); setReservationError('') }
  const canReserve = sandbox && quote?.tap_checkout === true &&
    Boolean(selected && profile && (!needAddress || (address && !accountLoading && !addressError)))

  async function reserve() {
    const token = getHelpyAccessToken()
    if (!canReserve || !quote || !selected || !current || !profile || !token || reservedRequest.current) return
    const checkoutLines = lines.flatMap(line => {
      const service = current.services.get(line.serviceId)?.item
      return service ? [{ service, quantity: line.quantity }] : []
    })
    if (checkoutLines.length !== lines.length) return
    const items = lines.map(line => ({ service_vendor_mapp_id: line.serviceId, quantity: line.quantity }))
    reservedRequest.current = true
    setReserving(true)
    setReservationError('')
    try {
      const responseQuote = await helpyApi.getCheckoutAvailability(items, date, selectedBranch, promoCodeId)
      if (!checkoutMounted.current || getHelpyAccessToken() !== token) return
      const refreshed = readCheckoutQuote(responseQuote, items, selectedBranch)
      if (!refreshed) {
        setRetry(value => value + 1)
        setReservationError('The booking quote changed. Check availability again.')
        return
      }
      const lastSlot = refreshed.slots.find(slot => slot.booking_date_time === selected.booking_date_time &&
        slot.booking_end_datetime === selected.booking_end_datetime)
      setResult({ key: quoteKey, quote: refreshed })
      if (!lastSlot) {
        resetAppointment()
        setReservationError('That appointment is no longer available. Choose another time.')
        return
      }
      if (refreshed.tap_checkout !== true || refreshed.total_minor !== quote.total_minor ||
        (refreshed.digital_booking ?? online) !== onlineAppointment) {
        setReservationError('The booking quote changed. Check availability again.')
        return
      }
      const input = sandboxBookingRequest({
        lines: checkoutLines, slot: lastSlot, branch, address, online: onlineAppointment, totalMinor: refreshed.total_minor, promoCodeId,
        userId: Number(profile.raw.id ?? profile.raw.user_id), userName: (profile.name || profile.email || profile.phone).trim(),
      })
      const response = await helpyApi.reserveSandboxBooking(input)
      if (getHelpyAccessToken() !== token) return
      const id = String(response?.booking_id ?? '')
      if (!/^[1-9]\d*$/.test(id)) throw new Error('The booking reservation could not be confirmed.')
      void refreshAccount()
      if (!checkoutMounted.current) return
      clear(active)
      navigate('order-detail', { id })
    } catch {
      if (checkoutMounted.current && getHelpyAccessToken() === token) {
        setReservationError('The reservation couldn’t be confirmed. Check My bookings before trying again.')
      }
    } finally {
      reservedRequest.current = false
      if (checkoutMounted.current) setReserving(false)
    }
  }

  if (!lines.length) return <section className={panel}>
    <h1 className="text-3xl font-extrabold tracking-tight">{t("Your booking cart is empty")}</h1>
    <button className={action + ' mt-5'} onClick={() => active ? openProvider() : navigate('providers')}>{t("Browse services")} <ArrowRight size={16} className="rtl:rotate-180" /></button>
  </section>

  return <div className="space-y-5">
    <div>
      <h1 className="text-4xl font-extrabold tracking-[-.05em]">{t("Review your booking")}</h1>
      {currentBusiness && <p className="mt-2 text-[#526482]">{currentBusiness}</p>}
    </div>
    {carts.length > 1 && <label className="flex flex-wrap items-center gap-3 text-sm font-bold">
      {t("Provider cart")}
      <select className="rounded-xl border border-[#dce8f7] bg-white p-2.5" value={active} disabled={reserving}
        onChange={event => navigate('booking-checkout', { vendorId: Number(event.currentTarget.value) })}>
        {carts.map(cart => <option key={cart.vendorId} value={cart.vendorId}>
          {businesses.find(item => item.id === cart.vendorId)?.name || (cart.vendorId === active ? currentBusiness : undefined) || t('Provider {id}', { id: cart.vendorId })}
        </option>)}
      </select>
    </label>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,.6fr)]">
      <fieldset className="grid min-w-0 gap-5" disabled={reserving}>
        <section className={panel} aria-label={t('Selected services')}>
          <h2 className="text-xl font-extrabold">{t("Services")}</h2>
          {!current && <p className="mt-4 text-sm text-[#526482]" role="status">{t("Loading services…")}</p>}
          {current?.problem && <p className="mt-4 text-sm text-red-700" role="alert">{t(current.problem)} <button onClick={() => setRetry(retry + 1)} className="font-bold underline">{t("Try again")}</button></p>}
          <ul className="mt-3 divide-y divide-[#e4edf8]">
            {lines.map(({ serviceId, quantity, promoCodeId: linePromo }) => {
              const service = current?.services.get(serviceId)?.item
              if (!service && !current?.unavailable.includes(serviceId)) return null
              const linePrice = quote?.services.find(row => row.service_vendor_mapp_id === serviceId)?.total_minor
              return <li className="flex flex-wrap items-center gap-3 py-3" key={serviceId}>
                {service && <CartServicePhoto service={service} />}
                <div className="min-w-32 flex-1">
                  <p className="font-bold">{service?.name || t('Unavailable service')}</p>
                  {linePrice !== undefined && <p className="mt-0.5 text-sm text-[#526482]">{format.currency.format(linePrice / 100)}</p>}
                  {linePromo && <button onClick={() => { resetAppointment(); update(active, serviceId, quantity, null) }}
                    className="mt-1 text-xs font-bold text-[#0967ff]">{t("Remove offer")}</button>}
                </div>
                {service && <div className="flex items-center gap-3 rounded-xl bg-[#f0f6ff] px-1 py-0.5">
                  <button aria-label={t('Remove one {name}', { name: service.name })} className="grid h-9 w-9 place-items-center rounded-lg text-[#0967ff]"
                    onClick={() => { resetAppointment(); update(active, serviceId, quantity - 1) }}><Minus size={16} /></button>
                  <span aria-label={t('Quantity {count}', { count: quantity })} className="font-bold tabular-nums">{format.number.format(quantity)}</span>
                  <button aria-label={t('Add one {name}', { name: service.name })} disabled={quantity >= 10} className="grid h-9 w-9 place-items-center rounded-lg text-[#0967ff] disabled:opacity-45"
                    onClick={() => { resetAppointment(); update(active, serviceId, quantity + 1) }}><Plus size={16} /></button>
                </div>}
                <button aria-label={t('Remove {name}', { name: service?.name || t('Unavailable service') })} className="grid h-9 w-9 place-items-center rounded-xl text-[#526482] hover:bg-[#f0f6ff]"
                  onClick={() => { resetAppointment(); update(active, serviceId, 0) }}><Trash2 size={17} /></button>
              </li>
            })}
          </ul>
          <button className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#edf5ff] px-4 py-2.5 text-sm font-bold text-[#0967ff]"
            onClick={openProvider}><Plus size={16} /> {t("Add services")}</button>
          {promotions.length > 1 && <p className="mt-3 text-sm text-[#526482]">{t("Choose one offer per booking to check availability.")}</p>}
        </section>

        <section className={panel}>
          <h2 className="flex items-center gap-2 text-xl font-extrabold"><MapPin size={20} className="text-[#0967ff]" /> {t("Location")}</h2>
          {needsBranch && !branch && <p className="mt-3 text-sm text-[#526482]">{t("These services aren’t available together at one branch. Adjust the services in your cart.")}</p>}
          {branch && <label className="mt-4 block text-sm font-bold">{t("Branch")}
            <select value={branch.id} onChange={event => { resetAppointment(); setBranchId(Number(event.currentTarget.value)) }}
              className="mt-2 w-full rounded-xl border border-[#dce8f7] bg-white p-3">
              {branches.map(item => <option key={item.id} value={item.id}>{language === 'ar' ? item.name_ar || item.name : item.name}</option>)}
            </select>
            {branchAddress && <span className="mt-2 block font-normal text-[#526482]">{branchAddress}</span>}
          </label>}
          {!needAddress && !branch && serviceEntries.length > 0 && <p className="mt-3 text-sm text-[#526482]">{t("Online appointment")}</p>}
          {needAddress && serviceEntries.length > 0 && (isLoggedIn ? <div className="mt-4">
            {accountLoading ? <p className="text-sm text-[#526482]" role="status">{t("Loading saved addresses…")}</p>
              : addressError ? <p className="text-sm text-red-700" role="alert">
                  {t('Saved addresses couldn’t load.')} <button type="button" className="font-bold underline" onClick={() => void refreshAccount()}>{t('Try again')}</button>
                </p>
              : usableAddresses.length ? <label className="block text-sm font-bold">{t("Saved address")}
                  <select className="mt-2 w-full rounded-xl border border-[#dce8f7] bg-white p-3" value={address?.id || ''}
                    onChange={event => {
                      setAddressId(event.currentTarget.value)
                      setPendingAddress(undefined)
                      setAddressNotice(false)
                      setReservationError('')
                    }}>
                    {pendingAddress && <option value="" disabled>{t('Choose a saved address')}</option>}
                    {usableAddresses.map(item => <option key={item.id} value={item.id}>{t(item.title)} · {item.address}</option>)}
                  </select>
                </label> : <p className="text-sm text-[#526482]">{t("Add a saved address for this appointment.")}</p>}
            {addressNotice && !addressError && <p className="mt-2 text-sm font-semibold text-emerald-800" role="status">{t('Location saved and selected.')}</p>}
            {pendingAddress && !accountLoading && !addressError && <p className="mt-2 text-sm text-[#526482]" role="status">
              {t('Location saved. Choose it from your saved addresses.')} <button type="button" className="font-bold underline"
                onClick={() => void refreshAccount()}>{t('Refresh')}</button>
            </p>}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
              <button type="button" disabled={accountLoading || Boolean(addressError) || Boolean(addressDialog)}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0967ff] disabled:opacity-45"
                onClick={() => setAddressDialog(new Set(addresses.map(item => item.id)))}>
                <Plus size={16} aria-hidden="true" /> {t('Add a new address')}
              </button>
              <button type="button" className="text-sm font-bold text-[#526482] hover:text-[#0967ff]" onClick={() => navigate('addresses')}>{t("Manage addresses")}</button>
            </div>
          </div> : <p className="mt-4 text-sm text-[#526482]">{t("Sign in to choose a saved address.")}</p>)}
        </section>

        <section className={panel}>
          <h2 className="flex items-center gap-2 text-xl font-extrabold"><CalendarDays size={20} className="text-[#0967ff]" /> {t("Date and time")}</h2>
          <label className="mt-4 block text-sm font-bold">{t("Appointment date")}
            <input type="date" min={qatarDate()} value={date} onChange={event => { resetAppointment(); setDate(event.currentTarget.value) }}
              className="mt-2 block w-full max-w-xs rounded-xl border border-[#dce8f7] bg-white p-3 font-medium" />
          </label>
          {incompatibleTypes && <p className="mt-4 text-sm text-[#526482]">{t("Choose services with the same appointment type to book them together.")}</p>}
          {canQuote && !quoteResult && <p className="mt-4 text-sm text-[#526482]" role="status">{t("Checking availability…")}</p>}
          {quoteResult?.problem && <p className="mt-4 text-sm text-red-700" role="alert">{t(quoteResult.problem)} <button onClick={() => setRetry(retry + 1)} className="font-bold underline">{t("Try again")}</button></p>}
          {legacyTimes && <div className="mt-4">
            <h3 className="text-sm font-bold">{t('Provider times in Qatar')}</h3>
            {legacyTimes.length ? <ul className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
              {legacyTimes.map(time => <li key={time} className="rounded-xl bg-[#f1f6fc] px-2.5 py-3 text-sm font-semibold text-[#526482]">
                <bdi dir="ltr">{bookingTimeText(time, language)}</bdi>
              </li>)}
            </ul> : <p className="mt-2 text-sm text-[#526482]">{t('No provider times listed for this date.')}</p>}
          </div>}
          {quote && (quote.slots.length ? <fieldset className="mt-4">
            <legend className="text-sm font-bold">{t("Available times in Qatar")}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
              {quote.slots.map(slot => <label key={slot.booking_date_time}
                className={'flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-2.5 text-sm font-bold ' + (slotId === slot.booking_date_time ? 'border-[#0967ff] bg-[#e9f3ff] text-[#0755d4]' : 'border-[#dce8f7] hover:bg-[#f0f6ff]')}>
                <input className="accent-[#0967ff]" type="radio" name="appointment-slot" value={slot.booking_date_time}
                  checked={slotId === slot.booking_date_time} onChange={() => { setSlotId(slot.booking_date_time); setReservationError('') }} />
                <bdi dir="ltr" className="min-w-0 break-words text-xs lg:text-sm">{bookingTimeText(appointmentLabel(slot, date), language)}</bdi>
              </label>)}
            </div>
          </fieldset> : <p className="mt-4 text-sm text-[#526482]">{t("No available times on this date. Choose another day.")}</p>)}
        </section>
      </fieldset>
      <aside className={panel + ' lg:sticky lg:top-28'}>
        <h2 className="text-xl font-extrabold">{t("Booking summary")}</h2>
        <dl className="mt-5 grid gap-3 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-[#526482]">{t("Services")}</dt><dd className="font-bold">{format.number.format(lines.reduce((total, line) => total + line.quantity, 0))}</dd></div>
          {quote && <div className="flex justify-between gap-3"><dt className="text-[#526482]">{t("Duration")}</dt><dd className="font-bold">{t('{count} min', { count: quote.duration_minutes })}</dd></div>}
          {selected && <div className="flex justify-between gap-3"><dt className="text-[#526482]">{t("Appointment")}</dt><dd className="min-w-0 break-words text-end font-bold"><bdi dir="ltr">{bookingTimeText(appointmentLabel(selected), language)}</bdi></dd></div>}
          <div className="flex items-baseline justify-between gap-3 border-t border-[#dce8f7] pt-4"><dt className="font-bold">{t("Total")}</dt><dd className="text-2xl font-extrabold">{quote ? format.currency.format(quote.total_minor / 100) : '—'}</dd></div>
        </dl>
        {!sandbox ? <div className="mt-5 space-y-3">
          <p className="text-sm text-[#526482]">{t('Choose one service to confirm availability and the final price at checkout.')}</p>
          {lines.map(line => {
            const service = current?.services.get(line.serviceId)?.item
            if (!service) return null
            const params = { serviceVendorMapId: line.serviceId }
            return <button key={line.serviceId} className={action + ' w-full'} onClick={() => {
              if (isLoggedIn) navigate('appointment', params)
              else navigate('login', { returnTo: { screen: 'appointment', params } })
            }}>{t(line.promoCodeId ? 'Book at regular price' : 'Book this service')} · {service.name}</button>
          })}
        </div> : legacyTimes ? <p className="mt-5 text-sm text-[#526482]" role="status">{t('Online booking requires a current quote.')} <button
          type="button" onClick={() => setRetry(value => value + 1)} className="font-bold text-[#0967ff] underline">{t('Check again')}</button>
        </p> : !isLoggedIn ? <button className={action + ' mt-5 w-full'} onClick={() => navigate('login', {
          returnTo: { screen: 'booking-checkout', params: { vendorId: active, date, slot: slotId, branchId: selectedBranch } },
        })}>{t("Sign in to continue")} <ArrowRight size={16} className="rtl:rotate-180" /></button>
          : <div className="mt-5">
              <button className={action + ' w-full'} disabled={!canReserve || reserving} onClick={() => { void reserve() }}>
                {t(reserving ? 'Reserving your appointment…' : sandbox ? 'Reserve in sandbox' : 'Continue to payment')}
              </button>
              <p className="mt-2 text-sm text-[#526482]">{t(quote?.tap_checkout === false ? 'This appointment requires provider approval.'
                : needAddress && !address ? 'Choose a saved address for this appointment.'
                : sandbox ? 'Test mode. Choose a time before reserving.' : 'Payments are unavailable in this preview.')}</p>
              {reservationError && <p className="mt-3 text-sm text-red-700" role="alert">{t(reservationError)}</p>}
            </div>}
      </aside>
    </div>
    {addressDialog && isLoggedIn && <Suspense fallback={<p role="status" className="text-sm text-[#526482]">{t('Loading address editor…')}</p>}>
      <AddressLocationDialog onClose={() => setAddressDialog(undefined)}
        onSaved={input => {
          setPendingAddress({ previousIds: addressDialog, input })
          setAddressDialog(undefined)
          setAddressNotice(false)
          setReservationError('')
          setRetry(value => value + 1)
        }} />
    </Suspense>}
  </div>
}
