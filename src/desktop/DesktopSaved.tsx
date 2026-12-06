import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Heart } from 'lucide-react'
import { getHelpyAccessToken, hasHelpyUserSession, helpyApi } from '../api/helpy'
import { mapService, type LiveService } from '../context/HelpyDataContext'
import { useNav } from '../context/NavContext'
import { type CustomerLanguage } from '../lib/customerLanguage'
import { useDiscoveryText } from '../lib/desktopDiscoveryText'

type SavedKind = 'services' | 'providers'
type SavedItems = Record<SavedKind, number[]>
type AccountFavorites = {
  ids: number[]
  services: LiveService[]
  providerIds: Map<number, number>
}
type AccountState = { token: string; locale: CustomerLanguage; data?: AccountFavorites; loading: boolean; failed: boolean }
type SavedContextValue = {
  saved: SavedItems
  browserServiceIds: number[]
  account: { signedIn: boolean; loading: boolean; failed: boolean; services: LiveService[]; refresh: () => void }
  saving: boolean
  toggle: (kind: SavedKind, id: number, vendorId?: number, deviceOnly?: boolean) => void
}

const key = 'helpy-web-saved-v1'
const context = createContext<SavedContextValue | null>(null)
const empty: SavedItems = { services: [], providers: [] }
const validId = (value: unknown) => {
  const id = typeof value === 'number' || typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : 0
  return Number.isSafeInteger(id) && id > 0 ? id : 0
}
const sanitize = (items: unknown) => Array.isArray(items)
  ? [...new Set(items.filter((id): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id > 0))]
  : []

function read(value: string | null): SavedItems {
  try {
    const parsed = JSON.parse(value || 'null')
    return { services: sanitize(parsed?.services), providers: sanitize(parsed?.providers) }
  } catch {
    return empty
  }
}

function favoritesFromRows(rows: Record<string, unknown>[], locale: CustomerLanguage): AccountFavorites {
  const providerIds = new Map<number, number>()
  const services = new Map<number, LiveService>()
  for (const row of rows) {
    const id = validId(row.service_vendor_mapp_id)
    if (!id || providerIds.has(id)) continue
    const candidate = row.service_setup
    const setup = candidate && typeof candidate === 'object' && !Array.isArray(candidate) ? candidate as Record<string, unknown> : undefined
    const service = setup && validId(setup.service_vendor_mapp_id) === id ? mapService(setup, [], locale) : undefined
    const providerId = service?.vendorId || validId(row.provider_id)
    providerIds.set(id, providerId)
    if (service) services.set(id, { ...service, vendorId: providerId })
  }
  return { ids: [...providerIds.keys()], services: [...services.values()], providerIds }
}

function activeToken() {
  return hasHelpyUserSession() ? getHelpyAccessToken() : null
}

