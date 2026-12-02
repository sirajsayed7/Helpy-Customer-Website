import { Gift, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { HelpyApiError, helpyApi, type HelpyGiveaway } from '../api/helpy'
import { useNav } from '../context/NavContext'
import { useBookingText } from './DesktopBookingText'

function giveawayDateFormats(locale: string) {
  return {
    campaignDate: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }),
    drawDate: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'Asia/Qatar' }),
    drawTime: new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Qatar' }),
  }
}

const giveawayFormats = { en: giveawayDateFormats('en-GB'), ar: giveawayDateFormats('ar-QA') }

function campaignDateRange({ start_date, end_date }: HelpyGiveaway['campaign'], date: Intl.DateTimeFormat) {
  if (!start_date || !end_date) return ''
  const start = Date.parse(`${start_date}T00:00:00Z`)
  const end = Date.parse(`${end_date}T00:00:00Z`)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return ''
  return start === end ? date.format(start) : `${date.format(start)} – ${date.format(end)}`
}

function GiveawayCountdown({ campaign, receivedAt }: {
  campaign: HelpyGiveaway['campaign']
  receivedAt: number
}) {
  const { language, t } = useBookingText()
  const [tick, setTick] = useState(() => performance.now())
  const now = Date.parse(campaign.server_time) + Math.max(tick - receivedAt, 0)
  const opens = Date.parse(campaign.starts_at)
  const closes = Date.parse(campaign.closes_at)
  const nextDraw = Math.min(...campaign.draws.map(value => Date.parse(value)).filter(time => time > now))
  const [label, target] = opens > now ? ['Entries open in', opens] as const
    : Number.isFinite(nextDraw) ? ['Next draw in', nextDraw] as const
    : closes > now ? ['Entries close in', closes] as const : ['Entries closed', null] as const
  useEffect(() => {
    if (target === null) return
    const interval = window.setInterval(() => setTick(performance.now()), 1000)
    return () => window.clearInterval(interval)
  }, [target])
  const remaining = target === null ? 0 : Math.ceil((target - now) / 1000)
  const { drawDate, drawTime } = giveawayFormats[language]
  return <div className="rounded-2xl border border-white/25 bg-white/10 p-4">
    <p className="font-bold">{t(label)}</p>
    {remaining > 0 && <p className="mt-1 text-3xl font-extrabold tabular-nums">
      {t('{days}d {hours}h {minutes}m {seconds}s', {
        days: Math.floor(remaining / 86400), hours: Math.floor(remaining / 3600) % 24,
        minutes: Math.floor(remaining / 60) % 60, seconds: remaining % 60,
      })}
    </p>}
    {label === 'Next draw in' && <time dateTime={new Date(nextDraw).toISOString()} className="mt-2 block text-sm font-medium text-blue-50">
      {t('Next draw: {date} at {time}', { date: drawDate.format(nextDraw), time: drawTime.format(nextDraw) })}
    </time>}
  </div>
}

function GiveawayPodium({ leaders }: { leaders: HelpyGiveaway['leaders'] }) {
  const { t } = useBookingText()
  const positions = ['col-start-2', 'col-start-1', 'col-start-3']
  return <ol aria-label={t('Top three')} className="mb-5 grid grid-cols-3 items-end gap-2 sm:gap-3">
    {leaders.map((leader, index) => <li key={leader.rank} className={`row-start-1 min-w-0 rounded-2xl border px-2 py-4 text-center text-white sm:px-4 ${positions[index]} ${
      index === 0 ? 'bg-[#0967ff] sm:py-6' : 'bg-[#142888]'
    } ${leader.is_you ? 'border-sky-300 ring-2 ring-sky-300' : 'border-white/20'}`}>
      <p className="text-xs font-bold text-blue-50">{t('Rank {rank}', { rank: leader.rank })}</p>
      <p className="mt-1 font-extrabold [overflow-wrap:anywhere]" dir="auto">
        {leader.is_you ? t('You') : leader.display_name || t('Helpy customer')}
      </p>
      <p className="mt-1 text-sm font-medium text-blue-50">
        {t(leader.entries === 1 ? '{count} entry' : '{count} entries', { count: leader.entries })}
      </p>
    </li>)}
  </ol>
}

