import { ArrowLeft, ArrowUpRight, Clock } from 'lucide-react'
import { useNav } from '../context/NavContext'
import type { LiveService } from '../context/HelpyDataContext'
import { catalogPhotoUrl } from '../lib/catalogMedia'

const currency = new Intl.NumberFormat('en-QA', { style: 'currency', currency: 'QAR' })

export default function BookingCheckoutPage() {
  const { goBack, canGoBack, navigate, params } = useNav()
  const service = params?.liveService as LiveService | undefined
  const validService = service && Number.isSafeInteger(service.serviceVendorMapId) && service.serviceVendorMapId > 0 && service.vendorId > 0
  const back = () => canGoBack ? goBack() : navigate('all-services')

  return <div className="relative flex flex-1 flex-col overflow-hidden bg-[#eef7ff]">
    <img src="/assets/home-wave-background-extra-light-preview.png" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-top" />
    <div className="relative z-10 flex items-center gap-3 px-4 pb-3 pt-3">
      <button onClick={back} aria-label="Back" className="grid h-11 w-11 place-items-center rounded-full bg-white text-brand-500 shadow-sm">
        <ArrowLeft size={22} aria-hidden="true" />
      </button>
      <h1 className="text-[25px] font-black text-gray-950">Checkout</h1>
    </div>

    <div className="relative z-10 flex-1 overflow-y-auto px-4 pb-7">
      {validService ? <section className="space-y-4 rounded-[24px] border border-gray-100 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          {catalogPhotoUrl(service.image) && <img src={service.image} alt="" className="h-14 w-16 rounded-xl bg-blue-50 object-contain" />}
          <div className="min-w-0">
            <h2 className="text-[18px] font-black text-gray-950"><bdi>{service.name}</bdi></h2>
            <p className="text-sm text-slate-600"><bdi>{service.provider}</bdi></p>
          </div>
        </div>
        {service.duration && <p className="flex items-center gap-2 text-sm font-bold text-brand-500">
          <Clock size={16} aria-hidden="true" /><bdi>{service.duration}</bdi>
        </p>}
        <div className="flex items-baseline justify-between gap-3 rounded-2xl bg-blue-50 px-4 py-3">
          <p className="text-sm font-semibold text-slate-600">Listed price</p>
          <bdi className="font-black text-brand-500">{service.price > 0 ? currency.format(service.price) : 'Price on request'}</bdi>
        </div>
        <p className="text-sm font-semibold text-slate-600">Check live availability and book in the Helpy app.</p>
        <a href="https://onelink.to/zv7wrj/" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-bold text-white">
          Open the Helpy app <ArrowUpRight size={16} aria-hidden="true" />
        </a>
        <button type="button" disabled aria-describedby="preview-payment-message"
          className="min-h-11 w-full rounded-xl border border-blue-100 bg-blue-50 p-2.5 text-sm font-bold text-slate-500">
          Continue to secure payment
        </button>
        <p id="preview-payment-message" className="text-xs text-slate-600">Payments are unavailable in this preview.</p>
      </section> : <div className="rounded-2xl bg-white p-6 text-center shadow-sm" role="status">
        <p className="text-sm font-semibold text-slate-600">Choose a service to see checkout details.</p>
        <button type="button" onClick={() => navigate('all-services')} className="mt-4 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-bold text-white">Browse services</button>
      </div>}
    </div>
  </div>
}
