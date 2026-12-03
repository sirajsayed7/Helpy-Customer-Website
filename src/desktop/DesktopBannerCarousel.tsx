import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import type { Screen } from '../context/NavContext'
import { useHelpyData, type LiveBanner } from '../context/HelpyDataContext'
import { customerDirection, useCustomerLanguage } from '../lib/customerLanguage'

type Navigate = (screen: Screen, params?: any) => void

const copy = {
  en: { loading: 'Loading featured offers…', region: 'Featured services and offers', carousel: 'carousel',
    previous: 'Previous banner', next: 'Next banner', open: 'Open offer', pause: 'Pause automatic banner rotation', resume: 'Resume automatic banner rotation' },
  ar: { loading: 'جارٍ تحميل العروض المميّزة…', region: 'الخدمات والعروض المميّزة', carousel: 'عرض دوّار',
    previous: 'العرض السابق', next: 'العرض التالي', open: 'فتح العرض', pause: 'إيقاف التبديل التلقائي للعروض', resume: 'استئناف التبديل التلقائي للعروض' },
}

const motionPreference = '(prefers-reduced-motion: reduce)'
const normalizeIndex = (index: number, count: number) => count * 2 + (((index % count) + count) % count)
const navigationButton = 'absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/25 bg-[#071b52]/70 text-white shadow-lg backdrop-blur-md transition-opacity hover:bg-[#071b52]/90 focus-visible:opacity-100 group-hover/carousel:opacity-100 [@media(hover:hover)]:opacity-0'

