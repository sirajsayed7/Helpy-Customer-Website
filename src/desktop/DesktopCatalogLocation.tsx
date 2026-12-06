import { Check, ChevronDown, LoaderCircle, LocateFixed, MapPin, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useHelpyData, type LiveAddress } from '../context/HelpyDataContext'
import { useNav } from '../context/NavContext'
import { isQatarPoint, savedCatalogPoint, type CatalogPreference } from '../lib/catalogLocation'
import { useCustomerLanguage, type CustomerLanguage } from '../lib/customerLanguage'

const arabic = {
  'Choose a catalog location': 'اختر موقعًا للبحث عن الخدمات',
  'Location': 'الموقع',
  'Doha': 'الدوحة',
  'Current location': 'الموقع الحالي',
  'Use current location': 'استخدم موقعك الحالي',
  'Finding your location…': 'جارٍ تحديد موقعك…',
  'Your browser uses your approximate location to calculate distances on this page.': 'يستخدم المتصفّح موقعك التقريبي لحساب المسافات على هذه الصفحة.',
  'Continue with current location': 'المتابعة باستخدام الموقع الحالي',
  'Cancel': 'إلغاء',
  'Use Doha': 'استخدم الدوحة',
  'Saved addresses': 'العناوين المحفوظة',
  'Loading saved addresses…': 'جارٍ تحميل العناوين المحفوظة…',
  'Saved addresses couldn’t load.': 'تعذّر تحميل العناوين المحفوظة.',
  'No saved addresses yet.': 'لا توجد عناوين محفوظة بعد.',
  'Add a map pin in Saved addresses to browse from this location.': 'أضف دبوسًا لهذا العنوان في العناوين المحفوظة لاستخدامه في البحث.',
  'Saved address': 'عنوان محفوظ',
  'Home': 'المنزل',
  'Work': 'العمل',
  'Other': 'أخرى',
  'Sign in to use saved addresses': 'سجّل الدخول لاستخدام العناوين المحفوظة',
  'Manage saved addresses': 'إدارة العناوين المحفوظة',
  'This browser can’t determine your location.': 'لا يمكن لهذا المتصفّح تحديد موقعك.',
  'Location access was denied. Choose a saved address or Doha.': 'لم يُسمح بالوصول إلى الموقع. اختر عنوانًا محفوظًا أو الدوحة.',
  'We couldn’t determine your current location.': 'تعذّر تحديد موقعك الحالي.',
  'Choose a location in Qatar.': 'اختر موقعًا داخل قطر.',
  'Try again': 'حاول مجددًا',
  'Close': 'إغلاق',
} as const

type LocationText = keyof typeof arabic
const row =
  'flex w-full min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-semibold text-[#102044] hover:bg-[#f1f6ff] disabled:cursor-not-allowed disabled:opacity-65'

function addressLabel(address: LiveAddress, locale: CustomerLanguage, t: (label: LocationText) => string) {
  if (locale === 'en') return address.title || t('Saved address')
  const localized = address.raw.title_ar || address.raw.label_ar || address.raw.address_type_text_ar
  if (typeof localized === 'string' && localized.trim()) return localized.trim()
  const kind = Number(address.raw.address_type)
  return kind === 1 ? t('Home') : kind === 2 ? t('Work') : kind === 3 ? t('Other') : address.title || t('Saved address')
}

function addressLine(address: LiveAddress, locale: CustomerLanguage) {
  const localized = address.raw.full_address_ar || address.raw.address_ar
  return locale === 'ar' && typeof localized === 'string' && localized.trim() ? localized.trim() : address.address
}

