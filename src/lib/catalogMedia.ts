import type { LiveService } from '../context/HelpyDataContext'

type CatalogPhoto = { key: string; sources: string[]; priority: number }

export function catalogPhotoUrl(value: unknown): string {
  if (value && typeof value === 'object') {
    const row = value as Record<string, unknown>
    return catalogPhotoUrl(row.url ?? row.image_url ?? row.image ?? row.path)
  }
  if (typeof value !== 'string') return ''
  const source = value.trim()
  if (!/^https?:\/\//i.test(source)) return ''
  try {
    const url = new URL(source)
    if (url.username || url.password || url.pathname === '/' || /\/(?:default[-_]?image|deafult_user|default_user|placeholder|no[-_]?image)\./i.test(url.pathname)) return ''
    return url.href
  } catch {
    return ''
  }
}

function photoKey(source: string) {
  const { host, pathname } = new URL(source)
  const setupFile = pathname.match(/^(.*\/service_setup)\/(?:main|\d+_\d+)\/([^/]+)$/i)
  return setupFile ? host + setupFile[1] + '/' + setupFile[2] : source
}

function storedPhotos(images: unknown, filenames: unknown) {
  const names = typeof filenames === 'string' ? filenames.split(',') : []
  const stored = (Array.isArray(images) ? images : [images]).flatMap((value, index) => {
    const source = catalogPhotoUrl(value)
    if (source) return [source]
    const filename = names[index]?.trim()
    const storageRoot = typeof value === 'string' && value.trim().match(/^(https?:\/\/[^/?#]+)\/?$/i)
    if (!storageRoot || !filename || !/^[\w.-]+\.(?:avif|bmp|gif|heic|jpe?g|png|svg|tiff?|webp)$/i.test(filename)) return []
    const restored = catalogPhotoUrl(storageRoot[1] + '/service_setup/main/' + encodeURIComponent(filename))
    return restored ? [restored] : []
  })
  return [...stored, ...names.map(catalogPhotoUrl).filter(Boolean)]
}

function recordPhotoLayers(row: Record<string, unknown>) {
  return [
    storedPhotos(row.all_service_images, row.service_image),
    [row.service_image_url, row.service_setup_image_url, row.image_url, row.image].flatMap(value =>
      (Array.isArray(value) ? value : [value]).map(catalogPhotoUrl).filter(Boolean)),
    storedPhotos(row.all_service_images_small, row.service_image_small),
  ]
}

function servicePhotoLayers({ raw, image }: LiveService) {
  const nested = raw.service && typeof raw.service === 'object' ? recordPhotoLayers(raw.service as Record<string, unknown>) : []
  return [...recordPhotoLayers(raw), ...nested, [catalogPhotoUrl(image)]]
}

export function servicePhotos(service: LiveService, initial?: LiveService): CatalogPhoto[] {
  const photos = new Map<string, CatalogPhoto>()
  const layers = servicePhotoLayers(service)
  if (initial && initial !== service) layers.push(...servicePhotoLayers(initial))
  // The API can supply independently named thumbnails and generic service art.
  // Use them only when the higher-priority images are unavailable.
  layers.forEach((layer, priority) => {
    for (const source of layer) {
      if (!source) continue
      const key = photoKey(source)
      const match = photos.get(key)
      if (!match) photos.set(key, { key, sources: [source], priority })
      else if (!match.sources.includes(source)) match.sources.push(source)
    }
  })
  return Array.from(photos.values())
}

export function storefrontCoverSources(groups: Array<{ services: LiveService[] }>, logo: string) {
  const samples = groups.flatMap(group => group.services.slice(0, 3)).slice(0, 6).map(service => {
    const photos = servicePhotos(service)
    return photos.filter(photo => photo.priority === photos[0].priority)
  })
  const lead = samples[0] ?? []
  const candidates = [...lead.slice(1, 4), ...samples.flatMap(photos => photos.slice(0, 1))]
  return [...new Set(candidates.flatMap(photo => photo.sources.filter(source => source !== logo)))].slice(0, 8)
}
