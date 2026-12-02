import { ChevronLeft, ChevronRight, Image as ImageIcon, Maximize2, PackageOpen, ShoppingBag, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { LiveService } from '../context/HelpyDataContext'
import { servicePhotos } from '../lib/catalogMedia'
import { useCustomerLanguage } from '../lib/customerLanguage'

const strings = {
  en: {
    photos: 'Service photos', open: 'Enlarge photo', close: 'Close photo gallery',
    previous: 'Previous photo', next: 'Next photo', empty: 'No service photos available',
    position: (current: number, total: number) => `Photo ${current} of ${total}`,
    description: (name: string, index: number) => `${name} · Photo ${index}`,
  },
  ar: {
    photos: 'صور الخدمة', open: 'تكبير الصورة', close: 'إغلاق معرض الصور',
    previous: 'الصورة السابقة', next: 'الصورة التالية', empty: 'لا توجد صور متاحة للخدمة',
    position: (current: number, total: number) => `الصورة ${current} من ${total}`,
    description: (name: string, index: number) => `${name} · الصورة ${index}`,
  },
}
const iconButton = 'grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#dce8f7] bg-white text-[#194c88] shadow-sm hover:bg-[#eef5ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0967ff]'

function useAvailablePhotos(service: LiveService, initial?: LiveService) {
  const [failed, setFailed] = useState<Set<string>>(() => new Set())
  const available = servicePhotos(service, initial).flatMap(photo => {
    const source = photo.sources.find(candidate => !failed.has(candidate))
    return source ? [{ key: photo.key, priority: photo.priority, source }] : []
  })
  const photos = available.filter(photo => photo.priority === available[0].priority)
  return { photos, fail: (source: string) => setFailed(previous => previous.has(source) ? previous : new Set(previous).add(source)) }
}

export function StorefrontServicePreview({ service }: { service: LiveService }) {
  const { photos, fail } = useAvailablePhotos(service)
  const photo = photos[0]
  return photo
    ? <img className="absolute inset-0 h-full w-full object-contain" src={photo.source} alt="" loading="lazy" decoding="async"
      referrerPolicy="no-referrer" onError={() => fail(photo.source)} />
    : <PackageOpen size={32} className="text-[#6d8abd]" aria-hidden="true" />
}

export function StorefrontCover({ sources }: { sources: string[] }) {
  const [loaded, setLoaded] = useState('')
  const key = JSON.stringify(sources)
  useEffect(() => {
    const candidates = JSON.parse(key) as string[]
    if (!candidates.length) return
    let active = true
    let index = 0
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    const stop = () => {
      active = false
      image.onload = null
      image.onerror = null
    }
    const timer = window.setTimeout(stop, 2500)
    const loadNext = () => {
      if (active && index < candidates.length) image.src = candidates[index++]
    }
    image.onload = () => {
      if (active && image.naturalWidth >= 375 && image.naturalWidth / image.naturalHeight >= 1.4) {
        setLoaded(image.src)
        stop()
      } else loadNext()
    }
    image.onerror = loadNext
    loadNext()
    return () => { stop(); window.clearTimeout(timer) }
  }, [key])
  const image = sources.includes(loaded) ? loaded : ''
  return <div className="relative grid aspect-[2.15] w-full shrink-0 place-items-center overflow-hidden bg-[#e6f0fd] md:aspect-auto md:min-h-52 md:w-[40%]"
    aria-hidden="true">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_90%_5%,#c8e1fd,transparent_70%),linear-gradient(140deg,#f4f9ff,#e1eefd)]" />
    <div className="absolute -end-12 -top-28 size-72 rounded-full border-[26px] border-white/45" />
    <div className="absolute -bottom-32 start-12 size-60 rounded-full border-[22px] border-white/35" />
    {image && <img className="absolute inset-0 h-full w-full object-contain" src={image} alt="" referrerPolicy="no-referrer"
      onError={() => setLoaded('')} />}
  </div>
}

export function DesktopServiceGallery({ service, initial }: { service: LiveService; initial?: LiveService }) {
  const language = useCustomerLanguage()
  const t = strings[language]
  const title = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const [selected, setSelected] = useState('')
  const [expanded, setExpanded] = useState(false)
  const { photos, fail } = useAvailablePhotos(service, initial)
  const index = Math.max(0, photos.findIndex(photo => photo.key === selected))
  const photo = photos[index]
  const move = (step: number) => {
    if (photos.length > 1) setSelected(photos[(index + photos.length + step) % photos.length].key)
  }
  const moveWithArrow = (event: KeyboardEvent) => {
    if (photos.length < 2 || event.altKey || event.ctrlKey || event.metaKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
    event.preventDefault()
    move((event.key === 'ArrowRight' ? 1 : -1) * (language === 'ar' ? -1 : 1))
  }
  const close = () => {
    setExpanded(false)
    if (opener.current) opener.current.focus()
  }
  const buttons = <>
    <button type="button" aria-label={t.previous} className={iconButton} onClick={() => move(-1)}>
      <ChevronLeft size={19} className="rtl:rotate-180" aria-hidden="true" />
    </button>
    <span className="min-w-[6ch] text-center text-xs font-bold text-[#405577]" role="status">{t.position(index + 1, photos.length)}</span>
    <button type="button" aria-label={t.next} className={iconButton} onClick={() => move(1)}>
      <ChevronRight size={19} className="rtl:rotate-180" aria-hidden="true" />
    </button>
  </>
  return <div aria-label={t.photos} role="group" onKeyDown={moveWithArrow}>
    {photo ? <button type="button" ref={opener} aria-label={t.open} aria-haspopup="dialog"
      onClick={() => { dialog.current?.showModal(); setExpanded(true) }}
      className="group relative block aspect-[1.65] w-full cursor-zoom-in overflow-hidden rounded-2xl bg-[#eef5ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0967ff]">
      <img className="absolute inset-0 h-full w-full object-contain" src={photo.source}
        alt={t.description(service.name, index + 1)} decoding="async" referrerPolicy="no-referrer" onError={() => fail(photo.source)} />
      <span className={iconButton + ' absolute bottom-3 end-3'}><Maximize2 size={17} aria-hidden="true" /></span>
    </button> : <div className="grid aspect-[1.65] w-full place-items-center rounded-2xl bg-[#eef5ff]" role="img" aria-label={t.empty}>
      <ShoppingBag size={44} className="text-[#608bc6]" aria-hidden="true" />
    </div>}
    {photos.length > 1 && <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto p-1" role="group" aria-label={t.photos}>
        {photos.map((item, position) => <button type="button" key={item.key} aria-label={t.position(position + 1, photos.length)}
          aria-pressed={position === index} onClick={() => setSelected(item.key)}
          className={'h-12 w-16 shrink-0 overflow-hidden rounded-lg border bg-[#eef5ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0967ff] ' +
            (position === index ? 'border-[#0967ff] ring-1 ring-[#0967ff]' : 'border-[#dce8f7]')}>
          <img src={item.source} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => fail(item.source)}
            className="h-full w-full object-contain" />
        </button>)}
      </div>
      <div className="flex items-center gap-2">{buttons}</div>
    </div>}
    <dialog ref={dialog} aria-labelledby={title} onClose={close}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
      className="max-h-[94dvh] w-[92vw] max-w-5xl overflow-auto rounded-[28px] border border-white/70 bg-transparent p-0 text-[#0e203d] shadow-2xl backdrop:bg-[#0c2045]/75 backdrop:backdrop-blur-sm">
      {expanded && <div className="rounded-[27px] bg-white">
        <div className="flex items-center justify-between gap-3 p-3 sm:px-5">
          <h2 id={title} className="text-sm font-extrabold">{t.photos}</h2>
          <button type="button" autoFocus aria-label={t.close} className={iconButton} onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="relative grid h-[min(68dvh,680px)] w-full place-items-center overflow-hidden bg-[#eef5ff]">
          {photo ? <img className="absolute inset-0 h-full w-full object-contain" src={photo.source} alt={t.description(service.name, index + 1)}
            referrerPolicy="no-referrer" onError={() => fail(photo.source)} /> : <ImageIcon size={40} aria-label={t.empty} />}
        </div>
        {photos.length > 1 && <div className="flex items-center justify-center gap-3 p-3">{buttons}</div>}
      </div>}
    </dialog>
  </div>
}
