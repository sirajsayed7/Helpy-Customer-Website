import { ArrowRight, CheckCircle2, ExternalLink, FileText, Mail, MessageCircle, Phone } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { helpyApi } from '../api/helpy'
import { useHelpyData } from '../context/HelpyDataContext'
import { useNav } from '../context/NavContext'
import type { CustomerLanguage } from '../lib/customerLanguage'
import { useDesktopHelpText, type DesktopHelpMessage } from '../lib/desktopHelpText'

const panel = 'rounded-3xl border border-[#dce8f7] bg-white p-5 shadow-sm sm:p-7'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0967ff] px-4 py-2 text-sm font-bold text-white hover:bg-[#0755d4] disabled:opacity-55'
const field = 'mt-2 block w-full rounded-xl border border-[#dce8f7] p-3 font-medium'
const policyFields = [
  ['customer-terms-of-service', 'Terms of service'],
  ['customer-privacy-policy', 'Privacy policy'],
  ['customer-cancellation-policy', 'Cancellation policy'],
  ['customer-faqs', 'FAQs'],
] as const

function policyLinks(source: Record<string, string>) {
  return policyFields.flatMap(([key, title]) => {
    try {
      const url = new URL(source[key]?.trim().replace(/\/_ar\/?$/i, '/ar'))
      return url.protocol === 'https:' && !url.username && !url.password ? [{ key, title, url: url.href }] : []
    } catch { return [] }
  })
}

export default function DesktopHelp({ reference, policy, topic }: { reference?: string; policy?: 'terms' | 'privacy'; topic?: 'provider' }) {
  const { isLoggedIn, navigate } = useNav()
  const { profile } = useHelpyData()
  const { language, t } = useDesktopHelpText()
  const [policyResult, setPolicyResult] = useState<{ language: CustomerLanguage; links: ReturnType<typeof policyLinks> }>()
  const [retry, setRetry] = useState(0)
  const [name, setName] = useState<string>()
  const [email, setEmail] = useState<string>()
  const [message, setMessage] = useState<string>()
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<DesktopHelpMessage | ''>('')
  const request = useRef<AbortController>()
  const contactName = name ?? profile?.name ?? ''
  const contactEmail = email ?? profile?.email ?? ''
  const providerInquiry = topic === 'provider'
  const messageValue = message ?? (providerInquiry ? t('I’d like to learn more about becoming a Helpy provider.') : '')
  const policies = policyResult?.language === language ? policyResult.links : undefined

  useEffect(() => {
    const controller = new AbortController()
    setPolicyResult(undefined)
    void helpyApi.getPolicy(controller.signal).then(data => {
      if (!controller.signal.aborted) setPolicyResult({ language, links: policyLinks(data) })
    }).catch(() => { if (!controller.signal.aborted) setPolicyResult({ language, links: [] }) })
    return () => controller.abort()
  }, [language, retry])
  useEffect(() => () => request.current?.abort(), [])

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!isLoggedIn || request.current) return
    const text = messageValue.trim()
    if (!contactName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim()) || !text) {
      setError('Enter your name, a valid email, and a message.')
      return
    }
    const controller = new AbortController()
    request.current = controller
    setError('')
    setSending(true)
    try {
      await helpyApi.sendCustomerSupport({
        name: contactName.trim(), email: contactEmail.trim(),
        message: reference ? 'Booking ' + reference + '\n\n' + text : text,
      }, controller.signal)
      if (!controller.signal.aborted) { setMessage(''); setSent(true) }
    } catch {
      if (!controller.signal.aborted) setError('Your message couldn’t be sent. Try again.')
    } finally {
      request.current = undefined
      if (!controller.signal.aborted) setSending(false)
    }
  }

  if (policy) {
    const key = policy === 'terms' ? 'customer-terms-of-service' : 'customer-privacy-policy'
    const document = policies?.find(item => item.key === key)
    return <section className={panel + ' mx-auto max-w-3xl'}>
      <h1 className="text-3xl font-extrabold tracking-tight">{t(policy === 'terms' ? 'Terms of service' : 'Privacy policy')}</h1>
      {!policies ? <p className="mt-4 text-sm text-[#526482]" role="status">{t('Loading policy…')}</p>
        : document ? <a href={document.url} className={button + ' mt-5'}>{t('Read the policy')} <ExternalLink size={16} /></a>
        : <p className="mt-4 text-sm text-[#526482]" role="status">{t('The policy couldn’t load.')} <button className="font-bold text-[#0967ff] underline" onClick={() => setRetry(value => value + 1)}>{t('Try again')}</button></p>}
      {policy === 'privacy' && <a href="/delete-account/" className="mt-5 block text-sm font-bold text-[#0967ff] hover:underline">{t('Request account deletion')}</a>}
    </section>
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    <h1 className="text-4xl font-extrabold tracking-tight">{t('Help & policies')}</h1>
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_minmax(300px,.72fr)]">
      <section className={panel}>
        <h2 className="text-xl font-extrabold">{t(providerInquiry ? 'Partner with Helpy' : 'Contact support')}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="tel:+97452055553" className="inline-flex items-center gap-2 rounded-xl bg-[#edf5ff] px-3 py-2.5 text-sm font-bold text-[#0755d4]"><Phone size={17} /> <bdi dir="ltr">+974 5205 5553</bdi></a>
          <a href="mailto:helpyapp.tech@gmail.com" className="inline-flex items-center gap-2 rounded-xl bg-[#edf5ff] px-3 py-2.5 text-sm font-bold text-[#0755d4]"><Mail size={17} /> {t('Email Helpy')}</a>
        </div>
        {isLoggedIn ? <div className="mt-6 border-t border-[#dce8f7] pt-5">
          {sent ? <div className="rounded-xl bg-[#eef9f4] p-4 text-sm text-[#07563d]" role="status">
            <p className="flex items-center gap-2 font-bold"><CheckCircle2 size={18} /> {t('Message sent')}</p>
            <button className="mt-3 font-bold underline" onClick={() => setSent(false)}>{t('Write another message')}</button>
          </div> : <form className="grid gap-4" onSubmit={send}>
            <div>
              <h3 className="flex items-center gap-2 font-extrabold"><MessageCircle size={18} className="text-[#0967ff]" /> {t('Message us')}</h3>
              {reference && <p className="mt-1 text-sm text-[#526482]">{t('Booking')} <bdi dir="ltr">{reference}</bdi></p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-bold">{t('Name')}<input className={field} name="name" autoComplete="name" dir="auto" required maxLength={255}
                value={contactName} onChange={event => setName(event.target.value)} disabled={sending} /></label>
              <label className="text-sm font-bold">{t('Email')}<input className={field} name="email" type="email" autoComplete="email" dir="ltr" required maxLength={255}
                value={contactEmail} onChange={event => setEmail(event.target.value)} disabled={sending} /></label>
            </div>
            <label className="text-sm font-bold">{t('Message')}<textarea className={field} name="message" dir="auto" required rows={5} maxLength={2500}
              value={messageValue} onChange={event => setMessage(event.target.value)} disabled={sending} /></label>
            {error && <p className="text-sm text-red-700" role="alert">{t(error)}</p>}
            <button className={button + ' justify-self-start'} disabled={sending}>{t(sending ? 'Sending…' : 'Send message')}</button>
          </form>}
        </div> : <button className={button + ' mt-5'} onClick={() => navigate('login', { returnTo: { screen: 'contact-us', params: { reference, ...(topic && { topic }) } } })}>
          {t('Sign in to send a message')} <ArrowRight size={16} className="rtl:rotate-180" />
        </button>}
      </section>
      <section className={panel}>
        <h2 className="text-xl font-extrabold">{t('Policies')}</h2>
        {!policies ? <p className="mt-3 text-sm text-[#526482]" role="status">{t('Loading policies…')}</p>
          : policies.length ? <ul className="mt-3 divide-y divide-[#e3edf8]">
          {policies.map(policy => <li key={policy.key}><a className="flex items-center gap-3 rounded-xl px-2 py-3 text-sm font-bold hover:bg-[#edf5ff]"
            href={policy.url} target="_blank" rel="noopener noreferrer"><FileText size={18} className="text-[#0967ff]" /><span className="flex-1">{t(policy.title)}</span><ExternalLink size={15} className="text-[#526482]" /></a></li>)}
        </ul> : <p className="mt-3 text-sm text-[#526482]" role="status">{t('Policies couldn’t load.')} <button className="font-bold text-[#0967ff] underline" onClick={() => setRetry(value => value + 1)}>{t('Try again')}</button></p>}
        <a href="/delete-account/" className="mt-4 inline-block text-sm font-bold text-[#0967ff] hover:underline">{t('Request account deletion')}</a>
      </section>
    </div>
  </div>
}
