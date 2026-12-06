import { ArrowLeft, ArrowRight, Check, ChevronDown, Mail, Phone, Search, UserRound } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { completeRegistration, OtpExpiredError, OtpRetryError, requestLoginOtp, requestRegistrationOtp, verifyLoginOtp } from '../api/auth'
import type { AuthDestination, Screen } from '../context/NavContext'
import { useCustomerLanguage } from '../lib/customerLanguage'
import { customerText, type CustomerMessage } from '../lib/customerLanguageText'
import { formatNationalPhone, isValidNationalPhone, nationalPhonePlaceholder, toE164Phone } from '../lib/phone'
import { PHONE_COUNTRIES } from '../pages/SignUpPage'
import { DesktopLanguageToggle } from './DesktopLanguageToggle'

const RESEND_WAIT_SECONDS = 30

function westernDigits(value: string) {
  return value.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
}

export default function DesktopAuthScreen({ screen, params, navigate, goBack, login }: { screen: Screen; params: any; navigate: (screen: Screen, params?: any) => void; goBack: () => void; login: (destination?: AuthDestination) => void }) {
  const language = useCustomerLanguage()
  const t = (label: CustomerMessage, values?: Record<string, string | number>) => customerText(language, label, values)
  const regionNames = useMemo(() => language === 'ar' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['ar-QA'], { type: 'region' }) : undefined, [language])
  const countryName = (country: (typeof PHONE_COUNTRIES)[number]) => regionNames?.of(country.iso) || country.name
  const displayError = (errorText: string) => customerText(language, errorText as CustomerMessage) ?? errorText
  const [email, setEmail] = useState(params?.email || '')
  const [firstName, setFirstName] = useState(params?.firstName || '')
  const [lastName, setLastName] = useState(params?.lastName || '')
  const [phoneNumber, setPhoneNumber] = useState(params?.phoneNumber || '')
  const [countryIso, setCountryIso] = useState('QA')
  const [countryOpen, setCountryOpen] = useState(false)
  const [countryQuery, setCountryQuery] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [code, setCode] = useState(Array(6).fill(''))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [expired, setExpired] = useState(false)
  const [resendUntil, setResendUntil] = useState(0)
  const [retryUntil, setRetryUntil] = useState(0)
  const [now, setNow] = useState(Date.now)
  const running = useRef(false)
  const codeInputs = useRef<Array<HTMLInputElement | null>>([])
  const verifying = screen === 'verify'
  const signingUp = screen === 'signup'
  const retrySeconds = Math.max(0, Math.ceil((retryUntil - now) / 1000))
  const resendSeconds = Math.max(retrySeconds, Math.ceil((resendUntil - now) / 1000))
  const waiting = retrySeconds > 0 || (verifying && resendSeconds > 0)
  const seconds = (value: number) => value.toLocaleString(language === 'ar' ? 'ar-QA' : 'en-GB', { useGrouping: false })
  const art = verifying ? 'helper-verify' : signingUp ? 'helper-sign-up' : 'helper-reading-letter'
  useEffect(() => {
    setError('')
    setExpired(false)
    setCode(Array(6).fill(''))
    if (screen === 'verify') codeInputs.current[0]?.focus()
  }, [screen, params?.email])
  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [waiting])
  const selectedCountry = PHONE_COUNTRIES.find(country => country.iso === countryIso) || PHONE_COUNTRIES[0]
  const visibleCountries = PHONE_COUNTRIES.filter(country => {
    const query = westernDigits(countryQuery.trim().toLowerCase())
    return !query || countryName(country).toLowerCase().includes(query) || country.name.toLowerCase().includes(query) || country.dial.replace(/\s/g, '').includes(query.replace(/\s/g, ''))
  })

  const pauseResend = () => {
    const sentAt = Date.now()
    setResendUntil(sentAt + RESEND_WAIT_SECONDS * 1000)
    setNow(sentAt)
  }

  const run = async (action: () => Promise<void>, fallback: CustomerMessage) => {
    if (running.current || retryUntil > Date.now()) return
    running.current = true
    setLoading(true)
    setError('')
    try {
      await action()
    } catch (reason) {
      if (reason instanceof OtpRetryError) {
        const rejectedAt = Date.now()
        const retryAfter = Math.max(RESEND_WAIT_SECONDS, reason.retryAfterSeconds ?? 0)
        setRetryUntil(rejectedAt + retryAfter * 1000)
        setNow(rejectedAt)
      }
      if (reason instanceof OtpExpiredError && verifying) setExpired(true)
      setError(reason instanceof Error ? reason.message : fallback)
    } finally {
      running.current = false
      setLoading(false)
    }
  }

  const sendCode = () => {
    if (running.current || retryUntil > Date.now()) return
    const value = email.trim().toLowerCase()
    if (signingUp && firstName.trim().length < 2) {
      setError('Enter your first name.')
      return
    }
    if (signingUp && lastName.trim().length < 2) {
      setError('Enter your last name.')
      return
    }
    const cleanPhone = toE164Phone(selectedCountry.iso, phoneNumber, selectedCountry.dial)
    if (signingUp && !isValidNationalPhone(selectedCountry.iso, phoneNumber)) {
      setError('Enter a valid mobile number.')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setError('Enter a valid email address.')
      return
    }
    if (signingUp && !accepted) {
      setError('Please accept the terms to continue.')
      return
    }
    void run(async () => {
      if (signingUp) await requestRegistrationOtp(value, cleanPhone)
      else await requestLoginOtp(value)
      pauseResend()
      navigate('verify', {
        email: value, signup: signingUp, returnTo: params?.returnTo,
        fullName: signingUp ? `${firstName.trim()} ${lastName.trim()}` : undefined,
        phoneNumber: signingUp ? cleanPhone : undefined,
      })
    }, 'Unable to send the verification code.')
  }

  const verifyCode = () => {
    if (running.current || expired || retryUntil > Date.now()) return
    const value = code.join('')
    const targetEmail = (params?.email || email).trim().toLowerCase()
    if (!targetEmail || value.length !== 6) {
      setError('Enter all six digits.')
      return
    }
    void run(async () => {
      const verified = params?.signup
        ? await completeRegistration({ name: params?.fullName || '', email: targetEmail, phoneNumber: params?.phoneNumber || '', code: value })
        : await verifyLoginOtp(targetEmail, value)
      if (verified) login(params?.returnTo)
      else setError('That verification code is not valid.')
    }, 'Unable to verify the code.')
  }

  const resendCode = () => {
    if (resendUntil > Date.now()) return
    void run(async () => {
      const targetEmail = (params?.email || email).trim().toLowerCase()
      if (params?.signup) await requestRegistrationOtp(targetEmail, params?.phoneNumber || '')
      else await requestLoginOtp(targetEmail)
      pauseResend()
      setCode(Array(6).fill(''))
      setExpired(false)
      codeInputs.current[0]?.focus()
    }, 'Unable to resend the code.')
  }

  const updateCode = (value: string, index: number) => {
    const entered = westernDigits(value).replace(/\D/g, '')
    if (!entered) {
      setCode(current => current.map((digit, digitIndex) => digitIndex === index ? '' : digit))
      if (!expired && !retrySeconds) setError('')
      return
    }
    setCode(current => {
      const next = [...current]
      entered.slice(0, 6 - index).split('').forEach((digit, offset) => { next[index + offset] = digit })
      return next
    })
    if (!expired && !retrySeconds) setError('')
    codeInputs.current[Math.min(index + entered.length, 5)]?.focus()
  }

  const handleCodeKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === 'Enter') verifyCode()
    if (event.key === 'Backspace' && !code[index] && index > 0) codeInputs.current[index - 1]?.focus()
    if (event.key === 'ArrowLeft' && index > 0) codeInputs.current[index - 1]?.focus()
    if (event.key === 'ArrowRight' && index < 5) codeInputs.current[index + 1]?.focus()
  }

  return <div className="website-shell grid min-h-screen overflow-hidden bg-[#eaf3ff] lg:grid-cols-[.9fr_1.1fr]">
    <aside className="relative hidden min-h-screen overflow-hidden bg-[linear-gradient(148deg,#0648c5,#0967ff_52%,#19a8ff)] p-10 text-white lg:flex lg:flex-col xl:p-14">
      <button onClick={() => navigate('home')} className="relative z-10 w-fit rounded-xl" aria-label={t('Helpy home')}>
        <img src="/assets/customer-app/splash-mark.png" alt="" className="h-14 w-24 object-contain" />
      </button>
      <div className="pointer-events-none absolute -right-44 top-[12%] aspect-square w-[105%] rounded-full border-[56px] border-white/10" />
      <div className="relative mx-auto grid flex-1 content-center justify-items-center py-8">
        <img src={`/assets/customer-app/${art}.png`} alt="" className="max-h-[60vh] w-[min(90%,410px)] object-contain drop-shadow-[0_25px_38px_rgba(6,45,124,.25)]" />
      </div>
    </aside>
    <div className="relative flex min-h-screen min-w-0 items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_88%_5%,rgba(118,193,255,.62),transparent_32%),radial-gradient(circle_at_8%_95%,rgba(192,216,255,.72),transparent_29%),linear-gradient(145deg,#f9fcff,#edf4ff)] px-5 py-8 sm:px-8 lg:py-10">
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full border-[28px] border-white/45"/><div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full border-[28px] border-[#cde2ff]/55"/>
      <div className="relative w-full max-w-[560px] overflow-hidden rounded-[38px] border border-white/90 bg-[linear-gradient(145deg,rgba(255,255,255,.74),rgba(245,250,255,.52))] p-7 shadow-[0_28px_80px_rgba(34,84,152,.20),inset_0_1px_0_rgba(255,255,255,.92)] backdrop-blur-2xl sm:p-9 lg:-translate-y-5">
        <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-white/95"/><div className="pointer-events-none absolute -right-20 top-16 h-52 w-52 rounded-full bg-[#74beff]/18 blur-3xl"/><div className="pointer-events-none absolute -left-16 bottom-10 h-44 w-44 rounded-full bg-[#d5e6ff]/60 blur-3xl"/>
        <div className="relative">
        <div className="mb-5 flex items-center justify-between gap-3">
          <button onClick={goBack} className="inline-flex items-center gap-2 text-sm font-black text-[#64738f] transition hover:text-[#0967ff]">
            <ArrowLeft className="rtl:rotate-180" size={16} /> {t('Back')}
          </button>
          <DesktopLanguageToggle />
        </div>
        <h1 className="text-4xl font-extrabold tracking-[-.045em] text-[#102044]">{t(verifying ? 'Verify your email' : signingUp ? 'Create your account' : 'Sign in to Helpy')}</h1>
        <p className="mt-3 leading-7 text-[#63718b]">{verifying ? <>{t('We’ve sent a 6-digit code to')} <bdi>{params?.email || email}</bdi>.</> : t(signingUp ? 'Create your free account to save bookings, places and providers you trust.' : 'Enter your email address to receive a secure sign-in code.')}</p>
        {verifying ? <>
          <div className="mt-8 flex justify-between gap-2 sm:gap-3" dir="ltr" aria-label={t('Six-digit verification code')}>
            {code.map((digit, index) => <input key={index} ref={element => { codeInputs.current[index] = element }} value={digit} onChange={event => updateCode(event.target.value, index)} onKeyDown={event => handleCodeKeyDown(event, index)} onFocus={event => event.currentTarget.select()} inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'} maxLength={6} aria-label={t('Digit {index} of 6', { index: index + 1 })} className="h-14 w-11 rounded-2xl border border-white/95 bg-white/55 text-center text-xl font-black shadow-[0_8px_18px_rgba(59,111,178,.10),inset_0_1px_0_rgba(255,255,255,.9)] outline-none backdrop-blur-md transition sm:h-16 sm:w-14 sm:text-2xl focus:border-[#0967ff] focus:bg-white/80 focus:ring-4 focus:ring-blue-100" />)}
          </div>
          {(error || expired) && <p role="alert" className="mt-4 text-sm font-bold text-red-600">{error ? displayError(error) : t('Your code expired. Request a new code to continue.')}</p>}
          <button onClick={verifyCode} disabled={loading || expired || retrySeconds > 0} className="mt-7 h-14 w-full rounded-2xl bg-gradient-to-r from-[#0967ff] to-[#3d8dff] text-sm font-black text-white shadow-[0_14px_30px_rgba(9,103,255,.28)] transition hover:brightness-105 disabled:opacity-70">{retrySeconds > 0 ? t('Try again in {seconds}s', { seconds: seconds(retrySeconds) }) : t(loading ? 'Verifying…' : params?.signup ? 'Create account' : 'Verify & continue')}</button>
          <button onClick={resendCode} disabled={loading || resendSeconds > 0} className="mt-3 min-h-11 w-full text-sm font-black text-[#0967ff] disabled:text-[#526482]">{resendSeconds > 0 ? t('Resend code in {seconds}s', { seconds: seconds(resendSeconds) }) : t('Resend code')}</button>
        </> : <>
          {signingUp && <><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="block text-sm font-black">{t("First name")}<div className="mt-2 flex h-12 items-center rounded-2xl border border-white/90 bg-white/80 px-4 shadow-sm focus-within:border-[#0967ff] focus-within:ring-4 focus-within:ring-blue-100"><UserRound size={18} className="me-3 shrink-0 text-[#7e8da9]"/><input value={firstName} onChange={event => setFirstName(event.target.value)} autoComplete="given-name" placeholder={t("First name")} className="min-w-0 flex-1 bg-transparent text-base font-bold outline-none"/></div></label><label className="block text-sm font-black">{t("Last name")}<div className="mt-2 flex h-12 items-center rounded-2xl border border-white/90 bg-white/80 px-4 shadow-sm focus-within:border-[#0967ff] focus-within:ring-4 focus-within:ring-blue-100"><input value={lastName} onChange={event => setLastName(event.target.value)} autoComplete="family-name" placeholder={t("Last name")} className="min-w-0 flex-1 bg-transparent text-base font-bold outline-none"/></div></label></div><div className="relative mt-4"><label htmlFor="signup-phone" className="block text-sm font-black">{t("Phone number")}</label><div className="mt-2 flex h-12 items-center rounded-2xl border border-white/90 bg-white/80 shadow-sm focus-within:border-[#0967ff] focus-within:ring-4 focus-within:ring-blue-100"><button type="button" onClick={() => { setCountryOpen(value => !value); setCountryQuery('') }} className="flex h-full items-center gap-1.5 border-e border-[#dbe6f5] px-3 text-sm font-black text-[#334565]" aria-label={t("Select country code")} aria-expanded={countryOpen}><bdi>{selectedCountry.dial}</bdi><ChevronDown size={15} className={`text-[#71809a] transition ${countryOpen ? 'rotate-180' : ''}`}/></button><Phone size={18} className="ms-3 me-2 shrink-0 text-[#7e8da9]"/><input id="signup-phone" value={formatNationalPhone(selectedCountry.iso, phoneNumber)} onChange={event => setPhoneNumber(westernDigits(event.target.value).replace(/\D/g, ''))} dir="ltr" inputMode="tel" autoComplete="tel-national" placeholder={nationalPhonePlaceholder(selectedCountry.iso)} className={'min-w-0 flex-1 bg-transparent px-3 text-base font-bold outline-none placeholder:font-medium placeholder:text-[#a0aec0] ' + (language === 'ar' ? 'text-right' : '')}/></div>{countryOpen && <><button type="button" onClick={() => setCountryOpen(false)} className="fixed inset-0 z-30 cursor-default" aria-label={t("Close country selector")}/><div className="absolute left-0 right-0 top-[72px] z-40 max-h-[300px] overflow-y-auto rounded-[20px] border border-white/95 bg-white/95 p-2 shadow-[0_18px_45px_rgba(28,64,116,.22)] backdrop-blur-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"><label className="mb-1 flex h-10 items-center gap-2 rounded-xl bg-[#f3f7fd] px-3 text-[#7789a5]"><Search size={15}/><input value={countryQuery} onChange={event => setCountryQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setCountryOpen(false) }} autoFocus placeholder={t("Search country or code")} className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold outline-none placeholder:font-medium"/></label>{!visibleCountries.length && <p className="px-3 py-4 text-sm text-[#526482]">{t('No countries match your search.')}</p>}{visibleCountries.map(country => <button key={country.iso} type="button" onClick={() => { setCountryIso(country.iso); setPhoneNumber(''); setCountryOpen(false); setCountryQuery(''); setError('') }} className={`flex w-full items-center gap-3 rounded-[14px] px-3 py-3 text-start transition ${country.iso === countryIso ? 'bg-blue-50 text-[#0967ff]' : 'text-[#334565] hover:bg-[#f5f9ff]'}`}><span className="min-w-0 flex-1 truncate text-[13px] font-black">{countryName(country)}</span><bdi className="text-[13px] font-black">{country.dial}</bdi>{country.iso === countryIso && <Check size={16} strokeWidth={3}/>}</button>)}</div></>}</div></>}
          <label htmlFor="auth-email" className="mt-5 block text-sm font-black">{t("Email address")}</label>
          <div className="mt-2 flex h-12 items-center rounded-2xl border border-white/90 bg-white/80 px-4 shadow-sm focus-within:border-[#0967ff] focus-within:ring-4 focus-within:ring-blue-100"><Mail size={18} className="me-3 shrink-0 text-[#7e8da9]"/><input id="auth-email" value={email} onChange={event => setEmail(event.target.value)} onKeyDown={event => event.key === 'Enter' && sendCode()} dir="ltr" type="email" autoComplete="email" placeholder="you@example.com" className="min-w-0 flex-1 bg-transparent text-base font-bold outline-none"/></div>
          <p className="mt-3 text-sm font-semibold leading-6 text-[#73809a]">{t("We’ll send a one-time verification code. No password is required.")}</p>
          {signingUp && <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm font-semibold leading-6 text-[#64738f]"><button type="button" onClick={() => setAccepted(value => !value)} className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${accepted ? 'border-[#0967ff] bg-[#0967ff] text-white' : 'border-[#c8d5e8] bg-white text-transparent'}`} aria-pressed={accepted} aria-label={t("Accept terms")}><Check size={14} strokeWidth={3}/></button><span>{t('I agree to Helpy’s')} <a href="/#terms" target="_blank" rel="noopener" className="font-black text-[#0967ff]">{t('Terms')}</a> {t('and')} <a href="/#privacy" target="_blank" rel="noopener" className="font-black text-[#0967ff]">{t('Privacy Policy')}</a>.</span></label>}
          {error && <p role="alert" className="mt-3 text-sm font-bold text-red-500">{displayError(error)}</p>}
          <button onClick={sendCode} disabled={loading || retrySeconds > 0} className="mt-4 h-12 w-full rounded-2xl bg-gradient-to-r from-[#0967ff] to-[#3d8dff] text-sm font-black text-white shadow-[0_14px_30px_rgba(9,103,255,.28)] transition hover:brightness-105 disabled:opacity-70">{retrySeconds > 0 ? t('Try again in {seconds}s', { seconds: seconds(retrySeconds) }) : loading || signingUp ? t(loading ? 'Sending code…' : 'Create account') : <>{t('Continue')} <ArrowRight size={17} className="ms-1 inline rtl:rotate-180" /></>}</button>
          <p className="mt-3 text-center text-sm font-semibold text-[#71809a]">{signingUp
            ? <>{t('Already have an account?')} <button onClick={() => navigate('login', { returnTo: params?.returnTo })} className="font-black text-[#0967ff]">{t("Sign in")}</button></>
            : <>{t('New to Helpy?')} <button onClick={() => navigate('signup', { returnTo: params?.returnTo })} className="font-black text-[#0967ff]">{t("Create an account")}</button></>}</p>
        </>}
        </div>
      </div>
    </div>
  </div>
}
