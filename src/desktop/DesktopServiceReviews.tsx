import { useEffect, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, MessageSquare, Star, UserRound } from 'lucide-react'
import { helpyApi, type HelpyServiceReview, type Paginated } from '../api/helpy'
import { useNav } from '../context/NavContext'
import { localizedAccountField, useAccountText } from '../lib/desktopAccountText'
import type { CustomerLanguage } from '../lib/customerLanguage'

const panel = 'rounded-2xl border border-[#dce8f7] bg-white p-5 shadow-sm md:p-6'
const ratings = [0, 5, 4, 3, 2, 1]
const pageButton = 'inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#dce8f7] bg-white px-3 text-sm font-bold text-[#0967ff] hover:bg-[#eef5ff] disabled:cursor-not-allowed disabled:opacity-50'

type ReviewResult = {
  key: string
  page?: Paginated<HelpyServiceReview>
}

export default function DesktopServiceReviews({ serviceId }: { serviceId: number }) {
  const { t } = useAccountText()
  const { navigate } = useNav()
  if (!Number.isSafeInteger(serviceId) || serviceId <= 0) return <section className={panel}>
    <h1 className="text-2xl font-extrabold">{t("Customer reviews")}</h1>
    <p className="mt-2 text-sm text-[#526482]">{t("Choose a service to see its reviews.")}</p>
    <button onClick={() => navigate('all-services')} className={pageButton + ' mt-4'}>{t("Browse services")}</button>
  </section>
  return <ServiceReviewList key={serviceId} serviceId={serviceId} />
}

function ServiceReviewList({ serviceId }: { serviceId: number }) {
  const { t, locale, number } = useAccountText()
  const { navigate } = useNav()
  const [service, setService] = useState<{ name: string; rating?: number; locale: CustomerLanguage }>()
  const [rating, setRating] = useState(0)
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<ReviewResult>()
  const key = [locale, rating, page, retry].join('/')
  const summary = service?.locale === locale ? service : undefined
  const current = result?.key === key ? result : undefined
  const currentPage = current?.page
  const hasMore = currentPage && page * currentPage.limit < currentPage.total_records

  useEffect(() => {
    const controller = new AbortController()
    void helpyApi.getVendorDetails(serviceId, controller.signal).then(value => {
      if (controller.signal.aborted || Number(value?.service_vendor_mapp_id) !== serviceId) return
      const title = localizedAccountField(value, locale, 'name')
      const average = Number(value.rating)
      setService({
        name: title,
        locale,
        rating: average >= 1 && average <= 5 ? average : undefined,
      })
    }).catch(() => { /* Reviews can load independently of the service headline. */ })
    return () => controller.abort()
  }, [serviceId, locale])

  useEffect(() => {
    const controller = new AbortController()
    void helpyApi.getReviews(serviceId, rating, { page, signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) setResult({ key, page: response })
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ key })
    })
    return () => controller.abort()
  }, [key, page, rating, serviceId])

  return <div className="mx-auto max-w-4xl space-y-4">
    <a href={`/?serviceVendorMapId=${serviceId}#service-detail`}
      onClick={event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        navigate('service-detail', { serviceVendorMapId: serviceId })
      }}
      className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-[#0967ff] hover:underline">
      <ArrowLeft size={16} aria-hidden="true" className="rtl:rotate-180" /> {t("Back to service")}
    </a>
    <header className={panel}>
      {summary?.name && <p className="text-sm font-bold text-[#0967ff]"><bdi>{summary.name}</bdi></p>}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-[-.045em] md:text-4xl">{t("Customer reviews")}</h1>
        {summary?.rating !== undefined && <span className="rounded-xl bg-[#fff8e9] px-3 py-2">
          <ReviewRating rating={summary.rating} />
        </span>}
      </div>
      <div role="group" aria-label={t("Filter by rating")} className="mt-5 flex flex-wrap gap-2 border-t border-[#e6eef8] pt-4">
        {ratings.map(value => <button key={value} type="button" aria-pressed={rating === value}
          aria-label={value ? t(value === 1 ? "{score} star" : "{score} stars", { score: number(value) }) : t("All ratings")}
          onClick={() => { setRating(value); setPage(1) }}
          className={'inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold ' +
            (rating === value ? 'bg-[#0967ff] text-white' : 'bg-[#f1f6fd] text-[#274367] hover:bg-[#e9f3ff]')}>
          {value ? <><Star size={13} aria-hidden="true" /> {number(value)}</> : t("All ratings")}
        </button>)}
      </div>
    </header>

    {!current ? <p className={panel + ' flex items-center gap-3 text-sm font-semibold text-[#526482]'} role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#c9deff] border-t-[#0967ff] motion-reduce:animate-none" aria-hidden="true" />
      {t('Loading reviews…')}
    </p> : !currentPage ? <div className={panel} role="alert">
      <p className="font-bold">{t("Reviews couldn’t load.")}</p>
      <button className={pageButton + ' mt-3'} onClick={() => setRetry(value => value + 1)}>{t("Try again")}</button>
    </div> : <>
      {currentPage.data.length ? <>
        <p role="status" className="text-sm font-semibold text-[#526482]">
          {t(currentPage.total_records === 1 ? '{count} review' : '{count} reviews', { count: number(currentPage.total_records) })}
        </p>
        <ul className="grid gap-3" aria-label={t("Customer reviews")}>
          {currentPage.data.map(review => <ReviewCard review={review} key={review.id} />)}
        </ul>
      </> : <section className={panel + ' text-center'} role="status">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#edf5ff] text-[#0967ff]"><MessageSquare size={22} aria-hidden="true" /></span>
        <h2 className="mt-3 text-lg font-bold">{t(page > 1 ? 'No reviews on this page' : rating ? 'No reviews with this rating' : 'No reviews yet')}</h2>
        {rating > 0 && <button className={pageButton + ' mt-3'} onClick={() => { setRating(0); setPage(1) }}>{t("See all ratings")}</button>}
      </section>}
      {(page > 1 || hasMore) && <nav aria-label={t("Review pages")} className="flex items-center justify-between gap-3">
        <button className={pageButton} disabled={page === 1} onClick={() => setPage(value => value - 1)}>
          <ChevronLeft size={16} aria-hidden="true" className="rtl:rotate-180" /> {t("Previous")}
        </button>
        <span className="text-sm font-semibold text-[#526482]">{t("Page {page}", { page: number(page) })}</span>
        <button className={pageButton} disabled={!hasMore} onClick={() => setPage(value => value + 1)}>
          {t("Next")} <ChevronRight size={16} aria-hidden="true" className="rtl:rotate-180" />
        </button>
      </nav>}
    </>}
  </div>
}

