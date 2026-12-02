import { useMemo, useState } from 'react'
import { ArrowLeft, Search, Star, MapPin, SlidersHorizontal, ChevronDown } from 'lucide-react'
import { StatusBar } from '../components/shared'
import { useNav } from '../context/NavContext'
import { useHelpyData } from '../context/HelpyDataContext'
import { mobileServiceParams } from '../mobileCatalog'

const SORT_LABELS: Record<string, string> = {
  recommended: 'Recommended',
  'rating-high': 'Rating: High to Low',
  'rating-low': 'Rating: Low to High',
  'price-high': 'Pricing: High to Low',
  'price-low': 'Pricing: Low to High',
}

export default function AllServicesPage() {
  const { goBack, navigate, params } = useNav()
  const data = useHelpyData()
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState(() => typeof params?.query === 'string' ? params.query : '')
  const [sort, setSort] = useState('recommended')
  const [openSort, setOpenSort] = useState(false)
  const sortLabel = SORT_LABELS[sort] || 'Recommended'

  const categories = ['All', ...data.categories.map(item => item.name)]
  const services = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = data.services.filter(s => (category === 'All' || s.category === category) && (!q || `${s.name} ${s.provider} ${s.category}`.toLowerCase().includes(q)))
    return [...filtered].sort((a,b) => {
      if (sort === 'rating-high') return b.rating - a.rating || b.reviews - a.reviews
      if (sort === 'rating-low') return a.rating - b.rating || a.reviews - b.reviews
      if (sort === 'price-high') return b.price - a.price
      if (sort === 'price-low') return a.price - b.price
      return (b.rating * 100 + b.reviews / 10) - (a.rating * 100 + a.reviews / 10)
    })
  }, [data.services, category, query, sort])

  return (
    <div className="relative flex flex-col flex-1 bg-[#eaf6ff] overflow-hidden">
      <img src="/assets/home-wave-background-extra-light-preview.png" alt="" className="absolute inset-0 h-full w-full object-cover object-top" aria-hidden="true" />
      <div className="absolute inset-0 bg-white/20" aria-hidden="true" />
      <StatusBar />
      <div className="relative z-10 flex items-center gap-3 px-4 pt-2 pb-3">
        <button onClick={goBack} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-[#0967ff]">
          <ArrowLeft size={21}/>
        </button>
        <div className="min-w-0">
          <h1 className="text-[25px] leading-7 font-black text-black">All Services</h1>
          <p className="text-[12px] font-semibold text-[#65708a]">Browse, filter, sort, and book instantly.</p>
        </div>
      </div>

      <div className="relative z-20 px-4">
        <div className="h-[46px] rounded-[23px] bg-white shadow-sm flex items-center gap-2.5 px-4">
          <Search size={19} className="text-[#111827]"/>
          <input type="search" aria-label="Search all services" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search all services..." className="flex-1 min-w-0 bg-transparent outline-none text-[14px] placeholder:text-[#73789b]" />
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {categories.map(c=>(
            <button key={c} onClick={()=>setCategory(c)} className={`shrink-0 h-9 rounded-[17px] px-3.5 text-[12px] font-black shadow-sm transition ${category===c?'bg-[#0967ff] text-white':'bg-white text-[#10152f]'}`}>
              {c}
            </button>
          ))}
        </div>
        <div className="relative mt-1">
          <button onClick={()=>setOpenSort(v=>!v)} className="h-11 w-full rounded-[18px] bg-white px-4 shadow-sm flex items-center justify-between text-left">
            <span className="flex items-center gap-2 text-[13px] font-black text-[#10152f]"><SlidersHorizontal size={16} className="text-[#0967ff]"/>{sortLabel}</span>
            <ChevronDown size={17} className={`text-[#65708a] transition ${openSort?'rotate-180':''}`}/>
          </button>
          {openSort && (
            <div className="absolute left-0 right-0 top-12 z-30 overflow-hidden rounded-[18px] bg-white p-2 shadow-[0_16px_36px_rgba(15,23,42,0.16)]">
              <button onClick={()=>{setSort('recommended'); setOpenSort(false)}} className={`w-full rounded-[14px] px-3 py-3 text-left text-[13px] font-black ${sort==='recommended'?'bg-blue-50 text-[#0967ff]':'text-[#10152f]'}`}>
                Recommended
              </button>
              {[
                {label:'Rating', high:'rating-high', low:'rating-low'},
                {label:'Pricing', high:'price-high', low:'price-low'},
              ].map(group=>(
                <div key={group.label} className="mt-2 rounded-[15px] bg-[#f7fbff] p-2">
                  <p className="px-1 pb-2 text-[12px] font-black text-[#10152f]">{group.label}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={()=>{setSort(group.high); setOpenSort(false)}} className={`h-9 rounded-[13px] text-[12px] font-black ${sort===group.high?'bg-[#0967ff] text-white':'bg-white text-[#65708a]'}`}>
                      High to Low
                    </button>
                    <button onClick={()=>{setSort(group.low); setOpenSort(false)}} className={`h-9 rounded-[13px] text-[12px] font-black ${sort===group.low?'bg-[#0967ff] text-white':'bg-white text-[#65708a]'}`}>
                      Low to High
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto px-4 pb-32 pt-4 space-y-3">
        <p className="text-[12px] font-black text-[#65708a]">{services.length} services found</p>
        {services.map(s=>(
          <button key={`${s.provider}-${s.name}`} onClick={()=>navigate('service-detail', mobileServiceParams(s))} className="w-full rounded-[21px] bg-white p-2.5 text-left shadow-sm active:scale-[0.99] transition flex gap-3">
            <div className="relative h-[92px] w-[118px] shrink-0 overflow-hidden rounded-[17px] bg-blue-50">
              {s.image ? <img src={s.image} className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-lg font-black text-[#0967ff]">{s.provider.slice(0, 2).toUpperCase()}</span>}
              <span className="absolute left-2 top-2 rounded-md bg-[#dfff2d] px-1.5 py-0.5 text-[9px] font-black text-[#1d2b00]">{s.category || 'Service'}</span>
            </div>
            <div className="min-w-0 flex-1 py-1">
              <p className="truncate text-[11px] font-black text-[#0967ff]">{s.provider}</p>
              <p className="mt-0.5 line-clamp-2 text-[17px] leading-[19px] font-black text-[#10152f]">{s.name}</p>
              <p className="mt-1 text-[11px] font-bold text-[#65708a]"><Star size={11} className="inline fill-yellow-400 text-yellow-400"/> {s.rating || 'New'} {s.reviews ? `(${s.reviews})` : ''} <MapPin size={11} className="ml-1 inline"/> Qatar</p>
              <div className="mt-1.5 flex items-end justify-between gap-2">
                <div>
                  <p className="text-[10px] text-[#65708a]">from</p>
                  <p className="text-[18px] leading-5 font-black text-[#0967ff]">{Number(s.price).toFixed(2)} QR</p>
                </div>
                <span className="rounded-[14px] bg-[#0967ff] px-4 py-2 text-[12px] font-black text-white">Book</span>
              </div>
            </div>
          </button>
        ))}
        {services.length === 0 && (
          <button onClick={()=>{setCategory('All'); setQuery(''); setSort('recommended')}} className="w-full rounded-[22px] bg-white py-8 text-center text-[14px] font-bold text-[#0967ff] shadow-sm">
            No services found. Clear filters
          </button>
        )}
      </div>
    </div>
  )
}
