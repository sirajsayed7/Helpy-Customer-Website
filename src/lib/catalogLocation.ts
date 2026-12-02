export type CatalogPoint = { latitude: number; longitude: number }

type SavedPlace = { id: string; raw: Record<string, unknown> }
type CatalogProvider = { raw: Record<string, unknown>; services: Array<{ raw: Record<string, unknown> }> }

export type CatalogPreference =
  | { kind: 'doha' }
  | { kind: 'saved'; addressId: string }
  | { kind: 'current'; point: CatalogPoint }

export type CatalogLocation = CatalogPreference & { point: CatalogPoint }

export const dohaLocation = { kind: 'doha', point: { latitude: 25.2854, longitude: 51.531 } } as const

export function isQatarPoint({ latitude, longitude }: CatalogPoint) {
  // Match the range used by the saved-address editor.
  return latitude >= 24.4 && latitude <= 26.3 && longitude >= 50.6 && longitude <= 51.7
}

function coordinate(values: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = values[key]
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) continue
    const number = Number(value)
    if (Number.isFinite(number)) return number
  }
  return NaN
}

function pointFrom(values: Record<string, unknown>) {
  const point = {
    latitude: coordinate(values, ['latitude', 'latitute', 'lat']),
    longitude: coordinate(values, ['longitude', 'longtitude', 'lng', 'lon']),
  }
  return isQatarPoint(point) ? point : undefined
}

export function savedCatalogPoint({ raw }: SavedPlace) {
  const nested = raw.location
  return pointFrom(raw) ?? (nested && typeof nested === 'object' ? pointFrom(nested as Record<string, unknown>) : undefined)
}

export function resolveCatalogLocation(preference: CatalogPreference | undefined, addresses: SavedPlace[]): CatalogLocation {
  if (preference?.kind === 'doha') return dohaLocation
  if (preference?.kind === 'current' && isQatarPoint(preference.point)) return preference

  const pinned = addresses.flatMap(address => {
    const point = savedCatalogPoint(address)
    return point ? [{ address, point }] : []
  })
  const selected = (preference?.kind === 'saved' ? pinned.find(({ address }) => address.id === preference.addressId) : undefined)
    ?? pinned.find(({ address }) => Number(address.raw.is_default) === 1)
    ?? pinned[0]
  return selected ? { kind: 'saved', addressId: selected.address.id, point: selected.point } : dohaLocation
}

function preferenceKey(accountId: string) {
  return 'helpy_catalog_location_' + accountId
}

export function readCatalogPreference(accountId?: string): CatalogPreference | undefined {
  if (!accountId) return undefined
  try {
    const value = window.localStorage.getItem(preferenceKey(accountId))
    if (value === 'doha') return { kind: 'doha' }
    if (value?.startsWith('saved:') && value.length > 6) return { kind: 'saved', addressId: value.slice(6) }
  } catch { /* Browser storage is optional. */ }
}

export function saveCatalogPreference(accountId: string | undefined, preference: CatalogPreference) {
  if (!accountId || preference.kind === 'current') return
  try {
    window.localStorage.setItem(preferenceKey(accountId), preference.kind === 'doha' ? 'doha' : 'saved:' + preference.addressId)
  } catch { /* Keep the choice in memory when storage is blocked. */ }
}

let requestLocation = { point: dohaLocation.point as CatalogPoint, accountToken: null as string | null }

export function setCatalogRequestPoint(point: CatalogPoint, accountToken: string | null) {
  requestLocation = { point, accountToken }
}

export function getCatalogRequestPoint(accountToken: string | null) {
  return accountToken === requestLocation.accountToken ? requestLocation.point : dohaLocation.point
}

export function catalogPointKey(point: CatalogPoint) {
  return point.latitude + ':' + point.longitude
}

export function catalogProviderDistance(origin: CatalogPoint, provider: CatalogProvider) {
  const providerPoints = [provider.raw, ...provider.services.map(service => service.raw)].flatMap(raw => {
    return [raw, raw.profile, raw.vendor, raw.created_by, raw.location].flatMap(value => {
      if (!value || typeof value !== 'object') return []
      const point = pointFrom(value as Record<string, unknown>)
      return point ? [point] : []
    })
  })
  const radians = Math.PI / 180
  const distances = providerPoints.map(point => {
    const latitudeDelta = (point.latitude - origin.latitude) * radians
    const longitudeDelta = (point.longitude - origin.longitude) * radians
    const a = Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(origin.latitude * radians) * Math.cos(point.latitude * radians) * Math.sin(longitudeDelta / 2) ** 2
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)))
  })
  return distances.length ? Math.min(...distances) : undefined
}
