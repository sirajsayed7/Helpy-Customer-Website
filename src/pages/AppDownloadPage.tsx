import { ArrowRight, MapPin, Smartphone } from 'lucide-react'
import { DesktopLanguageToggle } from '../desktop/DesktopLanguageToggle'
import { useCustomerDocumentLanguage, useCustomerLanguage } from '../lib/customerLanguage'

const ONE_LINK_URL = 'https://onelink.to/zv7wrj/'

const copy = {
  en: {
    location: 'Available in Qatar',
    title: 'Get the Helpy app',
    description: <>Find local providers for <a className="underline underline-offset-2" href="/categories/13/">car washes</a>, <a className="underline underline-offset-2" href="/categories/1/">home services</a> and more. Compare prices, choose a time and manage your bookings with Helpy.</>,
    categories: 'Service categories',
    businesses: 'Local businesses',
    download: 'Download Helpy',
    store: 'Opens the app store for your phone.',
  },
  ar: {
    location: 'متاح في قطر',
    title: 'حمّل تطبيق هيلبي',
    description: <>ابحث عن مقدّمي خدمات <a className="underline underline-offset-2" href="/categories/13/">غسيل السيارات</a> و<a className="underline underline-offset-2" href="/categories/1/">الخدمات المنزلية</a> وغيرها في قطر. قارن الأسعار واختر الوقت المناسب وأدر حجوزاتك مع هيلبي.</>,
    categories: 'فئات الخدمات',
    businesses: 'مقدّمو الخدمات',
    download: 'تحميل هيلبي',
    store: 'يفتح متجر التطبيقات المناسب لهاتفك.',
  },
}

export default function AppDownloadPage() {
  const language = useCustomerLanguage()
  useCustomerDocumentLanguage(language)
  const t = copy[language]

  return <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#edf6ff] px-4 py-5 text-[#0c1a41] sm:p-8">
    <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-[-5rem] h-80 w-80 rounded-full bg-[#a7d6ff]/55 blur-3xl" />
    <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-[#b8f0eb]/55 blur-3xl" />
    <section className="relative w-full max-w-lg overflow-hidden rounded-[32px] border border-white bg-white/70 shadow-[0_24px_70px_rgba(32,83,145,.17)] backdrop-blur-xl">
      <header className="flex min-h-16 items-center justify-between gap-3 px-5 sm:px-7">
        <img src="/assets/helpy-logo-transparent.png" alt="Helpy" className="h-11 w-[76px] object-contain object-left rtl:object-right" />
        <DesktopLanguageToggle className="border border-white bg-[#edf5ff]/70" />
      </header>
      <div aria-hidden="true" className="relative mx-3 grid h-28 place-items-center overflow-hidden rounded-[23px] bg-[linear-gradient(135deg,#0643ba,#0967ff_62%,#219dec)] sm:h-36">
        <div className="absolute -end-7 -top-20 h-48 w-48 rounded-full border-[24px] border-white/15" />
        <div className="absolute -bottom-20 -start-10 h-40 w-40 rounded-full border-[20px] border-white/10" />
        <span className="relative grid h-[60px] w-[60px] place-items-center rounded-[20px] border border-white/45 bg-white/20 text-white shadow-[0_12px_28px_rgba(3,38,111,.24)] backdrop-blur-sm">
          <Smartphone size={29} strokeWidth={1.7} />
        </span>
      </div>
      <div className="px-6 pb-7 pt-6 sm:px-9 sm:pb-9 sm:pt-8">
        <p className="flex items-center gap-1.5 text-xs font-bold text-[#465f81]"><MapPin className="text-[#0967ff]" size={15} aria-hidden="true" />{t.location}</p>
        <h1 className="mt-3 text-[clamp(1.85rem,8vw,2.75rem)] font-black leading-tight tracking-[-.045em] rtl:tracking-normal">{t.title}</h1>
        <p className="mt-2 text-[15px] font-semibold leading-7 text-[#526482]">{t.description}</p>
        <a href={ONE_LINK_URL} className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-[17px] bg-[#0967ff] px-4 text-center text-[15px] font-black text-white shadow-[0_12px_24px_rgba(9,103,255,.24)] transition hover:bg-[#0759df] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600">
          {t.download}<ArrowRight className="shrink-0 rtl:rotate-180" size={19} aria-hidden="true" />
        </a>
        <p className="mt-3 text-center text-xs font-semibold leading-5 text-[#526482]">{t.store}</p>
        <nav className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 border-t border-[#dce8f7] pt-4 text-sm font-bold text-[#0755d4]">
          <a className="hover:underline" href="/categories/">{t.categories}</a>
          <a className="hover:underline" href="/businesses/">{t.businesses}</a>
        </nav>
      </div>
    </section>
  </main>
}
