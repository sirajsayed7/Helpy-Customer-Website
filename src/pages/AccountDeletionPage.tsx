import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock3,
  Mail,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { HelpyApiError, helpyApi } from '../api/helpy'
import { DesktopLanguageToggle } from '../desktop/DesktopLanguageToggle'
import { accountDeletionText } from '../lib/accountDeletionText'
import { useCustomerDocumentLanguage, useCustomerLanguage } from '../lib/customerLanguage'

type PageState = 'form' | 'sending' | 'sent' | 'verifying' | 'verified'

const steps = [
  {
    title: 'Submit your email',
    body: 'Use the email address linked to your Helpy account.',
  },
  {
    title: 'Confirm your request',
    body: 'Open the secure link we send to verify that the request is yours.',
  },
  {
    title: 'Review and deletion',
    body: 'Our team reviews the request. Deletion is completed within 30 days.',
  },
]

export default function AccountDeletionPage() {
  const language = useCustomerLanguage()
  useCustomerDocumentLanguage(language)
  const t = (text: string) => accountDeletionText(language, text)
  const translatedError = (message: string) => {
    const translated = t(message)
    return language === 'ar' && translated === message && !/\p{Script=Arabic}/u.test(message)
      ? t('We could not complete that request. Please try again.') : translated
  }
  const numbers = new Intl.NumberFormat(language === 'ar' ? 'ar-QA' : 'en-QA', { useGrouping: false })
  const [state, setState] = useState<PageState>('form')
  const [email, setEmail] = useState('')
  const [reason, setReason] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [confirmationError, setConfirmationError] = useState('')
  const verificationStarted = useRef(false)
  const submitting = useRef(false)

  useEffect(() => {
    const previousTitle = document.title
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex,follow'
    document.head.appendChild(robots)

    return () => {
      document.title = previousTitle
      robots.remove()
    }
  }, [])

  useEffect(() => {
    document.title = accountDeletionText(language, 'Delete Your Helpy Account | Helpy')
  }, [language])

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token')
    if (!token || verificationStarted.current) return
    verificationStarted.current = true
    setState('verifying')

    helpyApi.confirmAccountDeletion(token)
      .then(() => setState('verified'))
      .catch((reason: unknown) => {
        setConfirmationError(messageFromError(reason))
        setState('form')
      })
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting.current) return
    const cleanEmail = email.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setError('Enter a valid email address.')
      return
    }
    if (!confirmed) {
      setError('Confirm that you understand the account deletion is permanent.')
      return
    }

    submitting.current = true
    setState('sending')
    setError('')
    try {
      await helpyApi.requestAccountDeletion({ email: cleanEmail, reason })
      setEmail(cleanEmail)
      setState('sent')
    } catch (reason: unknown) {
      setError(messageFromError(reason))
      setState('form')
    } finally {
      submitting.current = false
    }
  }

  return <main className="min-h-[100dvh] bg-[#eef6ff] text-[#12243f]">
    <header className="border-b border-[#dce9f8] bg-white">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <a href="/" className="flex items-center gap-3 rounded-xl" aria-label={t('Back to Helpy')}>
          <img src="/assets/helpy-logo-transparent.png" alt="" className="h-10 w-16 object-contain object-left rtl:object-right" />
          <span className="hidden text-sm font-bold text-[#61738d] sm:inline">{t('Account centre')}</span>
        </a>
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="hidden items-center gap-2 rounded-full border border-[#dce9f8] bg-[#f7fbff] px-3 py-2 text-xs font-bold text-[#48617f] sm:flex">
            <ShieldCheck size={15} className="text-[#0967ff]" aria-hidden="true" />
            {t('Private request')}
          </div>
          <DesktopLanguageToggle />
        </div>
      </div>
    </header>

    <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(460px,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:gap-y-0 lg:px-8 lg:py-16">
      <section className="min-w-0 lg:col-start-1 lg:row-start-1">
        <a href="/" className="inline-flex items-center gap-2 rounded-lg text-sm font-bold text-[#48617f] hover:text-[#0967ff]">
          <ArrowLeft size={17} aria-hidden="true" className="rtl:rotate-180" />
          {t('Back to Helpy')}
        </a>
        <p className="mt-5 text-xs font-black uppercase sm:mt-8 text-[#0967ff]">{t('Privacy and data')}</p>
        <h1 className="mt-3 max-w-xl text-[34px] font-black leading-[1.12] text-[#0b1b37] sm:text-[48px]">
          {t('Delete your Helpy account')}
        </h1>
        <p className="mt-4 max-w-xl text-sm font-medium leading-6 text-[#5e7089] sm:mt-5 sm:text-base sm:leading-7">
          {t('Submit a permanent deletion request for your account and associated personal data. We will confirm by email before the request is reviewed.')}
        </p>

      </section>

      <section className="min-w-0 self-start rounded-2xl border border-[#d6e5f6] bg-white p-5 shadow-[0_22px_55px_rgba(38,83,139,0.13)] sm:p-8 lg:col-start-2 lg:row-start-1 lg:row-end-3">
        {state === 'verified' && <SuccessState
          icon="verified"
          title={t('Your request is confirmed')}
          body={t('Your email has been verified. We will review the request and complete deletion within 30 days. You will receive another email when it is completed or rejected.')}
          action={<a href="/" className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#0967ff] px-5 text-sm font-black text-white hover:bg-[#0759df]">{t('Return to Helpy')}</a>}
        />}

        {state === 'verifying' && <div className="py-16 text-center" role="status">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-blue-50 text-[#0967ff]">
            <Mail size={28} aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-2xl font-black text-[#0d203c]">{t('Confirming your request')}</h2>
          <p className="mt-2 text-sm font-medium leading-6 text-[#667991]">{t('This should only take a moment.')}</p>
          <div className="mx-auto mt-6 h-1.5 w-40 overflow-hidden rounded-full bg-[#e6f0fb]" aria-hidden="true">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-[#0967ff]" />
          </div>
        </div>}

        {state === 'sent' && <SuccessState
          icon="mail"
          title={t('Check your inbox')}
          body={<>{t('We sent a confirmation link to')} <bdi dir="ltr" className="[overflow-wrap:anywhere]">{email}</bdi>. {t('Open it within 7 days to send your request for review.')}</>}
          action={<div className="grid gap-3 sm:grid-cols-2">
            <a href="/" className="inline-flex h-12 items-center justify-center rounded-xl border border-[#d4e2f1] bg-white px-5 text-sm font-black text-[#2b4667] hover:bg-[#f7fbff]">{t('Back to Helpy')}</a>
            <button type="button" onClick={() => { setState('form'); setConfirmed(false) }} className="h-12 rounded-xl bg-[#0967ff] px-5 text-sm font-black text-white hover:bg-[#0759df]">{t('Send again')}</button>
          </div>}
        />}

        {(state === 'form' || state === 'sending') && <>
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-50 text-[#d64045]">
              <Trash2 size={21} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-2xl font-black text-[#0c1d38]">{t('Start a deletion request')}</h2>
              <p className="mt-1 text-sm font-medium leading-6 text-[#667991]">{t('Only request deletion for an account you control.')}</p>
            </div>
          </div>

          {confirmationError && <div role="alert" className="mt-5 border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-800">
            {translatedError(confirmationError)} {t('You can submit a new request below.')}
          </div>}

          <form onSubmit={submit} className="mt-6 space-y-5" noValidate aria-busy={state === 'sending'}>
            <label className="block">
              <span className="mb-2 block text-sm font-black text-[#29405e]">{t('Account email')}</span>
              <span className="flex min-h-12 items-center gap-3 rounded-xl border border-[#cfdeee] bg-[#f9fcff] px-4 focus-within:border-[#0967ff] focus-within:ring-4 focus-within:ring-blue-100">
                <Mail size={19} className="shrink-0 text-[#7b8da4]" aria-hidden="true" />
                <input
                  value={email}
                  onChange={event => { setEmail(event.target.value); setError('') }}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  dir="ltr"
                  placeholder="you@example.com"
                  className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[#12243f] outline-none placeholder:font-medium placeholder:text-[#9aabba]"
                  disabled={state === 'sending'}
                  required
                />
              </span>
            </label>

            <label className="block">
              <span className="mb-2 flex items-center justify-between gap-3 text-sm font-black text-[#29405e]">
                <span>{t('Reason')} <span className="font-medium text-[#7a8ca2]">{t('(optional)')}</span></span>
                <bdi dir="ltr" className="text-xs font-semibold text-[#8a9aae]">{numbers.format(reason.length)}/{numbers.format(1000)}</bdi>
              </span>
              <textarea
                value={reason}
                onChange={event => setReason(event.target.value)}
                maxLength={1000}
                rows={4}
                dir="auto"
                disabled={state === 'sending'}
                placeholder={t('Tell us why you are leaving, if you would like to.')}
                className="w-full resize-none rounded-xl border border-[#cfdeee] bg-[#f9fcff] px-4 py-3 text-sm font-medium leading-6 text-[#243952] outline-none placeholder:text-[#9aabba] focus:border-[#0967ff] focus:ring-4 focus:ring-blue-100"
              />
            </label>

            <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold leading-6 text-[#536984]">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={event => { setConfirmed(event.target.checked); setError('') }}
                disabled={state === 'sending'}
                className="peer sr-only"
              />
              <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-focus-visible:ring-offset-2 ${confirmed ? 'border-[#0967ff] bg-[#0967ff] text-white' : 'border-[#b7c8db] bg-white text-transparent'}`}>
                <Check size={14} strokeWidth={3} aria-hidden="true" />
              </span>
              <span>{t('I understand that account deletion is permanent and that I must confirm this request by email.')}</span>
            </label>

            {error && <p role="alert" className="text-sm font-bold text-[#c73439]">{translatedError(error)}</p>}

            <button type="submit" disabled={state === 'sending'} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#0967ff] px-5 text-sm font-black text-white shadow-[0_12px_24px_rgba(9,103,255,0.22)] hover:bg-[#0759df] disabled:cursor-wait disabled:opacity-65">
              {t(state === 'sending' ? 'Submitting request...' : 'Request account deletion')}
            </button>
          </form>

          <p className="mt-5 border-t border-[#e4edf7] pt-5 text-xs font-medium leading-5 text-[#7a8ca1]">
            {t("Need help before deleting? Contact Helpy support. Do not submit someone else's account email.")}
          </p>
        </>}
      </section>

      <section aria-label={t('Review and deletion')} className="min-w-0 lg:col-start-1 lg:row-start-2">
        <div className="border-s-4 lg:mt-8 border-[#0967ff] bg-white px-5 py-4 shadow-[0_10px_30px_rgba(30,82,143,0.08)]">
          <div className="flex items-start gap-3">
            <Clock3 size={21} className="mt-0.5 shrink-0 text-[#0967ff]" aria-hidden="true" />
            <div>
              <p className="font-black text-[#132744]">{t('Completed within 30 days')}</p>
              <p className="mt-1 text-sm font-medium leading-6 text-[#64758c]">
                {t('Confirmed requests are reviewed and completed, or rejected with an explanation, before the 30-day deadline.')}
              </p>
            </div>
          </div>
        </div>

        <ol className="mt-8 space-y-6">
          {steps.map((step, index) => <li key={step.title} className="flex gap-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#bcd3ec] bg-white text-sm font-black text-[#0967ff]">
              {numbers.format(index + 1)}
            </span>
            <div>
              <p className="font-black text-[#20344f]">{t(step.title)}</p>
              <p className="mt-1 text-sm font-medium leading-6 text-[#667991]">{t(step.body)}</p>
            </div>
          </li>)}
        </ol>

        <div className="mt-9 border-t border-[#cfdeef] pt-6 text-sm font-medium leading-6 text-[#65768d]">
          <h2 className="font-bold text-[#2c425f]">{t('Data removed')}</h2>
          <p>{t('Account details, profile, addresses, saved services, notifications, preferences, and associated personal records.')}</p>
          <h2 className="mt-3 font-bold text-[#2c425f]">{t('Data retained')}</h2>
          <p>{t('A minimal request record for audit and proof of completion.')}</p>
        </div>
      </section>
    </div>
  </main>
}

function SuccessState({ icon, title, body, action }: {
  icon: 'mail' | 'verified'
  title: string
  body: ReactNode
  action: ReactNode
}) {
  return <div className="py-8 text-center sm:py-12">
    <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${icon === 'verified' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-[#0967ff]'}`}>
      {icon === 'verified' ? <CheckCircle2 size={34} aria-hidden="true" /> : <Mail size={32} aria-hidden="true" />}
    </span>
    <div role="status">
      <h2 className="mt-6 text-2xl font-black text-[#0d203c]">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-sm font-medium leading-7 text-[#61748c]">{body}</p>
    </div>
    <div className="mx-auto mt-7 max-w-sm">{action}</div>
  </div>
}

function messageFromError(error: unknown) {
  if (error instanceof HelpyApiError && error.status < 500 && error.message) return error.message
  if (error instanceof TypeError) return 'Check your connection and try again.'
  return 'We could not complete that request. Please try again.'
}