export function DesktopSavedProvider({ children }: { children: ReactNode }) {
  const { t, locale } = useDiscoveryText()
  const { isLoggedIn, sessionRevision } = useNav()
  const token = isLoggedIn ? activeToken() : null
  const [browserSaved, setBrowserSaved] = useState(() => {
    try { return read(window.localStorage.getItem(key)) } catch { return empty }
  })
  const [persistent, setPersistent] = useState(true)
  const [state, setState] = useState<AccountState>()
  const [savePending, setSavePending] = useState<string>()
  const [saveError, setSaveError] = useState<string>()
  const reading = useRef<AbortController>()
  const writing = useRef<AbortController>()
  const current = token && state?.token === token && state.locale === locale ? state : undefined

  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === key || event.key === null) setBrowserSaved(read(event.newValue)) }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const refresh = useCallback(async () => {
    if (!token || activeToken() !== token || reading.current || writing.current || document.hidden) return
    const controller = new AbortController()
    reading.current = controller
    const ownsRequest = () => !controller.signal.aborted && activeToken() === token
    setState(previous => previous?.token === token && previous.locale === locale && previous.data
      ? previous : { token, locale, loading: true, failed: false })
    try {
      const rows = await helpyApi.getFavorites({ accessToken: token, signal: controller.signal, serviceSetupImageSize: '375_240' })
      if (ownsRequest()) {
        setState({ token, locale, data: favoritesFromRows(rows, locale), loading: false, failed: false })
        setSaveError(undefined)
      }
    } catch {
      if (ownsRequest()) setState(previous => ({
        token, locale, data: previous?.token === token && previous.locale === locale ? previous.data : undefined,
        loading: false, failed: true,
      }))
    } finally {
      if (reading.current === controller) reading.current = undefined
    }
  }, [locale, token])

  useEffect(() => {
    if (!token) return
    const visible = () => { void refresh() }
    visible()
    window.addEventListener('focus', visible)
    document.addEventListener('visibilitychange', visible)
    return () => {
      reading.current?.abort()
      reading.current = undefined
      writing.current?.abort()
      writing.current = undefined
      setSavePending(undefined)
      setSaveError(undefined)
      window.removeEventListener('focus', visible)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [refresh, token, sessionRevision])

  const toggleBrowser = (kind: SavedKind, id: number) => {
    const currentIds = browserSaved[kind]
    const next = { ...browserSaved, [kind]: currentIds.includes(id) ? currentIds.filter(item => item !== id) : [id, ...currentIds] }
    setBrowserSaved(next)
    try { window.localStorage.setItem(key, JSON.stringify(next)) }
    catch { setPersistent(false) }
  }

  const toggleAccount = async (id: number, vendorId?: number) => {
    if (!token || activeToken() !== token || !current?.data || current.failed || writing.current) return
    const providerId = validId(vendorId) || current.data.providerIds.get(id) || 0
    if (!providerId) return
    const desired = !current.data.ids.includes(id)
    const controller = new AbortController()
    writing.current = controller
    reading.current?.abort()
    reading.current = undefined
    const ownsRequest = () => !controller.signal.aborted && activeToken() === token
    const getSnapshot = async () => favoritesFromRows(await helpyApi.getFavorites({
      accessToken: token, signal: controller.signal, serviceSetupImageSize: '375_240',
    }), locale)
    const publish = (data: AccountFavorites) => setState({ token, locale, data, loading: false, failed: false })
    setSavePending(token)
    setSaveError(undefined)
    try {
      const change = async () => {
        if (!ownsRequest()) return
        const before = await getSnapshot()
        if (!ownsRequest()) return
        if (before.ids.includes(id) === desired) { publish(before); return }
        const profile = await helpyApi.getUserProfile({ accessToken: token, signal: controller.signal })
        if (!ownsRequest()) return
        const userId = validId(profile.id ?? profile.user_id)
        if (!userId) throw new Error('Missing account ID')
        // This endpoint toggles presence. Read it back even if the response was lost.
        try {
          await helpyApi.toggleFavoriteService({ accessToken: token, userId, serviceVendorMapId: id, providerId, signal: controller.signal })
        } catch {
          if (!ownsRequest()) return
        }
        const after = await getSnapshot()
        if (!ownsRequest()) return
        publish(after)
        if (after.ids.includes(id) !== desired) setSaveError(token)
      }
      if (navigator.locks) await navigator.locks.request('helpy-account-favorites', { signal: controller.signal }, change)
      else await change()
    } catch {
      if (ownsRequest()) {
        setState(previous => previous?.token === token ? { ...previous, failed: true, loading: false } : previous)
        setSaveError(token)
      }
    } finally {
      if (writing.current === controller) {
        writing.current = undefined
        setSavePending(undefined)
      }
    }
  }

  const toggle: SavedContextValue['toggle'] = (kind, id, vendorId, deviceOnly) => {
    if (!validId(id)) return
    if (kind === 'services' && !deviceOnly && token) void toggleAccount(id, vendorId)
    else toggleBrowser(kind, id)
  }
  const saved = token ? { ...browserSaved, services: current?.data?.ids ?? empty.services } : browserSaved
  return <context.Provider value={{ saved, browserServiceIds: browserSaved.services, toggle,
    account: { signedIn: !!token, loading: !!token && (!current || current.loading), failed: !!current?.failed,
      services: current?.data?.services ?? [], refresh },
    saving: Boolean(token && savePending === token),
  }}>
    {children}
    {!persistent && <p className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-sm rounded-xl bg-[#102044] p-3 text-sm text-white" role="status">
      {t('Your browser couldn’t save this change. It will last until you leave the site.')}
    </p>}
    {token && saveError === token && <p className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-sm rounded-xl bg-[#102044] p-3 text-sm text-white" role="alert">
      {t('Your saved services couldn’t be updated.')} <button type="button" onClick={() => void refresh()} className="font-bold underline">{t('Refresh saved services')}</button>
    </p>}
  </context.Provider>
}

export function useDesktopSaved() {
  const value = useContext(context)
  if (!value) throw new Error('Saved items are unavailable outside the website.')
  return value
}

export function SaveButton({ kind, id, name, vendorId, deviceOnly }: { kind: SavedKind; id: number; name: string; vendorId?: number; deviceOnly?: boolean }) {
  const { t } = useDiscoveryText()
  const { account, browserServiceIds, saved, saving, toggle } = useDesktopSaved()
  const isSaved = (kind === 'services' && deviceOnly ? browserServiceIds : saved[kind]).includes(id)
  const disabled = kind === 'services' && !deviceOnly && account.signedIn && (account.loading || account.failed || saving)
  return <button type="button" aria-label={t(isSaved ? 'Remove from saved: {name}' : 'Save: {name}', { name })} aria-pressed={isSaved}
    disabled={disabled}
    className={'inline-grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition-colors disabled:opacity-55 ' +
      (isSaved ? 'border-pink-100 bg-pink-50 text-[#cd3160]' : 'border-[#dce8f7] bg-white text-[#526482] hover:bg-[#edf5ff]')}
    onClick={() => toggle(kind, id, vendorId, deviceOnly)}>
    <Heart size={17} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
  </button>
}
