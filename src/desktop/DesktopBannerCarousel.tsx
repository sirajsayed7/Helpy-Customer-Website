import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Screen } from '../context/NavContext'
import { useHelpyData, type LiveBanner } from '../context/HelpyDataContext'
import { customerDirection } from '../lib/customerLanguage'
import { localizedCatalogField, useDiscoveryText } from '../lib/desktopDiscoveryText'

type Navigate = (screen: Screen, params?: any) => void

function isGiveawayHomepageBanner(banner: LiveBanner) {
  if (banner.targetId !== 0 || banner.serviceId !== 0 || !banner.redirectUrl) return false
  const name = localizedCatalogField(banner.raw, 'name', 'en') || banner.name
  if (name.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ') !== 'helpy giveaway campaign') return false
  try {
    const url = new URL(banner.redirectUrl)
    return (url.origin === 'https://www.helpy.qa' || url.origin === 'https://helpy.qa') && url.href === url.origin + '/'
  } catch {
    return false
  }
}

export default function DesktopBannerCarousel({ navigate }: { navigate: Navigate }) {
  const { locale, t } = useDiscoveryText()
  const rtl = locale === 'ar'
  const { banners, services, loading } = useHelpyData()
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const animationRef = useRef<number | null>(null)
  const motionRef = useRef<number | null>(null)
  const isAnimatingRef = useRef(false)
  const activeRef = useRef(0)
  const pausedRef = useRef(false)
  const [active, setActive] = useState(0)
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const [visible, setVisible] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches ? 3 : typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches ? 2 : 1)
  const loopBanners = useMemo(() => [...banners, ...banners, ...banners, ...banners, ...banners], [banners])
  const normalizeIndex = (index: number) => banners.length * 2 + (((index % banners.length) + banners.length) % banners.length)

  const updateActive = (index: number) => {
    activeRef.current = index
    setActive(index)
  }

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1280px)')
    const tablet = window.matchMedia('(min-width: 1024px)')
    const sync = () => setVisible(desktop.matches ? 3 : tablet.matches ? 2 : 1)
    sync()
    desktop.addEventListener('change', sync)
    tablet.addEventListener('change', sync)
    return () => {
      desktop.removeEventListener('change', sync)
      tablet.removeEventListener('change', sync)
    }
  }, [])

  const scrollToBanner = (index: number, behavior: ScrollBehavior = 'smooth') => {
    const scroller = scrollerRef.current
    const target = scroller?.children[index] as HTMLElement | undefined
    if (!scroller || !target) return
    if (animationRef.current) window.cancelAnimationFrame(animationRef.current)
    const positionOf = (item: HTMLElement) => {
      const bounds = item.getBoundingClientRect()
      const viewport = scroller.getBoundingClientRect()
      return scroller.scrollLeft + (rtl ? bounds.right - viewport.right : bounds.left - viewport.left)
    }
    if (behavior === 'auto') {
      scroller.scrollLeft = positionOf(target)
      updateActive(index)
      animationRef.current = null
      isAnimatingRef.current = false
      return
    }
    const start = scroller.scrollLeft
    const end = positionOf(target)
    const duration = 880
    const startedAt = performance.now()
    isAnimatingRef.current = true
    const animate = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = progress < .5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2
      scroller.scrollLeft = start + (end - start) * eased
      if (progress < 1) {
        animationRef.current = window.requestAnimationFrame(animate)
        return
      }
      const reset = index < banners.length || index >= banners.length * 4 ? normalizeIndex(index) : index
      const resetTarget = scroller.children[reset] as HTMLElement | undefined
      if (resetTarget) {
        scroller.scrollLeft = positionOf(resetTarget)
        updateActive(reset)
      }
      isAnimatingRef.current = false
      animationRef.current = null
    }
    updateActive(index)
    animationRef.current = window.requestAnimationFrame(animate)
  }

  useEffect(() => {
    if (!banners.length) return
    banners.forEach(banner => { const image = new Image(); image.src = banner.image })
    scrollToBanner(banners.length * 2, 'auto')
    return () => {
      if (animationRef.current) window.cancelAnimationFrame(animationRef.current)
      if (motionRef.current) window.clearInterval(motionRef.current)
    }
  }, [banners, rtl])

  useEffect(() => {
    if (!banners.length) return
    window.requestAnimationFrame(() => scrollToBanner(normalizeIndex(activeRef.current), 'auto'))
  }, [visible, banners.length, rtl])

  useEffect(() => {
    if (banners.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    motionRef.current = window.setInterval(() => {
      if (!pausedRef.current && !isAnimatingRef.current) scrollToBanner(activeRef.current + 1)
    }, 4200)
    return () => {
      if (motionRef.current) window.clearInterval(motionRef.current)
      motionRef.current = null
    }
  }, [banners.length, visible, rtl])

  const move = (direction: number) => {
    if (!isAnimatingRef.current) scrollToBanner(activeRef.current + direction)
  }

  const targetFor = (banner: LiveBanner) => {
    if (banner.targetType === 'giveaway') return () => navigate('giveaway')
    if (banner.targetType === 'vendor' && banner.targetId > 0) return () => navigate('business-detail', { vendorId: banner.targetId })
    if (banner.targetType === 'url' && /^https?:\/\//i.test(banner.redirectUrl || '')) {
      // The current campaign banner uses Helpy’s bare homepage as its URL.
      if (isGiveawayHomepageBanner(banner)) return () => navigate('giveaway')
      return () => window.open(banner.redirectUrl, '_blank', 'noopener,noreferrer')
    }
    if (banner.targetType && banner.targetType !== 'service') return undefined
    const normalized = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
    const bannerNames = [banner.name, localizedCatalogField(banner.raw, 'name', 'en')].map(normalized).filter(Boolean)
    const byName = services.find(item => {
      const targetMatches = item.serviceId === banner.serviceId || item.serviceId === banner.targetId || item.serviceVendorMapId === banner.targetId
      if (!targetMatches) return false
      const creator = item.raw.created_by && typeof item.raw.created_by === 'object' ? item.raw.created_by as Record<string, unknown> : {}
      const serviceNames = [
        item.name + item.provider,
        localizedCatalogField(item.raw, 'name', 'en') + localizedCatalogField(creator, 'name', 'en'),
      ].map(normalized).filter(Boolean)
      return bannerNames.some(bannerName => serviceNames.some(serviceName => serviceName.includes(bannerName) || bannerName.includes(serviceName)))
    })
    const service = byName || (banner.targetId > 0 && services.find(item => item.serviceVendorMapId === banner.targetId))
      || (banner.serviceId > 0 && services.find(item => item.serviceId === banner.serviceId))
    if (service) return () => navigate('service-detail', { service })
  }

  if (loading && !banners.length) return <section className="grid h-[230px] place-items-center rounded-[24px] bg-white ring-1 ring-[#e5edf8] sm:h-[250px] lg:h-[230px] xl:h-[236px]"><span className="text-sm font-black text-[#71809a]">{t('Loading offers…')}</span></section>
  if (!banners.length) return null

  return <section
    className="group/carousel relative h-[230px] overflow-hidden sm:h-[250px] lg:h-[230px] xl:h-[236px]"
    dir={customerDirection(locale)}
    aria-roledescription={t('Carousel')}
    aria-label={t('Featured services and offers')}
    onMouseEnter={() => { pausedRef.current = true }}
    onMouseLeave={() => { pausedRef.current = false }}
    onFocusCapture={() => { pausedRef.current = true }}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) pausedRef.current = false }}
    onKeyDown={event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      move((event.key === 'ArrowLeft') === rtl ? 1 : -1)
    }}
  >
    <div ref={scrollerRef} className="banner-carousel-scroller grid h-full grid-flow-col auto-cols-[100%] gap-4 overflow-x-hidden bg-transparent lg:auto-cols-[calc((100%-1rem)/2)] xl:auto-cols-[calc((100%-2rem)/3)]">
      {loopBanners.map((banner, index) => {
        const target = targetFor(banner)
        return <button
          key={`${banner.id}-${index}`}
          disabled={!target}
          onClick={target}
          className="relative h-full min-w-0 overflow-hidden rounded-[24px] bg-[#071b52] text-start shadow-lg shadow-blue-200/50 disabled:cursor-default"
          aria-label={target ? t('{name}. Open offer.', { name: banner.name }) : banner.name}
          aria-current={index === active ? 'true' : undefined}
          aria-hidden={index < active || index >= active + visible ? true : undefined}
          tabIndex={target && index >= active && index < active + visible ? 0 : -1}
        >
          {failedImages[banner.image] ? <span className="grid h-full place-items-center px-5 text-center text-lg font-extrabold text-white">{banner.name}</span>
            : <img src={banner.image} alt={banner.name} draggable={false}
                fetchPriority={index >= banners.length * 2 && index < banners.length * 2 + 3 ? 'high' : 'auto'}
                onError={() => setFailedImages(images => images[banner.image] ? images : { ...images, [banner.image]: true })}
                className="h-full w-full object-contain object-center" />}
          <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/15"/>
        </button>
      })}
    </div>
    <button onClick={() => move(-1)} className="absolute start-4 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/25 bg-[#071b52]/55 text-white opacity-0 shadow-lg backdrop-blur-md transition duration-300 hover:bg-[#071b52]/80 focus:opacity-100 group-hover/carousel:opacity-100" aria-label={t('Previous banner')}><ChevronLeft size={22} className="rtl:rotate-180" aria-hidden="true" /></button>
    <button onClick={() => move(1)} className="absolute end-4 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/25 bg-[#071b52]/55 text-white opacity-0 shadow-lg backdrop-blur-md transition duration-300 hover:bg-[#071b52]/80 focus:opacity-100 group-hover/carousel:opacity-100" aria-label={t('Next banner')}><ChevronRight size={22} className="rtl:rotate-180" aria-hidden="true" /></button>
  </section>
}