export default function DesktopBannerCarousel({ navigate }: { navigate: Navigate }) {
  const locale = useCustomerLanguage()
  const rtl = locale === 'ar'
  const t = copy[locale]
  const { banners, services, loading } = useHelpyData()
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const animationRef = useRef<number | null>(null)
  const activeRef = useRef(0)
  const hovered = useRef(false)
  const focused = useRef(false)
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const [reducedMotion, setReducedMotion] = useState(() => typeof window !== 'undefined' && window.matchMedia(motionPreference).matches)
  const [visible, setVisible] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches ? 3 : typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches ? 2 : 1)
  const loopBanners = useMemo(() => [...banners, ...banners, ...banners, ...banners, ...banners], [banners])
  const count = banners.length
  const updateActive = useCallback((index: number) => {
    activeRef.current = index
    setActive(index)
  }, [])

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1280px)')
    const tablet = window.matchMedia('(min-width: 1024px)')
    const motion = window.matchMedia(motionPreference)
    const sync = () => {
      setVisible(desktop.matches ? 3 : tablet.matches ? 2 : 1)
      setReducedMotion(motion.matches)
    }
    sync()
    desktop.addEventListener('change', sync)
    tablet.addEventListener('change', sync)
    motion.addEventListener('change', sync)
    return () => {
      desktop.removeEventListener('change', sync)
      tablet.removeEventListener('change', sync)
      motion.removeEventListener('change', sync)
    }
  }, [])

  const scrollToBanner = useCallback((index: number, instant = false) => {
    const scroller = scrollerRef.current
    const target = scroller?.children[index] as HTMLElement | undefined
    if (!scroller || !target || !count) return
    if (animationRef.current !== null) window.cancelAnimationFrame(animationRef.current)
    const positionOf = (item: HTMLElement) => {
      const bounds = item.getBoundingClientRect()
      const viewport = scroller.getBoundingClientRect()
      return scroller.scrollLeft + (rtl ? bounds.right - viewport.right : bounds.left - viewport.left)
    }
    const finish = () => {
      const reset = index < count || index >= count * 4 ? normalizeIndex(index, count) : index
      const resetTarget = scroller.children[reset] as HTMLElement | undefined
      if (resetTarget) {
        scroller.scrollLeft = positionOf(resetTarget)
        updateActive(reset)
      }
      animationRef.current = null
    }
    if (instant || reducedMotion) {
      finish()
      return
    }
    const start = scroller.scrollLeft
    const end = positionOf(target)
    const startedAt = performance.now()
    const animate = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / 880)
      const eased = progress < .5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2
      scroller.scrollLeft = start + (end - start) * eased
      if (progress < 1) animationRef.current = window.requestAnimationFrame(animate)
      else finish()
    }
    animationRef.current = window.requestAnimationFrame(animate)
  }, [count, reducedMotion, rtl, updateActive])

  useLayoutEffect(() => {
    if (!count) return
    scrollToBanner(normalizeIndex(activeRef.current, count), true)
    return () => {
      if (animationRef.current !== null) window.cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
  }, [count, visible, scrollToBanner])

  useEffect(() => {
    if (count < 2 || reducedMotion || paused) return
    const timer = window.setInterval(() => {
      if (!hovered.current && !focused.current && animationRef.current === null && document.visibilityState === 'visible') {
        scrollToBanner(activeRef.current + 1)
      }
    }, 4200)
    return () => window.clearInterval(timer)
  }, [count, reducedMotion, paused, scrollToBanner])

  const move = (direction: number) => {
    if (count > 1 && animationRef.current === null) scrollToBanner(activeRef.current + direction)
  }

  const targetFor = (banner: LiveBanner) => {
    if (banner.targetType !== 'service') return undefined
    const bannerName = banner.name.toLowerCase().replace(/[^a-z0-9]/g, '')
    return services.find(item => {
      const targetMatches = item.serviceId === banner.serviceId || item.serviceId === banner.targetId || item.serviceVendorMapId === banner.targetId
      const serviceName = `${item.name}${item.provider}`.toLowerCase().replace(/[^a-z0-9]/g, '')
      return targetMatches && Boolean(bannerName) && (serviceName.includes(bannerName) || bannerName.includes(serviceName))
    })
  }

  if (loading && !count) return <section role="status" className="grid h-[230px] place-items-center rounded-[24px] bg-white ring-1 ring-[#e5edf8] sm:h-[250px] lg:h-[230px] xl:h-[236px]"><span className="text-sm font-black text-[#71809a]">{t.loading}</span></section>
  if (!count) return null

  return <section
    className="group/carousel relative h-[230px] overflow-hidden sm:h-[250px] lg:h-[230px] xl:h-[236px]"
    lang={locale}
    dir={customerDirection(locale)}
    aria-roledescription={t.carousel}
    aria-label={t.region}
    onMouseEnter={() => { hovered.current = true }}
    onMouseLeave={() => { hovered.current = false }}
    onFocusCapture={() => { focused.current = true }}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) focused.current = false }}
  >
    {count > 1 && <div onKeyDown={event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      move((event.key === 'ArrowLeft') === rtl ? 1 : -1)
    }}>
      {!reducedMotion && <button type="button" onClick={() => setPaused(value => !value)}
        className="absolute bottom-2 start-1/2 z-10 grid h-8 w-8 ltr:-translate-x-1/2 rtl:translate-x-1/2 place-items-center rounded-full border border-white/50 bg-[#071b52]/85 text-white hover:bg-[#071b52]"
        aria-label={paused ? t.resume : t.pause}>{paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}</button>}
      <button type="button" onClick={() => move(-1)} className={navigationButton + ' start-4 z-10'} aria-label={t.previous}><ChevronLeft className="rtl:rotate-180" size={22} aria-hidden="true" /></button>
      <button type="button" onClick={() => move(1)} className={navigationButton + ' end-4 z-10'} aria-label={t.next}><ChevronRight className="rtl:rotate-180" size={22} aria-hidden="true" /></button>
    </div>}
    <div ref={scrollerRef} className="banner-carousel-scroller grid h-full grid-flow-col auto-cols-[100%] gap-4 overflow-x-hidden bg-transparent lg:auto-cols-[calc((100%-1rem)/2)] xl:auto-cols-[calc((100%-2rem)/3)]">
      {loopBanners.map((banner, index) => {
        const target = targetFor(banner)
        const visibleBanner = index >= active && index < active + visible
        return <button
          key={`${banner.id}-${index}`}
          type="button"
          disabled={!target}
          onClick={() => target && navigate('service-detail', { service: target })}
          className="relative h-full min-w-0 overflow-hidden rounded-[24px] bg-[#071b52] text-start shadow-lg shadow-blue-200/50 disabled:cursor-default focus-visible:outline-offset-[-4px]"
          aria-label={target ? `${banner.name}. ${t.open}.` : banner.name}
          aria-current={index === active ? 'true' : undefined}
          aria-hidden={visibleBanner ? undefined : true}
          tabIndex={target && visibleBanner ? 0 : -1}
        >
          {failedImages[banner.image] ? <span className="grid h-full place-items-center px-5 text-center text-lg font-extrabold text-white">{banner.name}</span>
            : <img src={banner.image} alt="" draggable={false} fetchPriority={index >= count * 2 && index < count * 2 + 3 ? 'high' : 'auto'}
                onError={() => setFailedImages(images => images[banner.image] ? images : { ...images, [banner.image]: true })}
                className="h-full w-full object-contain object-center" />}
          <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/15"/>
        </button>
      })}
    </div>
  </section>
}