export default function DesktopCatalogLocation() {
  const locale = useCustomerLanguage()
  const t = (label: LocationText) => locale === 'ar' ? arabic[label] : label
  const { isLoggedIn, navigate } = useNav()
  const { accountLoading, addressError, refreshAccount, catalogLocation, catalogAddresses, chooseCatalogLocation } = useHelpyData()
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const operation = useRef(0)
  const [showLocationInfo, setShowLocationInfo] = useState(false)
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState<LocationText>()
  const selected = catalogLocation.kind === 'saved' ? catalogLocation.addressId : undefined
  const locationAddress = catalogAddresses.find(address => address.id === selected)
  const label = locationAddress ? addressLabel(locationAddress, locale, t) : t(catalogLocation.kind === 'current' ? 'Current location' : 'Doha')

  useEffect(() => () => { operation.current++ }, [])

  function reset() {
    operation.current++
    setShowLocationInfo(false)
    setLocating(false)
    setGeoError(undefined)
  }

  function open() {
    reset()
    dialog.current?.showModal()
  }

  function select(preference: CatalogPreference) {
    chooseCatalogLocation(preference)
    reset()
    dialog.current?.close()
  }

  function locateInBrowser() {
    setShowLocationInfo(false)
    setGeoError(undefined)
    if (!navigator.geolocation) {
      setGeoError('This browser can’t determine your location.')
      return
    }
    const request = ++operation.current
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== operation.current || !dialog.current?.open) return
        // Retain only an approximate point in memory for on-device distances.
        const point = { latitude: Math.round(coords.latitude * 100) / 100, longitude: Math.round(coords.longitude * 100) / 100 }
        if (!isQatarPoint(point)) {
          setGeoError('Choose a location in Qatar.')
          setLocating(false)
          return
        }
        select({ kind: 'current', point })
      },
      error => {
        if (request !== operation.current || !dialog.current?.open) return
        setLocating(false)
        setGeoError(error.code === 1 ? 'Location access was denied. Choose a saved address or Doha.' : 'We couldn’t determine your current location.')
      },
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 60_000 },
    )
  }

  return <>
    <button type="button" onClick={open} aria-label={t('Choose a catalog location')} aria-haspopup="dialog" title={label}
      className="flex min-h-10 items-center gap-1.5 rounded-xl px-2 text-sm font-bold text-[#52617d] transition hover:bg-blue-50">
      <MapPin size={17} aria-hidden="true" className="shrink-0 text-[#0967ff]" />
      <span className="hidden max-w-28 truncate lg:inline"><bdi>{label}</bdi></span>
      <ChevronDown size={14} aria-hidden="true" className="hidden shrink-0 lg:block" />
    </button>
    <dialog ref={dialog} onClose={reset} aria-labelledby={titleId}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
      className="m-auto max-h-[85dvh] w-[min(92vw,460px)] overflow-y-auto rounded-3xl border border-[#dce8f7] bg-white p-0 text-[#102044] shadow-2xl backdrop:bg-[#0c1b3c]/45">
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-2xl font-extrabold tracking-tight">{t('Location')}</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label={t('Close')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-[#526482] hover:bg-blue-50">
            <X size={17} />
          </button>
        </div>
        <div className="mt-4 space-y-1">
          <button type="button" className={row}
            onClick={() => { setShowLocationInfo(value => !value); setGeoError(undefined) }}
            disabled={locating} aria-pressed={catalogLocation.kind === 'current'} aria-expanded={showLocationInfo}>
            {locating ? <LoaderCircle size={18} className="shrink-0 animate-spin text-[#0967ff]" /> : <LocateFixed size={18} className="shrink-0 text-[#0967ff]" />}
            <span className="flex-1">{t(locating ? 'Finding your location…' : 'Use current location')}</span>
            {catalogLocation.kind === 'current' && <Check size={17} className="text-[#0967ff]" />}
          </button>
          {showLocationInfo && <div className="rounded-xl border border-blue-100 bg-[#f4f8ff] p-3">
            <p className="text-sm leading-6 text-[#526482]">{t('Your browser uses your approximate location to calculate distances on this page.')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={locateInBrowser} className="rounded-lg bg-[#0967ff] px-3 py-2 text-sm font-bold text-white">{t('Continue with current location')}</button>
              <button type="button" onClick={() => setShowLocationInfo(false)} className="rounded-lg px-3 py-2 text-sm font-bold text-[#526482]">{t('Cancel')}</button>
            </div>
          </div>}
          <button type="button" className={row} aria-pressed={catalogLocation.kind === 'doha'} onClick={() => select({ kind: 'doha' })}>
            <MapPin size={18} className="shrink-0 text-[#0967ff]" />
            <span className="flex-1">{t('Use Doha')}</span>
            {catalogLocation.kind === 'doha' && <Check size={17} className="text-[#0967ff]" />}
          </button>
          {geoError && <p className="px-3 text-sm text-[#a02b39]" role="status">{t(geoError)}</p>}
        </div>
        <section className="mt-4 border-t border-[#dce8f7] pt-4">
          <h3 className="mb-1 px-3 text-sm font-extrabold">{t('Saved addresses')}</h3>
          {isLoggedIn ? <>
            {accountLoading && !catalogAddresses.length && <p className="px-3 py-2 text-sm text-[#526482]" role="status">{t('Loading saved addresses…')}</p>}
            {addressError && <p className="px-3 py-2 text-sm text-[#526482]" role="status">
              {t('Saved addresses couldn’t load.')} <button type="button" className="font-bold text-[#0967ff] underline" onClick={() => void refreshAccount()}>{t('Try again')}</button>
            </p>}
            {!accountLoading && !addressError && !catalogAddresses.length &&
              <p className="px-3 py-2 text-sm text-[#526482]">{t('No saved addresses yet.')}</p>}
            {catalogAddresses.map(address => {
              const hasPoint = Boolean(savedCatalogPoint(address))
              return <button type="button" key={address.id} className={row} disabled={!hasPoint} aria-pressed={selected === address.id}
                onClick={() => select({ kind: 'saved', addressId: address.id })}>
                <MapPin size={17} className="shrink-0 text-[#557293]" />
                <span className="min-w-0 flex-1">
                  <span className="block break-words"><bdi>{addressLabel(address, locale, t)}</bdi></span>
                  <span className="block break-words text-xs font-medium text-[#526482]"><bdi>{addressLine(address, locale)}</bdi></span>
                  {!hasPoint && <span className="block text-xs font-medium text-[#526482]">{t('Add a map pin in Saved addresses to browse from this location.')}</span>}
                </span>
                {selected === address.id && <Check size={17} className="shrink-0 text-[#0967ff]" />}
              </button>
            })}
            <button type="button" className="mt-2 rounded-lg px-3 py-2 text-sm font-bold text-[#0967ff] hover:bg-blue-50"
              onClick={() => { dialog.current?.close(); navigate('addresses') }}>{t('Manage saved addresses')}</button>
          </> : <button type="button" className="mt-1 rounded-lg px-3 py-2 text-sm font-bold text-[#0967ff] hover:bg-blue-50"
            onClick={() => { dialog.current?.close(); navigate('login') }}>{t('Sign in to use saved addresses')}</button>}
        </section>
      </div>
    </dialog>
  </>
}