function ReviewRating({ rating }: { rating: number }) {
  const { t, intlLocale } = useAccountText()
  const score = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 }).format(rating)
  return <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-extrabold text-[#653c09]" role="img" aria-label={t('{score} out of 5 stars', { score })}>
    <Star className="fill-amber-400 text-amber-600" size={16} aria-hidden="true" /> {score}
  </span>
}

function ReviewCard({ review }: { review: HelpyServiceReview }) {
  const { t } = useAccountText()
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [photoFailed, setPhotoFailed] = useState(false)

  return <li className={panel}>
    <article>
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#eef5ff] text-[#0967ff]">
          {review.avatar && !avatarFailed
            ? <img src={review.avatar} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setAvatarFailed(true)} className="h-full w-full object-cover" />
            : <UserRound size={19} aria-hidden="true" />}
        </div>
        <h2 className="min-w-0 flex-1 font-extrabold [overflow-wrap:anywhere]"><bdi>{review.name === 'Helpy customer' ? t('Helpy customer') : review.name}</bdi></h2>
        {review.rating !== undefined && <ReviewRating rating={review.rating} />}
      </div>
      {review.body && <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#374d6c] [overflow-wrap:anywhere]"><bdi>{review.body}</bdi></p>}
      {review.image && !photoFailed && <img src={review.image} alt={t("Photo attached to the review")} loading="lazy"
        referrerPolicy="no-referrer" onError={() => setPhotoFailed(true)} className="mt-3 h-28 max-w-full rounded-xl bg-[#f2f6fb] object-contain" />}
    </article>
  </li>
}