export default function DesktopGiveaway() {
  const { navigate, isLoggedIn } = useNav()
  const { format, language, t } = useBookingText()
  const [snapshot, setSnapshot] = useState<{ data: HelpyGiveaway; receivedAt: number }>()
  const [notice, setNotice] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    setSnapshot(undefined)
    setNotice('')
    if (!isLoggedIn) return
    const controller = new AbortController()
    void helpyApi.getGiveaway(controller.signal).then(data => {
      if (!controller.signal.aborted) setSnapshot({ data, receivedAt: performance.now() })
    }).catch(error => {
      if (controller.signal.aborted) return
      setNotice(error instanceof HelpyApiError && error.status === 404
        ? 'No giveaway is currently available.' : 'The giveaway leaderboard couldn’t load.')
    })
    return () => controller.abort()
  }, [isLoggedIn, language, retry])

  const data = isLoggedIn ? snapshot?.data : undefined
  const entryCost = data ? format.currency.format(data.campaign.entry_cost_minor / 100) : ''
  const dateRange = data ? campaignDateRange(data.campaign, giveawayFormats[language].campaignDate) : ''
  const podium = data?.leaders.slice(0, 3) ?? []
  const remainingLeaders = data?.leaders.slice(3) ?? []
  return <div className="space-y-6">
    <section className="grid items-center gap-6 overflow-hidden rounded-[28px] bg-gradient-to-br from-[#063aab] via-[#0967ff] to-[#1d9bf5] px-8 py-6 text-white md:grid-cols-[1fr_.55fr] md:px-12">
      <div className="space-y-4">
        <Gift size={27} aria-hidden="true" />
        <h1 className="text-4xl font-extrabold tracking-[-.05em] md:text-5xl">{t('Helpy Giveaway')}</h1>
        {data && <p className="text-lg text-white">{t('Every {cost} earns one entry.', { cost: entryCost })}</p>}
        {dateRange && <p className="font-semibold text-blue-50">{dateRange}</p>}
        {data && snapshot && <GiveawayCountdown campaign={data.campaign} receivedAt={snapshot.receivedAt} />}
      </div>
      <img src="/assets/customer-app/giveaway-helper.png" alt="" className="max-h-64 w-full object-contain" />
    </section>
    <section className="rounded-2xl border border-[#dce8f7] bg-white p-5 md:p-7">
      <h2 className="flex items-center gap-3 text-xl font-extrabold"><Trophy size={20} className="text-[#0967ff]" /> {t('Leaderboard')}</h2>
      {!isLoggedIn ? <div className="mt-4">
        <p className="text-[#526482]">{t('Sign in to see the leaderboard and your entries.')}</p>
        <button onClick={() => navigate('login', { returnTo: { screen: 'giveaway' } })} className="mt-4 rounded-xl bg-[#0967ff] px-4 py-2.5 text-sm font-bold text-white">{t('Sign in')}</button>
      </div> : data ? <>
        <p className="my-4 rounded-xl bg-[#edf5ff] p-3 text-sm font-bold">
          {t('Your entries: {count}', { count: data.me.entries })}
          {data.me.rank !== null && ' · ' + t('Rank {rank}', { rank: data.me.rank })}
        </p>
        {podium.length ? <GiveawayPodium leaders={podium} /> : <p>{t('No entries yet.')}</p>}
        {remainingLeaders.length > 0 && <table className="w-full text-start text-sm">
          <thead className="text-[#526482]"><tr><th scope="col" className="py-2">{t('Rank')}</th><th scope="col">{t('Participant')}</th><th scope="col" className="text-end">{t('Entries')}</th></tr></thead>
          <tbody>{remainingLeaders.map(leader => <tr key={leader.rank} className="border-t border-[#e6eef9]">
            <td className="py-3 font-bold">{format.number.format(leader.rank)}</td><td>{leader.is_you ? t('You') : leader.display_name || t('Helpy customer')}</td>
            <td className="text-end tabular-nums">{format.number.format(leader.entries)}</td>
          </tr>)}</tbody>
        </table>}
      </> : <div className="mt-4" role="status">
        <p className="text-[#526482]">{t(notice || 'Loading the leaderboard…')}</p>
        {notice && <button onClick={() => setRetry(retry + 1)} className="mt-3 font-bold text-[#0967ff]">{t('Try again')}</button>}
      </div>}
    </section>
  </div>
}
