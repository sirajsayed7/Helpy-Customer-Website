import {
  ArrowRight, CalendarDays, ChevronRight, Grid2X2, Home, Laptop, MapPin, PackageOpen,
  Search, Star, Store, type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { HelpyApiError, helpyApi, type HelpyService, type HelpyServiceSort } from '../api/helpy'
import {
  groupBusinesses, mapService, useHelpyData, type LiveBusiness, type LiveCategory, type LiveDeal, type LiveService,
} from '../context/HelpyDataContext'
import type { Screen } from '../context/NavContext'
import { catalogProviderDistance } from '../lib/catalogLocation'
import { catalogPhotoUrl, storefrontCoverSources } from '../lib/catalogMedia'
import { customerDirection, type CustomerLanguage } from '../lib/customerLanguage'
import { localizedCatalogField, useDiscoveryText, type DiscoveryMessage } from '../lib/desktopDiscoveryText'
import DesktopBannerCarousel from './DesktopBannerCarousel'
import { SaveButton, useDesktopSaved } from './DesktopSaved'
import { StorefrontCover, StorefrontServicePreview } from './DesktopServiceMedia'

type Navigate = (screen: Screen, params?: Record<string, unknown>) => void
type CatalogParams = { query?: string; categoryId?: number; label?: string; vendorId?: number }
type Section = { id: number; name: string; services: LiveService[] }
type CatalogSort = 'default' | 'name' | HelpyServiceSort
type PriceSort = 'default' | 'price_low_high' | 'price_high_low'

const budgetOptions = [
  ['any', 'Any price'], ['under100', 'Under QAR 100'], ['100to250', 'QAR 100–250'], ['over250', 'Over QAR 250'],
] as const satisfies ReadonlyArray<readonly [string, DiscoveryMessage]>
type Budget = typeof budgetOptions[number][0]

const money = {
  en: new Intl.NumberFormat('en-QA', { style: 'currency', currency: 'QAR' }),
  ar: new Intl.NumberFormat('ar-QA', { style: 'currency', currency: 'QAR' }),
}
const numbers = { en: new Intl.NumberFormat('en-QA'), ar: new Intl.NumberFormat('ar-QA') }
const ratings = {
  en: new Intl.NumberFormat('en-QA', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  ar: new Intl.NumberFormat('ar-QA', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
}
const distances = {
  en: new Intl.NumberFormat('en-QA', { style: 'unit', unit: 'kilometer', maximumFractionDigits: 1 }),
  ar: new Intl.NumberFormat('ar-QA', { style: 'unit', unit: 'kilometer', maximumFractionDigits: 1 }),
}
const serviceTypes: Record<number, { label: DiscoveryMessage; icon: LucideIcon }> = {
  1: { label: 'At the provider', icon: Store },
  2: { label: 'Digital', icon: Laptop },
  3: { label: 'At your doorstep', icon: Home },
}
const card = 'rounded-2xl border border-[#dce8f7] bg-white shadow-[0_4px_14px_rgba(16,32,68,.04)]'

function CatalogImage({ src, className, fallback, eager = false }: { src?: string; className: string; fallback: ReactNode; eager?: boolean }) {
  const [failed, setFailed] = useState('')
  return src && failed !== src
    ? <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" className={className} onError={() => setFailed(src)} />
    : fallback
}

function openLink(event: MouseEvent<HTMLAnchorElement>, action: () => void) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  action()
}

function SectionTitle({ children, href, label, onClick }: { children: ReactNode; href?: string; label?: string; onClick?: () => void }) {
  return <div className="mb-4 flex items-center justify-between gap-4">
    <h2 className="text-xl font-extrabold tracking-[-.035em] rtl:tracking-normal md:text-[1.6rem]">{children}</h2>
    {href && onClick && <a href={href} onClick={event => openLink(event, onClick)} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-[#0967ff]">
      {label} <ArrowRight size={16} className="rtl:rotate-180" aria-hidden="true" />
    </a>}
  </div>
}

function CatalogState({ children, loading, retry }: { children: ReactNode; loading?: boolean; retry?: () => void }) {
  const { t } = useDiscoveryText()
  return <div role="status" aria-busy={loading} className={card + ' grid justify-items-center px-5 py-10 text-center'}>
    <PackageOpen aria-hidden="true" size={27} className="mb-3 text-[#0967ff]" />
    <p className="text-sm font-semibold text-[#526482]">{children}</p>
    {retry && <button onClick={retry} className="mt-4 rounded-xl bg-[#0967ff] px-4 py-2 text-sm font-bold text-white">{t('Try again')}</button>}
  </div>
}

function CategoryRail({ categories, selected, onSelect }: {
  categories: LiveCategory[]
  selected?: number
  onSelect: (id?: number) => void
}) {
  const { t } = useDiscoveryText()
  return <div className="flex gap-3 overflow-x-auto px-1 pb-4 pt-1" aria-label={t('Browse by category')}>
    {[{ id: 0, name: t('All'), image: '' }, ...categories].map(({ id, name, image }) => {
      const active = id === (selected || 0)
      const itemClass = 'group grid w-[100px] shrink-0 justify-items-center content-start gap-2 text-center'
      const content = <>
        <span className={'grid h-[72px] w-[72px] place-items-center overflow-hidden rounded-[22px] border transition-colors ' +
          (active ? 'border-[#1b70fc] bg-[#0967ff] text-white' : 'border-[#dce8f7] bg-white text-[#0967ff] group-hover:bg-[#e8f2ff]')}>
          <CatalogImage src={image} eager className="h-[62px] w-[62px] object-contain" fallback={<Grid2X2 size={23} />} />
        </span>
        <span className={'text-xs font-bold leading-4 ' + (active ? 'text-[#075ae4]' : 'text-[#435675]')}>{name}</span>
      </>
      return id
        ? <a key={id} href={'/categories/' + id + '/'} aria-current={active ? 'true' : undefined}
            onClick={event => openLink(event, () => onSelect(id))} className={itemClass}>{content}</a>
        : <button key={id} type="button" aria-pressed={active} onClick={() => onSelect(undefined)} className={itemClass}>{content}</button>
    })}
  </div>
}

function ServiceTile({ service, navigate, deal, storefront }: { service: LiveService; navigate: Navigate; deal?: LiveDeal; storefront?: boolean }) {
  const { locale, t } = useDiscoveryText()
  const type = service.bookingTypeId && serviceTypes[service.bookingTypeId]
  const Icon = type ? type.icon : null
  const serviceId = service.serviceVendorMapId
  const query = new URLSearchParams({ serviceVendorMapId: String(serviceId) })
  if (deal) query.set('promoCodeId', String(deal.promoCodeId))
  if (deal?.branchId) query.set('branchId', String(deal.branchId))
  return <a href={'/?' + query + '#service-detail'}
    onClick={event => openLink(event, () => navigate('service-detail', { service, serviceVendorMapId: serviceId, promoCodeId: deal?.promoCodeId, branchId: deal?.branchId }))}
    className={card + ' group flex min-w-0 flex-col overflow-hidden transition hover:border-[#9bbdf5] hover:shadow-md'}>
    <div className="relative grid aspect-[1.6] place-items-center overflow-hidden bg-[#ecf3fc]">
      {storefront ? <StorefrontServicePreview service={service} /> : <CatalogImage src={service.image} className="h-full min-h-0 w-full object-contain object-center"
        fallback={<PackageOpen size={32} className="text-[#6d8abd]" aria-hidden="true" />} />}
    </div>
    <div className="flex flex-1 flex-col items-start gap-1 p-4">
      <h3 className="line-clamp-2 text-base font-extrabold leading-snug group-hover:text-[#0967ff]"><bdi>{service.name}</bdi></h3>
      <p className="line-clamp-1 text-sm text-[#526482]"><bdi>{service.provider}</bdi></p>
      {type && Icon && <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#edf3fb] px-2 py-1 text-xs font-bold text-[#375171]">
        <Icon size={13} aria-hidden="true" /> {t(type.label)}
      </span>}
      {deal ? <p className="mt-auto flex flex-wrap gap-x-2 pt-2 text-sm">
        <strong className="text-[#0967ff]">{deal.variesByBranch ? t('From {price}', { price: money[locale].format(deal.price) }) : money[locale].format(deal.price)}</strong>
        <del className="text-[#526482]">{money[locale].format(deal.originalPrice)}</del>
      </p> : <p className="mt-auto pt-2 text-sm font-extrabold">{service.price > 0 ? money[locale].format(service.price) : t('Price on request')}</p>}
    </div>
  </a>
}

function BusinessLogo({ business, large = false }: { business: Pick<LiveBusiness, 'name' | 'image'>; large?: boolean }) {
  const initials = business.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return <span className={'grid shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#e1ebf7] bg-[#f2f7ff] font-extrabold text-[#0967ff] ' +
    (large ? 'h-24 w-24 text-2xl md:h-28 md:w-28' : 'h-14 w-14 text-sm')}>
    <CatalogImage src={business.image} eager={large} className="h-full w-full object-contain p-1.5" fallback={<span aria-hidden="true">{initials}</span>} />
  </span>
}

function providerCategories(business: LiveBusiness, locale: CustomerLanguage) {
  const rows = business.raw.provider_categories
  if (!Array.isArray(rows)) return []
  return rows.flatMap(row => {
    if (!row || typeof row !== 'object') return []
    const id = Number(row?.category_id ?? row?.id)
    const name = localizedCatalogField(row as Record<string, unknown>, 'name', locale)
    return Number.isSafeInteger(id) && id > 0 && name ? [{ id, name }] : []
  })
}

function BusinessTile({ business, navigate, categoryId, price }: { business: LiveBusiness; navigate: Navigate; categoryId?: number; price?: number }) {
  const { locale, t } = useDiscoveryText()
  const { catalogLocation } = useHelpyData()
  const distance = catalogLocation.kind === 'doha' ? undefined : catalogProviderDistance(catalogLocation.point, business)
  const declared = providerCategories(business, locale)
  const selected = declared.find(category => category.id === categoryId)?.name
  const categories = [...new Set([selected, ...declared.map(category => category.name), ...business.services.map(service => service.category)])]
    .filter((name): name is string => Boolean(name) && name !== t('Services')).slice(0, 2)
  return <article className={card + ' group flex min-w-0 items-center transition hover:border-[#9bbdf5]'}>
    <a href={'/businesses/' + business.id + '/'}
      onClick={event => openLink(event, () => navigate('business-detail', { vendorId: business.id }))}
      className="flex min-w-0 flex-1 items-center gap-3.5 p-3.5">
      <BusinessLogo business={business} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-extrabold group-hover:text-[#0967ff]"><bdi>{business.name}</bdi></span>
        {categories.length > 0 && <span className="block truncate text-xs text-[#526482]">{categories.join(' · ')}</span>}
        {(business.rating > 0 || (price ?? 0) > 0 || distance !== undefined) && <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[#3f506f]">
          {business.rating > 0 && <span className="flex items-center gap-1">
            <Star size={13} className="fill-amber-400 text-amber-500" aria-label={t('Rating')} /> {ratings[locale].format(business.rating)}
          </span>}
          {price !== undefined && price > 0 && <span>{t('From {price}', { price: money[locale].format(price) })}</span>}
          {distance !== undefined && <span className="flex items-center gap-1" aria-label={t('{distance} from your selected location', { distance: distances[locale].format(distance) })}>
            <MapPin size={13} className="shrink-0 text-[#0967ff]" aria-hidden="true" /> {distances[locale].format(distance)}
          </span>}
        </span>}
      </span>
    </a>
    <span className="me-3"><SaveButton kind="providers" id={business.id} name={business.name} /></span>
  </article>
}

function ServiceGrid({ services, navigate, storefront }: { services: LiveService[]; navigate: Navigate; storefront?: boolean }) {
  return <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
    {services.map(service => <ServiceTile key={service.id} service={service} navigate={navigate} storefront={storefront} />)}
  </div>
}

function DealsGrid({ deals, navigate }: { deals: LiveDeal[]; navigate: Navigate }) {
  return <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
    {deals.map(deal => <ServiceTile key={deal.promoCodeId + ':' + deal.service.id} service={deal.service} navigate={navigate} deal={deal} />)}
  </div>
}

export function DiscoveryDeals({ navigate }: { navigate: Navigate }) {
  const { t } = useDiscoveryText()
  const { deals, loading, dealsError, refreshCatalog } = useHelpyData()
  return <div className="space-y-6">
    <h1 className="text-4xl font-extrabold tracking-[-.055em] rtl:tracking-normal">{t('Deals for you')}</h1>
    {deals.length ? <DealsGrid deals={deals} navigate={navigate} />
      : <CatalogState loading={loading} retry={!loading && dealsError ? refreshCatalog : undefined}>
          {t(loading ? 'Loading offers…' : dealsError ? 'Deals couldn’t load.' : 'There are no active service deals right now.')}
        </CatalogState>}
  </div>
}

export function DesktopSavedItems({ navigate }: { navigate: Navigate }) {
  const { locale, t } = useDiscoveryText()
  const { saved, account, browserServiceIds } = useDesktopSaved()
  const { services, featured, businesses, loading } = useHelpyData()
  const [kind, setKind] = useState<'services' | 'providers'>('services')
  const savingServices = kind === 'services'
  const showAccountServices = savingServices && account.signedIn
  const refreshAccountFavorites = account.refresh
  useEffect(() => {
    if (showAccountServices) refreshAccountFavorites()
  }, [showAccountServices, refreshAccountFavorites])
  const ids = saved[kind]
  const accountIds = new Set(showAccountServices ? ids : [])
  const browserOnly = showAccountServices ? browserServiceIds.filter(id => !accountIds.has(id)) : []
  const serviceById = new Map([...featured, ...services].map(service => [service.serviceVendorMapId, service]))
  const favoriteById = new Map(account.services.map(service => [service.serviceVendorMapId, service]))
  const businessById = new Map(businesses.map(business => [business.id, business]))
  const items = (itemIds: number[], deviceOnly = false) => <div className="grid gap-3 md:grid-cols-2">
    {itemIds.map(id => <SavedItem key={locale + ':' + kind + ':' + id} kind={kind} id={id} navigate={navigate} deviceOnly={deviceOnly}
      cachedService={savingServices ? serviceById.get(id) ?? (showAccountServices && !deviceOnly ? favoriteById.get(id) : undefined) : undefined}
      cachedBusiness={savingServices ? undefined : businessById.get(id)} />)}
  </div>
  const empty = <>
    <CatalogState>{t(savingServices ? 'No saved services yet.' : 'No saved providers yet.')}</CatalogState>
    <button className="rounded-xl bg-[#0967ff] px-4 py-2.5 text-sm font-bold text-white"
      onClick={() => navigate(savingServices ? 'all-services' : 'providers')}>{t(savingServices ? 'Browse services' : 'Browse providers')}</button>
  </>
  return <div className="space-y-5">
    <h1 className="text-4xl font-extrabold tracking-[-.05em] rtl:tracking-normal">{t('Saved')}</h1>
    <div className="inline-flex gap-1 rounded-xl border border-[#dce8f7] bg-white p-1" aria-label={t('Saved list')}>
      {(['services', 'providers'] as const).map(value => <button key={value} type="button" aria-pressed={kind === value}
        onClick={() => setKind(value)}
        className={'rounded-lg px-4 py-2 text-sm font-bold ' + (value === kind ? 'bg-[#0967ff] text-white' : 'text-[#526482] hover:bg-[#eef5ff]')}>
        {t(value === 'services' ? 'Services' : 'Providers')}
      </button>)}
    </div>
    {showAccountServices ? <>
      <section aria-labelledby="saved-account-services" className="space-y-4">
        <h2 id="saved-account-services" className="text-xl font-extrabold">{t('Saved to your account')}</h2>
        {account.failed && <CatalogState retry={account.refresh}>{t('Saved services couldn’t load.')}</CatalogState>}
        {ids.length ? items(ids) : !account.failed && (account.loading ? <CatalogState loading>{t('Loading saved services…')}</CatalogState> : empty)}
      </section>
      {browserOnly.length > 0 && <section aria-labelledby="saved-browser-services" className="space-y-4">
        <h2 id="saved-browser-services" className="text-xl font-extrabold">{t('Saved in this browser')}</h2>
        {items(browserOnly, true)}
      </section>}
    </> : !ids.length ? empty
      : loading ? <CatalogState loading>{t(savingServices ? 'Loading saved services…' : 'Loading saved providers…')}</CatalogState>
        : items(ids)}
  </div>
}

type SavedLookup = { service?: HelpyService; provider?: Record<string, unknown>; failed?: boolean }

function SavedItem({ kind, id, navigate, cachedService, cachedBusiness, deviceOnly }: {
  kind: 'services' | 'providers'; id: number; navigate: Navigate; cachedService?: LiveService; cachedBusiness?: LiveBusiness; deviceOnly?: boolean
}) {
  const { locale, t } = useDiscoveryText()
  const { categories } = useHelpyData()
  const [lookup, setLookup] = useState<SavedLookup>()
  const [attempt, setAttempt] = useState(0)
  const needsLookup = !cachedService && !cachedBusiness
  useEffect(() => {
    if (!needsLookup) return
    const controller = new AbortController()
    const load = async (): Promise<SavedLookup> => {
      if (kind === 'services') {
        const service = await helpyApi.getVendorDetails(id, controller.signal)
        return Number(service?.service_vendor_mapp_id) === id ? { service } : {}
      }
      const menu = await helpyApi.getVendorMenu(id, controller.signal)
      const provider = menu?.provider
      return provider && Number(provider.id ?? provider.vendor_id) === id ? { provider } : {}
    }
    void load().then(row => {
      if (!controller.signal.aborted) setLookup(row)
    }).catch(error => {
      if (!controller.signal.aborted) setLookup({ failed: !(error instanceof HelpyApiError && [404, 422].includes(error.status)) })
    })
    return () => controller.abort()
  }, [id, kind, needsLookup, attempt])

  const service = cachedService ?? (lookup?.service && mapService(lookup.service, categories, locale))
  const provider = lookup?.provider
  const business = cachedBusiness ?? (provider && {
    name: localizedCatalogField(provider, 'name', locale) || t('Service provider'),
    image: String(provider.vendor_profile_image_url || provider.user_profile_image_url || ''),
  })
  const isService = kind === 'services'
  const loading = needsLookup && !lookup
  const name = service?.name || business?.name || (loading ? t(isService ? 'Loading saved services…' : 'Loading saved providers…')
    : lookup?.failed ? t(isService ? 'This service couldn’t load.' : 'This provider couldn’t load.') : t(isService ? 'Unavailable service' : 'Unavailable provider'))
  return <article className={card + ' flex min-w-0 items-center gap-3 p-3.5'} aria-busy={loading}>
    {business && <BusinessLogo business={business} />}
    {service && <span className="grid h-14 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#edf5ff]">
      <CatalogImage src={service.image} className="h-full w-full object-contain" fallback={<PackageOpen size={20} className="text-[#5d8ac6]" />} />
    </span>}
    <div className="min-w-0 flex-1">
      {service ? <a className="block font-bold hover:text-[#0967ff]" href={'/?serviceVendorMapId=' + id + '#service-detail'}
        onClick={event => openLink(event, () => navigate('service-detail', { service, serviceVendorMapId: id }))}><bdi>{name}</bdi></a>
        : business ? <a className="block font-bold hover:text-[#0967ff]" href={'/businesses/' + id + '/'}
          onClick={event => openLink(event, () => navigate('business-detail', { vendorId: id }))}><bdi>{name}</bdi></a>
          : <span className="font-bold text-[#526482]">{name}</span>}
      {service && <p className="truncate text-sm text-[#526482]"><bdi>{service.provider}</bdi></p>}
      {lookup?.failed && needsLookup && <button type="button" className="block text-sm font-bold text-[#0967ff]" onClick={() => {
        setLookup(undefined)
        setAttempt(value => value + 1)
      }}>{t('Try again')}</button>}
    </div>
    <SaveButton kind={kind} id={id} name={service?.name || business?.name || t(isService ? 'Service' : 'Provider')}
      vendorId={service?.vendorId} deviceOnly={deviceOnly} />
  </article>
}

function BusinessGrid({ businesses, navigate, categoryId }: { businesses: LiveBusiness[]; navigate: Navigate; categoryId?: number }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {businesses.map(business => <BusinessTile key={business.id} business={business} navigate={navigate} categoryId={categoryId} />)}
  </div>
}

const bookable = (service: LiveService) => service.serviceVendorMapId > 0

export function DiscoveryHome({ navigate }: { navigate: Navigate }) {
  const { locale, t } = useDiscoveryText()
  const data = useHelpyData()
  const [category, setCategory] = useState<number>()
  const [search, setSearch] = useState('')
  const seen = new Set<number>()
  const popular = data.providers.flatMap(provider => {
    if (!provider.id || seen.has(provider.id)) return []
    seen.add(provider.id)
    return [{
      id: provider.id, name: provider.name, image: provider.image, rating: provider.rating, about: '', raw: provider.raw,
      services: provider.service ? [provider.service] : [],
      ...data.businesses.find(business => business.id === provider.id),
    }]
  })
  const featured = data.featured.filter(service => bookable(service) && (!category || service.categoryId === category)).slice(0, 4)
  const deals = data.deals.filter(deal => !category || deal.service.categoryId === category).slice(0, 4)
  const businesses = (category
    ? data.businesses.filter(business => providerCategories(business, locale).some(item => item.id === category) ||
      business.services.some(service => service.categoryId === category))
    : [...popular, ...data.businesses.filter(business => !seen.has(business.id))]).slice(0, 6)
  const next = data.bookings.find(booking => ['confirmed', 'requested', 'in-progress'].includes(booking.state))
  return <div className="space-y-9">
    <section className="grid items-end gap-5 lg:grid-cols-[1fr_minmax(280px,.65fr)]">
      <div>
        <h1 className="text-3xl font-extrabold tracking-[-.055em] rtl:tracking-normal md:text-[2.75rem] md:leading-tight">{t('Discover local services')}</h1>
        <p className="mt-1 text-sm leading-6 text-[#526482]">{t('Compare providers and book car washes, home services and more in Qatar with Helpy.')}</p>
      </div>
      <form role="search" onSubmit={event => { event.preventDefault(); navigate('all-services', { query: search, categoryId: category }) }}
        className="flex gap-2 rounded-2xl border border-[#dce8f7] bg-white p-1.5">
        <label className="flex min-w-0 flex-1 items-center gap-3 ps-3 text-[#577090]">
          <Search size={19} className="shrink-0" aria-hidden="true" />
          <input type="search" dir={search ? 'auto' : customerDirection(locale)} maxLength={255} aria-label={t('Search the Helpy catalog')} value={search} onChange={event => setSearch(event.currentTarget.value)}
            placeholder={t('Search services or businesses')} className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#102044]" />
        </label>
        <button className="shrink-0 rounded-xl bg-[#0967ff] px-4 py-2 text-sm font-bold text-white">{t('Search')}</button>
      </form>
    </section>
    <DesktopBannerCarousel navigate={navigate} />
    {next && <button className={card + ' flex w-full items-center gap-4 p-4 text-start hover:border-blue-300'} onClick={() => navigate('order-detail', { booking: next })}>
      <CalendarDays size={22} className="text-[#0967ff]" aria-hidden="true" /><span className="flex-1"><strong className="block">{t('Your next booking')}</strong>
        <span className="text-sm text-[#526482]"><bdi>{next.service}</bdi> · <bdi>{next.provider}</bdi></span></span><ChevronRight size={18} className="rtl:rotate-180" aria-hidden="true" />
    </button>}
    <section>
      <SectionTitle href="/categories/" label={t('View all')} onClick={() => navigate('categories')}>{t('Browse categories')}</SectionTitle>
      {data.categories.length > 0 && <CategoryRail categories={data.categories} selected={category} onSelect={setCategory} />}
      {data.loading && !data.categories.length && <CatalogState loading>{t('Loading the catalog…')}</CatalogState>}
      {!data.loading && data.error && <CatalogState retry={data.refreshCatalog}>{t('Some catalog information couldn’t load.')}</CatalogState>}
    </section>
    {featured.length > 0 && <section>
      <SectionTitle href="/#featured-services" label={t('Browse all')} onClick={() => navigate('featured-services', { categoryId: category })}>{t('Featured services')}</SectionTitle>
      <ServiceGrid services={featured} navigate={navigate} />
    </section>}
    {deals.length > 0 && <section>
      <SectionTitle href="/#deals" label={t('See all')} onClick={() => navigate('deals')}>{t('Deals for you')}</SectionTitle>
      <DealsGrid deals={deals} navigate={navigate} />
    </section>}
    <section>
      <SectionTitle href="/businesses/" label={t('See all')} onClick={() => navigate('providers', { categoryId: category })}>
        {t(!category && popular.some(provider => Number(provider.raw.weekly_bookings_count) > 0) ? 'Popular providers' : 'Discover providers')}
      </SectionTitle>
      {businesses.length > 0 ? <BusinessGrid businesses={businesses} navigate={navigate} categoryId={category} />
        : !data.loading && !data.directoryError && <CatalogState>{t('No providers are currently listed here.')}</CatalogState>}
    </section>
  </div>
}

type ServiceCatalogResult = { request: { page: number }; rows: HelpyService[]; nextPage?: number; failed?: boolean }

function ServiceCatalogResults({ categoryId, term, sort, categories, navigate }: {
  categoryId?: number; term: string; sort: HelpyServiceSort; categories: LiveCategory[]; navigate: Navigate
}) {
  const { locale, t } = useDiscoveryText()
  const [request, setRequest] = useState({ page: 1 })
  const [result, setResult] = useState<ServiceCatalogResult>()

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      const limit = 20
      const page = term
        ? { data: await helpyApi.searchServices(term, controller.signal), limit }
        : await helpyApi.getServices({ categoryId, page: request.page, limit, sort, signal: controller.signal })
      if (controller.signal.aborted) return
      if (!Array.isArray(page?.data)) throw new Error('The catalog response is incomplete.')
      setResult(previous => {
        const existing = request.page > 1 ? previous?.rows || [] : []
        const rows = new Map(existing.map(row => [Number(row.service_vendor_mapp_id || row.id), row]))
        for (const row of page.data) {
          const id = Number(row.service_vendor_mapp_id || row.id)
          if (Number.isSafeInteger(id) && id > 0 && !rows.has(id)) rows.set(id, row)
        }
        const nextPage = !term && page.data.length >= (Number(page.limit) || limit) && rows.size > existing.length ? request.page + 1 : undefined
        return { request, rows: [...rows.values()], nextPage }
      })
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setResult(previous => ({ request, rows: previous?.rows || [], failed: true }))
    })
    return () => controller.abort()
  }, [categoryId, term, sort, request])

  const loading = result?.request !== request
  const failed = !loading && result.failed
  const nextPage = result?.nextPage
  const services = (result?.rows || []).map(row => mapService(row, categories, locale)).filter(service =>
    bookable(service) && Boolean(service.vendorId) && (!term || !categoryId || service.categoryId === categoryId))
  if (term && sort === 'price_low_high') services.sort((a, b) => (a.price || Infinity) - (b.price || Infinity))
  if (term && sort === 'price_high_low') services.sort((a, b) => b.price - a.price)
  const retry = () => setRequest({ page: request.page })

  if (!services.length && loading) return <CatalogState loading>{t('Loading services…')}</CatalogState>
  if (!services.length && failed) return <CatalogState retry={retry}>{t('Services couldn’t load.')}</CatalogState>
  const countLabel = nextPage || failed
    ? services.length === 1 ? '{count} service shown' : '{count} services shown'
    : services.length === 1 ? '{count} service' : '{count} services'
  return <>
    {services.length ? <>
      <p className="text-sm font-semibold text-[#526482]">{t(countLabel, { count: numbers[locale].format(services.length) })}</p>
      <ServiceGrid services={services} navigate={navigate} />
    </> : <CatalogState>{t(term ? 'No services match your filters.' : 'No services are currently listed here.')}</CatalogState>}
    {failed ? <CatalogState retry={retry}>{t('More services couldn’t load.')}</CatalogState>
      : nextPage && <button type="button" disabled={loading} className={card + ' px-5 py-3 text-sm font-bold text-[#0967ff] disabled:opacity-60'}
        onClick={() => setRequest({ page: nextPage })}>{t(loading ? 'Loading more services…' : 'Show more')}</button>}
  </>
}

function budgetMatches(price: number, budget: Budget) {
  if (budget === 'under100') return price > 0 && price < 100
  if (budget === '100to250') return price >= 100 && price <= 250
  return budget === 'any' || price > 250
}

const searchKey = (value: string) => value.trim().normalize('NFKC').replace(/[\u0640\u064B-\u065F\u0670]/g, '').toLowerCase()

function ProviderCatalogResults({ categoryId, query, budget, sort, navigate }: {
  categoryId?: number; query: string; budget: Budget; sort: CatalogSort; navigate: Navigate
}) {
  const { locale, t } = useDiscoveryText()
  const data = useHelpyData()
  const [catalog, setCatalog] = useState<{ rows?: HelpyService[]; failed?: boolean }>()
  const [attempt, setAttempt] = useState(0)
  const [limit, setLimit] = useState(24)

  useEffect(() => {
    if (!categoryId) return
    const controller = new AbortController()
    void helpyApi.getProviderDirectory(categoryId, controller.signal).then(rows => {
      if (!controller.signal.aborted) setCatalog({ rows })
    }).catch(() => { if (!controller.signal.aborted) setCatalog({ failed: true }) })
    return () => controller.abort()
  }, [categoryId, attempt])

  const loading = categoryId ? !catalog : data.loading
  const failed = categoryId ? catalog?.failed : data.directoryError
  const list = categoryId ? groupBusinesses((catalog?.rows || []).map(row => mapService(row, data.categories, locale)), locale) : data.businesses
  const term = searchKey(query)
  const matches = list.flatMap(business => {
    const nameMatches = [business.name, localizedCatalogField(business.raw, 'name', 'en'), localizedCatalogField(business.raw, 'name', 'ar'),
      ...providerCategories(business, locale).map(category => category.name)].some(value => searchKey(value).includes(term))
    const offers = business.services.filter(service => budgetMatches(service.price, budget) && (nameMatches ||
      [service.name, service.category, localizedCatalogField(service.raw, 'name', 'ar'), localizedCatalogField(service.raw, 'name', 'en')]
        .some(value => searchKey(value).includes(term))))
    if (!offers.length) return []
    const prices = offers.map(offer => offer.price).filter(price => price > 0)
    return [{ business, price: prices.length ? Math.min(...prices) : 0 }]
  })
  if (sort === 'name') matches.sort((a, b) => a.business.name.localeCompare(b.business.name, locale))
  if (sort === 'price_low_high') matches.sort((a, b) => (a.price || Infinity) - (b.price || Infinity))
  if (sort === 'price_high_low') matches.sort((a, b) => b.price - a.price)
  const retry = () => {
    if (!categoryId) return data.refreshCatalog()
    setCatalog(undefined)
    setAttempt(value => value + 1)
  }

  if (loading && !matches.length) return <CatalogState loading>{t('Loading providers…')}</CatalogState>
  if (failed && !matches.length) return <CatalogState retry={retry}>{t('Providers couldn’t load.')}</CatalogState>
  if (!matches.length) return <CatalogState>{t(term || budget !== 'any' ? 'No providers match your filters.' : 'No providers are currently listed here.')}</CatalogState>
  const showPrice = budget !== 'any' || sort === 'price_low_high' || sort === 'price_high_low'
  return <>
    <p className="text-sm font-semibold text-[#526482]">{t(matches.length === 1 ? '{count} provider' : '{count} providers', { count: numbers[locale].format(matches.length) })}</p>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {matches.slice(0, limit).map(({ business, price }) => <BusinessTile key={business.id} business={business}
        navigate={navigate} categoryId={categoryId} price={showPrice ? price : undefined} />)}
    </div>
    {limit < matches.length && <button type="button" className={card + ' px-5 py-3 text-sm font-bold text-[#0967ff]'}
      onClick={() => setLimit(value => value + 24)}>{t('Show more')}</button>}
  </>
}

export function DiscoveryCatalog({ screen, params, navigate }: { screen: Screen; params?: CatalogParams; navigate: Navigate }) {
  const { t } = useDiscoveryText()
  const data = useHelpyData()
  if (screen === 'categories') return <div className="space-y-6">
    <h1 className="text-4xl font-extrabold tracking-[-.055em] rtl:tracking-normal">{t('Browse categories')}</h1>
    {data.loading && !data.categories.length ? <CatalogState loading>{t('Loading categories…')}</CatalogState>
      : data.error && !data.categories.length ? <CatalogState retry={data.refreshCatalog}>{t('Categories couldn’t load.')}</CatalogState>
      : <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-5">
        {data.categories.map(item => <a key={item.id} className={card + ' grid justify-items-center gap-3 p-5 text-center hover:border-blue-300'}
          href={'/categories/' + item.id + '/'} onClick={event => openLink(event, () => navigate('category-services', { categoryId: item.id, label: item.name }))}>
          <span className="grid aspect-square w-20 place-items-center"><CatalogImage src={item.image} className="h-full w-full object-contain" fallback={<Grid2X2 size={32} className="text-blue-500" />} /></span>
          <strong>{item.name}</strong>
        </a>)}
      </div>}
  </div>
  return <SearchableCatalog screen={screen} params={params} navigate={navigate} />
}

function SearchableCatalog({ screen, params, navigate }: { screen: Screen; params?: CatalogParams; navigate: Navigate }) {
  const { locale, t } = useDiscoveryText()
  const { categories, catalogLocationKey } = useHelpyData()
  const [query, setQuery] = useState((params?.query || '').slice(0, 255))
  const [category, setCategory] = useState(params?.categoryId)
  const [sort, setSort] = useState<CatalogSort>('default')
  const [budget, setBudget] = useState<Budget>('any')
  const [servicesTab, setServicesTab] = useState(screen !== 'providers' && screen !== 'category-services')
  const visibleQuery = query.trim()
  const [term, setTerm] = useState(visibleQuery)
  const featuredOnly = screen === 'featured-services'
  const categoryName = categories.find(item => item.id === category)?.name || (category === params?.categoryId ? params?.label : undefined)
  const serviceSort = sort === 'name' || sort === 'default' ? 'recently_added' : sort
  const title = featuredOnly ? t('Featured services') : servicesTab ? categoryName || t('Explore services')
    : categoryName ? t('{category} providers', { category: categoryName }) : t('All providers')

  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(visibleQuery), 250)
    return () => window.clearTimeout(timer)
  }, [visibleQuery])

  return <div className="space-y-6">
    <h1 className="text-4xl font-extrabold tracking-[-.055em] rtl:tracking-normal">{title}</h1>
    <CategoryRail categories={categories} selected={category} onSelect={setCategory} />
    <div className="flex flex-wrap items-center gap-3 border-b border-[#dce8f7] pb-4">
      {!featuredOnly && <div className="flex gap-1 rounded-xl border border-[#dce8f7] bg-white p-1" aria-label={t('Catalog view')}>
        {[true, false].map(value => <button key={String(value)} aria-pressed={value === servicesTab}
          onClick={() => { setServicesTab(value); setSort('default') }}
          className={'rounded-lg px-3 py-2 text-sm font-bold ' + (value === servicesTab ? 'bg-[#e8f2ff] text-[#075ae4]' : 'text-[#526482]')}>
          {t(value ? 'Services' : 'Providers')}
        </button>)}
      </div>}
      <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[#dce8f7] bg-white px-3">
        <Search size={17} className="shrink-0 text-[#577090]" aria-hidden="true" />
        <input type="search" dir={query ? 'auto' : customerDirection(locale)} aria-label={t('Filter catalog results')} value={query} maxLength={255} onChange={event => setQuery(event.currentTarget.value)}
          placeholder={t('Filter results')} className="min-w-0 flex-1 bg-transparent py-2.5 text-sm" />
      </label>
      {!servicesTab && <select aria-label={t('Provider price range')} value={budget} onChange={event => setBudget(event.currentTarget.value as Budget)}
        className="rounded-xl border border-[#dce8f7] bg-white px-3 py-2.5 text-sm font-semibold">
        {budgetOptions.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
      </select>}
      <select aria-label={t('Sort results')} value={sort} onChange={event => setSort(event.currentTarget.value as CatalogSort)}
        className="rounded-xl border border-[#dce8f7] bg-white px-3 py-2.5 text-sm font-semibold">
        <option value="default">{t(servicesTab ? 'Newest' : 'Recommended')}</option>
        <option value="price_low_high">{t('Price low to high')}</option><option value="price_high_low">{t('Price high to low')}</option>
        {!servicesTab && <option value="name">{t('Name A–Z')}</option>}
      </select>
    </div>
    {servicesTab ? visibleQuery !== term ? <CatalogState loading>{t('Searching services…')}</CatalogState>
      : <ServiceCatalogResults key={JSON.stringify([locale, catalogLocationKey, category, term, serviceSort])} categoryId={category} term={term} sort={serviceSort}
          categories={categories} navigate={navigate} />
      : <ProviderCatalogResults key={JSON.stringify([locale, catalogLocationKey, category])} categoryId={category} query={visibleQuery} budget={budget} sort={sort} navigate={navigate} />}
  </div>
}

export function BusinessStorefront({ vendorId, navigate }: { vendorId?: number; navigate: Navigate }) {
  const { locale, t } = useDiscoveryText()
  const { businesses, categories, loading } = useHelpyData()
  const fallback = businesses.find(business => business.id === vendorId)
  const [menuResult, setMenu] = useState<{ locale: CustomerLanguage; menu: Awaited<ReturnType<typeof helpyApi.getVendorMenu>> }>()
  const menu = menuResult?.locale === locale ? menuResult.menu : undefined
  const [pending, setPending] = useState(Boolean(vendorId))
  const [problem, setProblem] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [budget, setBudget] = useState<Budget>('any')
  const [sort, setSort] = useState<PriceSort>('default')
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!vendorId) return
    const controller = new AbortController()
    setPending(true)
    setProblem(false)
    void helpyApi.getVendorMenu(vendorId, controller.signal).then(response => {
      if (!controller.signal.aborted) setMenu({ menu: response, locale })
    }).catch(error => {
      if (!controller.signal.aborted && (!(error instanceof HelpyApiError) || error.status !== 404)) setProblem(true)
    }).finally(() => { if (!controller.signal.aborted) setPending(false) })
    return () => controller.abort()
  }, [vendorId, attempt, locale])

  const profile = menu?.provider
  const name = localizedCatalogField(profile || {}, 'name', locale) || fallback?.name || t('Business')
  const image = catalogPhotoUrl(profile?.vendor_profile_image_url) || catalogPhotoUrl(profile?.user_profile_image_url) ||
    catalogPhotoUrl(profile?.profile_photo) || catalogPhotoUrl(fallback?.image)
  const about = (localizedCatalogField(profile || {}, 'about_me', locale) || fallback?.about || '').replace(/<[^>]*>/g, ' ').trim()
  const rating = Number(profile?.rateing ?? profile?.rating ?? profile?.average_rating ?? fallback?.rating) || 0
  const groups: Section[] = []
  const listed = new Set<number>()
  const addGroup = (id: number, label: string, raw: Parameters<typeof mapService>[0][]) => {
    const services = raw.map(row => mapService({ ...row, vendor_id: vendorId, created_by: profile || fallback?.raw }, categories, locale))
      .filter(service => {
        if (!bookable(service) || listed.has(service.serviceVendorMapId)) return false
        listed.add(service.serviceVendorMapId)
        return true
      })
    if (services.length) groups.push({ id, name: label, services })
  }
  for (const section of menu?.sections || []) addGroup(section.id, localizedCatalogField(section, 'name', locale) || t('Services'), section.services || [])
  addGroup(0, t(groups.length ? 'More services' : 'Services'),
    menu ? menu.uncategorized || [] : (fallback?.services.map(service => service.raw) || []))
  const term = searchKey(query)
  const filtering = Boolean(term) || budget !== 'any' || sort !== 'default'
  const visibleGroups = filtering ? groups.flatMap(group => {
    const services = group.services.filter(service => budgetMatches(service.price, budget) &&
      searchKey(`${service.name} ${service.description} ${group.name}`).includes(term))
    if (sort !== 'default') {
      services.sort((first, second) => Number(first.price <= 0) - Number(second.price <= 0) ||
        (sort === 'price_low_high' ? first.price - second.price : second.price - first.price))
    }
    return services.length ? [{ ...group, services }] : []
  }) : groups
  const shown = visibleGroups.reduce((count, group) => count + group.services.length, 0)

  if (!vendorId) return <CatalogState>{t('This business link is incomplete.')}</CatalogState>
  if (!profile && !fallback) {
    if (pending || loading) return <CatalogState loading>{t('Loading business…')}</CatalogState>
    return <CatalogState retry={problem ? () => setAttempt(attempt + 1) : undefined}>{t(problem ? 'The business menu couldn’t load.' : 'This business is no longer available.')}</CatalogState>
  }

  return <div className="space-y-6">
    <section className={card + ' flex flex-col overflow-hidden md:flex-row'}>
      <StorefrontCover sources={storefrontCoverSources(groups, image)} />
      <div className="flex min-w-0 flex-1 items-start gap-4 p-5 md:p-6 xl:gap-5 xl:p-8">
        <BusinessLogo business={{ name, image }} large />
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-3xl font-extrabold tracking-[-.045em] rtl:tracking-normal xl:text-4xl"><bdi>{name}</bdi></h1>
          {rating > 0 && <p className="mt-2 flex items-center gap-1.5 text-sm font-bold"><Star size={16} className="fill-amber-400 text-amber-500" aria-label={t('Rating')} />{ratings[locale].format(rating)}</p>}
          {about && <p className="mt-3 max-w-2xl text-sm leading-6 text-[#526482]"><bdi>{about}</bdi></p>}
        </div>
        <SaveButton kind="providers" id={vendorId} name={name} />
      </div>
    </section>
    {!!groups.length && <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label={t('Storefront menu filters')}>
      <label className="flex min-h-11 min-w-[15rem] flex-1 items-center gap-2.5 rounded-xl border border-[#dce8f7] bg-white px-3.5 focus-within:border-[#0967ff]">
        <Search size={18} className="shrink-0 text-[#577090]" aria-hidden="true" />
        <input type="search" ref={search} dir={query ? 'auto' : customerDirection(locale)} maxLength={255} value={query}
          aria-label={t('Search this provider’s services')} placeholder={t('Search this provider’s services')}
          onChange={event => setQuery(event.currentTarget.value)} className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </label>
      <select value={budget} aria-label={t('Service price range')} onChange={event => setBudget(event.currentTarget.value as Budget)}
        className="min-h-11 rounded-xl border border-[#dce8f7] bg-white px-3 text-sm font-semibold">
        {budgetOptions.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
      </select>
      <select value={sort} aria-label={t('Sort results')} onChange={event => setSort(event.currentTarget.value as PriceSort)}
        className="min-h-11 rounded-xl border border-[#dce8f7] bg-white px-3 text-sm font-semibold">
        <option value="default">{t('Menu order')}</option>
        <option value="price_low_high">{t('Price low to high')}</option>
        <option value="price_high_low">{t('Price high to low')}</option>
      </select>
      {(query || filtering) && <button type="button" className="min-h-11 rounded-xl px-3 text-sm font-bold text-[#075ae4] hover:bg-[#e8f2ff]"
        onClick={() => { setQuery(''); setBudget('any'); setSort('default'); search.current?.focus() }}>
        {t('Clear search and filters')}
      </button>}
      {shown > 0 && <span role="status" className="sr-only">
        {t(shown === 1 ? '{count} service shown' : '{count} services shown', { count: numbers[locale].format(shown) })}
      </span>}
    </div>}
    {!term && visibleGroups.length > 1 && <nav aria-label={t('Storefront menu')} className="sticky top-[83px] z-10 flex gap-2 overflow-x-auto rounded-2xl border border-[#dce8f7] bg-white/95 p-2 backdrop-blur">
      {visibleGroups.map(group => <button key={group.id} onClick={() => document.getElementById('storefront-' + group.id)?.scrollIntoView({ block: 'start' })}
        className="shrink-0 rounded-xl bg-[#eef5ff] px-4 py-2 text-sm font-bold text-[#315584] hover:bg-blue-100">{group.name}</button>)}
    </nav>}
    {problem && <CatalogState retry={() => setAttempt(attempt + 1)}>{t('The business menu couldn’t load.')}</CatalogState>}
    {visibleGroups.map(group => <section key={group.id} id={'storefront-' + group.id} className="scroll-mt-40">
      <SectionTitle>{group.name}</SectionTitle><ServiceGrid services={group.services} navigate={navigate} storefront />
    </section>)}
    {visibleGroups.length === 0 && !problem && <CatalogState loading={pending}>
      {t(pending ? 'Loading business…' : filtering ? 'No services match your filters.' : 'This business has no services available right now.')}
    </CatalogState>}
  </div>
}
