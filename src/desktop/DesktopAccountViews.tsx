import { useEffect, useRef, useState, type ElementType, type ReactNode } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Building2,
  Camera,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Edit3,
  FileText,
  Gift,
  Heart,
  Home,
  Languages,
  LogOut,
  LocateFixed,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  User,
  Wallet,
  X,
} from 'lucide-react'
import type { Screen } from '../context/NavContext'
import { useHelpyData, type LiveAddress } from '../context/HelpyDataContext'
import { getHelpyAccessToken, hasHelpyUserSession, helpyApi, helpyNotificationId, isUnreadHelpyNotification, validHelpyProfilePhoto, type HelpyNotification } from '../api/helpy'
import { localizedAccountField, useAccountText, type AccountMessage } from '../lib/desktopAccountText'
import { getCustomerLanguage, setCustomerLanguage, type CustomerLanguage } from '../lib/customerLanguage'
import { useDesktopSaved } from './DesktopSaved'

type Navigate = (screen: Screen, params?: any) => void

export type DesktopAccountViewsProps = {
  screen: 'profile' | 'wallet' | 'addresses' | 'notifications'
  navigate: Navigate
}

type AccountScreen = 'profile' | 'wallet' | 'favorites' | 'addresses' | 'notifications' | 'contact-us' | 'terms' | 'privacy'

const accountItems: Array<{ screen: AccountScreen; label: AccountMessage; icon: ElementType }> = [
  { screen: 'profile', label: 'My profile', icon: User },
  { screen: 'wallet', label: 'Wallet', icon: Wallet },
  { screen: 'favorites', label: 'Saved services', icon: Heart },
  { screen: 'addresses', label: 'Saved addresses', icon: MapPin },
]

const helpItems: Array<{ screen: AccountScreen; label: AccountMessage; icon: ElementType }> = [
  { screen: 'contact-us', label: 'Help centre', icon: MessageCircle },
  { screen: 'terms', label: 'Terms of service', icon: FileText },
  { screen: 'privacy', label: 'Privacy & data', icon: ShieldCheck },
]

export default function DesktopAccountViews({ screen, navigate }: DesktopAccountViewsProps) {
  const { t } = useAccountText()
  if (!hasHelpyUserSession()) return <div className="rounded-[28px] border border-blue-100 bg-white px-6 py-20 text-center">
    <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-blue-50 text-[#0967ff]"><User size={28} /></span>
    <h1 className="mt-5 text-3xl font-black text-[#0b1637]">{t('Sign in to view your account')}</h1>
    <p className="mt-2 text-sm font-medium text-slate-500">{t('Your profile and notifications are private.')}</p>
    <button onClick={() => navigate('login', { returnTo: { screen } })} className="mt-6 rounded-xl bg-[#0967ff] px-6 py-3 text-sm font-black text-white">{t('Sign in')}</button>
  </div>
  if (screen === 'notifications') return <NotificationsView navigate={navigate} />
  const active = screen === 'wallet' || screen === 'addresses' ? screen : 'profile'
  return <div className="mx-auto flex min-h-[calc(100dvh-122px)] max-w-[1280px] flex-col lg:min-h-[calc(100dvh-138px)]">
    <div data-account-layout className={active === 'profile' ? 'mb-8' : 'mb-8 grid grid-cols-[204px_minmax(0,1fr)] items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-7 xl:grid-cols-[240px_minmax(0,1fr)] xl:gap-8'}>
      {active !== 'profile' && <AccountRail active={active} navigate={navigate} />}
      <div className="min-w-0">{active === 'wallet' ? <WalletView /> : active === 'addresses' ? <AddressesView /> : <ProfileView navigate={navigate} />}</div>
    </div>
    <AccountLegalFooter navigate={navigate} />
  </div>
}

function AccountRail({ active, navigate }: { active: AccountScreen; navigate: Navigate }) {
  const { t } = useAccountText()
  const signOut = () => {
    void helpyApi.signOut()
    navigate('home')
  }
  return (
    <aside className="sticky top-24 h-fit min-w-0 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
      <nav className="p-2" aria-label={t("Account navigation")}>
        <div className="space-y-1">
          {accountItems.map(({ screen, label, icon: Icon }) => {
            const current = active === screen
            return <button key={screen} onClick={() => navigate(screen)} aria-current={current ? 'page' : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-start text-sm font-bold ${current ? 'bg-blue-50 text-[#0967ff]' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
              <Icon size={19} className="shrink-0" />
              <span className="min-w-0">{t(label)}</span>
            </button>
          })}
        </div>
      </nav>
      <div className="border-t border-slate-100 p-2"><button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-start text-sm font-bold text-slate-500 hover:bg-slate-50 hover:text-[#0967ff]"><LogOut size={19} className="shrink-0" />{t("Sign out")}</button></div>
    </aside>
  )
}

function AccountLegalFooter({ navigate }: { navigate: Navigate }) {
  const { t } = useAccountText()
  return <footer className="mt-auto border-t border-slate-200 pt-5"><nav className="flex flex-wrap gap-x-6 gap-y-3" aria-label={t("Support and legal")}>{helpItems.map(({ screen, label, icon: Icon }) => <button key={screen} onClick={() => navigate(screen)} className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-[#0967ff]"><Icon size={16} />{t(label)}</button>)}<a href="/delete-account/" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-[#0967ff]"><Trash2 size={16} />{t("Delete account")}</a></nav></footer>
}

function PageHeading({ title, action, icon: Icon }: { eyebrow?: string; title: string; description?: string; action?: ReactNode; icon?: ElementType }) {
  return <div className="mb-6 flex min-w-0 flex-wrap items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-3">{Icon && <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0967ff]"><Icon size={23} aria-hidden="true" /></span>}<h1 className="min-w-0 text-[28px] font-black leading-tight tracking-[-.035em] text-[#0b1637] [overflow-wrap:anywhere]">{title}</h1></div>{action}</div>
}

function ProfileView({ navigate }: { navigate: Navigate }) {
  const { t, locale, intlLocale, number, money: formatMoney, error: profileError } = useAccountText()
  const data = useHelpyData()
  const { saved: savedCatalog } = useDesktopSaved()
  const savedServiceCount = savedCatalog.services.length
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', nameAr: '', email: '', phone: '' })
  const [photo, setPhoto] = useState<File>()
  const [photoPreview, setPhotoPreview] = useState('')
  const [failedImage, setFailedImage] = useState('')
  const savingRef = useRef(false)
  const profile = data.profile
  const name = profile && (localizedAccountField(profile.raw, locale, 'name') || profile.name)
  const image = photoPreview || profile?.image
  const completion = [profile?.name, profile?.email, profile?.phone].filter(value => value?.trim()).length / 3

  useEffect(() => {
    if (profile && !editing) {
      setForm({ name: profile.name, nameAr: textOf(profile.raw, 'name_ar', 'name_arabic'), email: profile.email, phone: profile.phone })
    }
  }, [profile, editing])
  useEffect(() => {
    if (!photo) { setPhotoPreview(''); return }
    const url = URL.createObjectURL(photo)
    setPhotoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])
  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(false), 2600)
    return () => window.clearTimeout(timer)
  }, [saved])

  const setField = (key: keyof typeof form, value: string) => {
    setForm(current => ({ ...current, [key]: value }))
    setError('')
  }
  const saveProfile = async () => {
    if (!profile || savingRef.current) return
    const name = form.name.trim()
    const email = (profile.email || form.email).trim().toLowerCase()
    const phoneNumber = (profile.phone || form.phone).replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
      .trim().replace(/^\+/, '').replace(/[\s()-]/g, '')
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{8,15}$/.test(phoneNumber)) {
      setError(t('Enter your name, a valid email, and a phone number with its country code.'))
      return
    }
    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      await data.updateProfile({ name, nameAr: form.nameAr.trim(), email, phoneNumber, aboutMe: profile.about, photo })
      setPhoto(undefined)
      setEditing(false)
      setSaved(true)
    } catch (cause) {
      setError(profileError(cause, 'Unable to update your profile.'))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const nextBooking = data.bookings.find(booking => ['confirmed', 'requested', 'in-progress'].includes(booking.state))
  const latestWallet = data.walletHistory[0] ? asRecord(data.walletHistory[0]) : null
  const unreadNotifications = data.notifications.filter(isUnreadHelpyNotification).length

  return <>
    <PageHeading title={t('My profile')} icon={User} action={<div className="flex shrink-0 items-center gap-2">
      {editing && <button disabled={saving} onClick={() => { setEditing(false); setPhoto(undefined); setError('') }}
        className="rounded-xl border border-blue-100 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 disabled:opacity-60">{t('Cancel')}</button>}
      <button disabled={saving || data.accountLoading || !profile}
        onClick={() => { if (editing) void saveProfile(); else { setSaved(false); setEditing(true) } }}
        className="inline-flex items-center gap-2 rounded-xl bg-[#0967ff] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0759df] disabled:opacity-60">
        <Edit3 size={16} />{saving ? t('Saving…') : editing ? t('Save changes') : t('Edit profile')}
      </button>
    </div>} />
    {saved && <div role="status" className="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
      <CheckCircle2 size={17} />{t('Your profile changes have been saved.')}
    </div>}
    {error && <div role="alert" className="mb-5 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600">{error}</div>}
    <section aria-label={t('Profile overview')} className="min-w-0 overflow-hidden rounded-[26px] border border-blue-100 bg-white shadow-sm">
      {!profile ? <div className="p-6 text-sm font-semibold text-slate-500">
        {data.accountLoading ? <p role="status">{t('Loading your profile…')}</p> : <>
          <p role="alert">{t('Couldn’t load your profile')}</p>
          <button className="mt-2 font-bold text-[#0967ff] underline" onClick={() => { void data.refreshAccount() }}>{t('Try again')}</button>
        </>}
      </div> : <>
        <div className="flex flex-wrap items-center gap-5 p-6">
          <span className="grid aspect-square w-20 shrink-0 place-items-center overflow-hidden rounded-[24px] bg-blue-50 text-2xl font-black text-[#0967ff]">
            {image && failedImage !== image ? <img src={image} alt="" className="h-full w-full object-cover" onError={() => setFailedImage(image)} />
              : (name || 'H').slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-black text-[#0b1637]"><bdi>{name || t('Your Helpy account')}</bdi></h2>
            {editing ? <div className="mt-2 flex flex-wrap items-center gap-3">
              <label className="cursor-pointer rounded-xl border border-blue-100 px-3 py-2 text-sm font-bold text-[#0967ff] focus-within:ring-2 focus-within:ring-blue-400">
                <Camera className="me-1 inline" size={15} aria-hidden="true" />{t('Choose profile photo')}
                <input type="file" accept="image/jpeg,image/png" className="sr-only" disabled={saving}
                  aria-label={t('Choose profile photo')} onChange={event => {
                    const file = event.currentTarget.files?.[0]
                    event.currentTarget.value = ''
                    if (!file) return
                    if (!validHelpyProfilePhoto(file)) { setError(t('Choose a JPG or PNG photo up to 2 MB.')); return }
                    setPhoto(file)
                    setError('')
                  }} />
              </label>
              {photo && <button type="button" disabled={saving} className="text-sm font-semibold text-slate-500 hover:text-[#0967ff]"
                onClick={() => { setPhoto(undefined); setError('') }}>{t('Discard selected photo')}</button>}
            </div> : <>
              <p className="mt-1 truncate text-sm font-semibold text-slate-500">{profile.email ? <bdi dir="ltr">{profile.email}</bdi> : t('Add your email address')}</p>
              <p className="mt-1 text-sm font-semibold text-slate-500">{profile.phone ? <bdi dir="ltr">{profile.phone}</bdi> : t('Add your mobile number')}</p>
            </>}
          </div>
          <div className="min-w-[170px]">
            <div className="flex items-center justify-between gap-4 text-xs font-black text-slate-600"><span>{t('Profile complete')}</span>
              <span>{new Intl.NumberFormat(intlLocale, { style: 'percent' }).format(completion)}</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#0967ff]" style={{ width: (completion * 100) + '%' }} /></div>
          </div>
        </div>
        <fieldset className="min-w-0 border-t border-slate-100 p-6" disabled={saving}>
          <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-5">
            <Field label={t('Full name')} value={editing ? form.name : name || form.name} editing={editing} onChange={value => setField('name', value)} />
            {(editing || form.nameAr) && <Field label={t('Name in Arabic')} value={form.nameAr} editing={editing} onChange={value => setField('nameAr', value)} />}
            <Field label={t('Email address')} value={form.email} editing={editing && !profile.email} type="email" onChange={value => setField('email', value)} />
            <Field label={t('Mobile number')} value={form.phone} editing={editing && !profile.phone} type="tel" onChange={value => setField('phone', value)} />
          </div>
        </fieldset>
      </>}
    </section>
    <section className="mt-6 grid gap-5 lg:grid-cols-3">
      <button onClick={() => navigate('orders')} className="min-w-0 rounded-[24px] border border-blue-100 bg-white p-5 text-start shadow-sm transition hover:border-blue-200 hover:shadow-md"><div className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-2 text-sm font-black text-[#0b1637]"><CalendarDays size={18} className="text-[#0967ff]"/>{t("Upcoming booking")}</span><ArrowRight size={17} className="text-[#0967ff] rtl:rotate-180"/></div>{nextBooking ? <div className="mt-5"><p className="truncate text-base font-black text-[#0b1637]">{nextBooking.service}</p><p className="mt-1 truncate text-sm font-semibold text-slate-500">{nextBooking.provider}</p><p className="mt-4 text-xs font-black text-[#0967ff]">{[nextBooking.date, nextBooking.time].filter(Boolean).join(' · ') || nextBooking.status}</p></div> : <p className="mt-5 text-sm font-semibold leading-6 text-slate-500">{t("No upcoming booking yet. Explore services when you are ready.")}</p>}</button>
      <button onClick={() => navigate('wallet')} className="min-w-0 rounded-[24px] border border-blue-100 bg-white p-5 text-start shadow-sm transition hover:border-blue-200 hover:shadow-md"><div className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-2 text-sm font-black text-[#0b1637]"><Wallet size={18} className="text-[#0967ff]"/>{t("Helpy wallet")}</span><ArrowRight size={17} className="text-[#0967ff] rtl:rotate-180"/></div><p className="mt-5 text-2xl font-black tracking-tight text-[#0b1637]">{profile?.wallet == null ? '—' : formatMoney(profile.wallet)}</p><p className="mt-1 text-sm font-semibold text-slate-500">{t("Available balance")}</p><p className="mt-4 truncate text-xs font-bold text-slate-500">{latestWallet ? localizedAccountField(latestWallet, locale, 'title', 'description', 'remarks', 'transaction_type_text') || t('Latest wallet activity') : t(data.walletHistoryError ? 'Couldn’t load wallet history' : 'No wallet activity yet')}</p></button>
      <button onClick={() => navigate('addresses')} className="min-w-0 rounded-[24px] border border-blue-100 bg-white p-5 text-start shadow-sm transition hover:border-blue-200 hover:shadow-md"><div className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-2 text-sm font-black text-[#0b1637]"><MapPin size={18} className="text-[#0967ff]"/>{t("Saved addresses")}</span><ArrowRight size={17} className="text-[#0967ff] rtl:rotate-180"/></div>{data.addresses[0] ? <div className="mt-5"><p className="text-base font-black text-[#0b1637]">{displayAddressTitle(data.addresses[0], locale, t)}</p><p className="mt-1 line-clamp-2 text-sm font-semibold leading-6 text-slate-500">{displayAddressText(data.addresses[0], locale) || t('Address details are ready for checkout.')}</p><p className="mt-4 text-xs font-black text-[#0967ff]">{t(data.addresses.length === 1 ? '{count} saved address' : '{count} saved addresses', { count: number(data.addresses.length) })}</p></div> : <p className="mt-5 text-sm font-semibold leading-6 text-slate-500">{t("Save an address once for faster checkout.")}</p>}</button>
    </section>
    <section className="mt-6 rounded-[26px] border border-blue-100 bg-white p-6 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-black text-[#0b1637]">{t("Your account")}</h2><p className="mt-1 text-sm font-medium text-slate-500">{t("Everything important, in one place.")}</p></div><button onClick={() => navigate('notifications')} className="inline-flex items-center gap-2 text-sm font-black text-[#0967ff]"><Bell size={17}/>{unreadNotifications ? t('{count} new updates', { count: number(unreadNotifications) }) : t('Notifications')}<ArrowRight size={15} className="rtl:rotate-180"/></button></div><div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><ProfileShortcut icon={<Heart size={18}/>} title={t("Saved services")} detail={savedServiceCount ? t('{count} saved for later', { count: number(savedServiceCount) }) : t('Keep providers you love close')} onClick={() => navigate('favorites')} /><ProfileShortcut icon={<Bell size={18}/>} title={t("Booking updates")} detail={unreadNotifications ? t(unreadNotifications === 1 ? '{count} unread notification' : '{count} unread notifications', { count: number(unreadNotifications) }) : t('You are all caught up')} onClick={() => navigate('notifications')} /><ProfileShortcut icon={<MessageCircle size={18}/>} title={t("Help & support")} detail={t("Chat with Helpy when you need us")} onClick={() => navigate('contact-us')} /></div></section>
    {profile && <AccountLanguagePreference savedLanguage={profile.raw.language} refreshAccount={data.refreshAccount} />}
  </>
}

function AccountLanguagePreference({ savedLanguage, refreshAccount }: {
  savedLanguage: unknown
  refreshAccount: () => Promise<void>
}) {
  const { locale, t } = useAccountText()
  const [confirmed, setConfirmed] = useState<CustomerLanguage>()
  const [selection, setSelection] = useState<CustomerLanguage>()
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<'saved' | 'error'>()
  const writing = useRef(false)
  const accountLanguage = confirmed ?? (savedLanguage === 'en' || savedLanguage === 'ar' ? savedLanguage : undefined)
  const selected = selection ?? accountLanguage ?? locale
  const alreadyApplied = selected === accountLanguage && selected === locale

  useEffect(() => {
    if (confirmed === savedLanguage) setConfirmed(undefined)
  }, [confirmed, savedLanguage])

  const save = async () => {
    const token = hasHelpyUserSession() ? getHelpyAccessToken() : null
    if (!token || alreadyApplied || writing.current) return
    writing.current = true
    setSaving(true)
    setNotice(undefined)
    try {
      if (selected !== accountLanguage) await helpyApi.updateCustomerLanguage(selected, token)
      if (!hasHelpyUserSession() || getHelpyAccessToken() !== token) return
      setConfirmed(selected)
      if (getCustomerLanguage() !== selected) setCustomerLanguage(selected)
      else if (selected !== accountLanguage) await refreshAccount()
      setNotice('saved')
      setSelection(undefined)
    } catch {
      if (getHelpyAccessToken() === token) setNotice('error')
    } finally {
      writing.current = false
      setSaving(false)
    }
  }

  return <form aria-labelledby="account-language-title" onSubmit={event => { event.preventDefault(); void save() }}
    className="mt-6 rounded-[26px] border border-blue-100 bg-white p-6 shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h2 id="account-language-title" className="flex items-center gap-2 text-lg font-black text-[#0b1637]">
          <Languages size={18} className="shrink-0 text-[#0967ff]" aria-hidden="true" />{t('Account language')}
        </h2>
        <p className="mt-1 text-sm font-medium text-slate-600">{t('Save your preferred language to your Helpy account and use it on this website.')}</p>
      </div>
      <fieldset disabled={saving} className="flex min-w-0 flex-wrap items-center gap-2.5">
        <select aria-labelledby="account-language-title" value={selected} onChange={event => {
          setSelection(event.target.value === 'ar' ? 'ar' : 'en')
          setNotice(undefined)
        }} className="h-11 rounded-xl border border-blue-100 bg-blue-50/50 px-3 text-sm font-bold text-[#0b1637] outline-none focus:border-[#0967ff] focus:ring-2 focus:ring-blue-100">
          <option value="en" lang="en">English</option>
          <option value="ar" lang="ar">العربية</option>
        </select>
        <button type="submit" disabled={alreadyApplied} className="h-11 rounded-xl bg-[#0967ff] px-4 text-sm font-bold text-white hover:bg-[#0759df] disabled:opacity-60">
          {t(saving ? 'Saving language…' : 'Save language')}
        </button>
      </fieldset>
    </div>
    {notice && <p role={notice === 'error' ? 'alert' : 'status'} className={'mt-3 text-sm font-semibold ' + (notice === 'error' ? 'text-rose-700' : 'text-emerald-700')}>
      {t(notice === 'error' ? 'Couldn’t save your language preference. Try again.' : 'Your language preference is saved.')}
    </p>}
  </form>
}

function ProfileShortcut({ icon, title, detail, onClick }: { icon: ReactNode; title: string; detail: string; onClick: () => void }) {
  return <button onClick={onClick} className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-100 bg-[#fbfdff] p-4 text-start transition hover:border-blue-100 hover:bg-blue-50"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0967ff]">{icon}</span><span className="min-w-0 flex-1"><span className="block text-sm font-black text-[#0b1637]">{title}</span><span className="mt-0.5 block truncate text-xs font-semibold text-slate-500">{detail}</span></span><ChevronRight size={17} className="shrink-0 text-slate-400 rtl:rotate-180"/></button>
}

const asRecord = (value: unknown): Record<string, unknown> => value && typeof value === 'object' ? value as Record<string, unknown> : {}
const valueOf = (row: Record<string, unknown>, ...keys: string[]) => keys.map(key => row[key]).find(value => value !== null && value !== undefined && value !== '')
const textOf = (row: Record<string, unknown>, ...keys: string[]) => String(valueOf(row, ...keys) || '')

function WalletView() {
  const { t, locale, money: formatMoney } = useAccountText()
  const data = useHelpyData()
  const balance = data.profile?.wallet
  const rows = data.walletHistory.flatMap(value => {
    const row = asRecord(value)
    const id = textOf(row, 'id', 'wallet_history_id', 'transaction_id')
    const type = textOf(row, 'type').toLowerCase()
    const amountValue = valueOf(row, 'amount', 'wallet_amount', 'transaction_amount')
    const amount = typeof amountValue === 'number' || (typeof amountValue === 'string' && amountValue.trim()) ? Number(amountValue) : NaN
    if (!id || !Number.isFinite(amount) || (type !== 'credit' && type !== 'debit')) return []
    const credit = type === 'credit'
    return [{
      id, credit, amount: Math.abs(amount),
      title: localizedAccountField(row, locale, 'description', 'title', 'remarks') || t(credit ? 'Wallet credit' : 'Wallet debit'),
      time: textOf(row, 'formatted_created_at', 'created_at_formatted', 'created_at', 'date'),
    }]
  })
  return <>
    <PageHeading title={t('Wallet')} action={<button disabled={data.accountLoading} onClick={() => void data.refreshAccount()} className="inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-white px-4 py-3 text-sm font-black text-[#0967ff] hover:bg-blue-50 disabled:opacity-50">
      <RefreshCw size={16} aria-hidden="true" />{t('Refresh wallet')}
    </button>} />
    <section className="relative overflow-hidden rounded-[30px] bg-[linear-gradient(120deg,#073f9e_0%,#0967ff_53%,#38a3ff_100%)] p-7 text-white shadow-[0_24px_55px_rgba(9,103,255,.28)] sm:p-8">
      <div className="flex items-center gap-2 text-sm font-bold text-blue-100"><Wallet size={17} />{t('Available balance')}</div>
      <p className="mt-4 text-4xl font-black tracking-[-.04em] sm:text-5xl">{balance == null ? '—' : formatMoney(balance)}</p>
      {balance == null && !data.accountLoading && <p className="mt-2 text-sm font-semibold text-blue-100">{t('Balance unavailable')}</p>}
    </section>
    <section className="mt-6 overflow-hidden rounded-[26px] border border-blue-100 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-6 py-5"><h2 className="text-lg font-black text-[#0b1637]">{t('Wallet activity')}</h2></div>
      {data.walletHistoryError && <p role="alert" className="px-6 py-5 text-sm font-bold text-rose-700">
        {t('Couldn’t load wallet history')} <button className="underline" onClick={() => void data.refreshAccount()}>{t('Try again')}</button>
      </p>}
      {data.accountLoading && !rows.length && <p role="status" className="px-6 py-12 text-center text-sm font-bold text-slate-500">{t('Loading wallet activity…')}</p>}
      {!!rows.length && <ul className="divide-y divide-slate-100">{rows.map(({ id, credit, amount, title, time }) => <li key={id} className="flex items-center gap-4 px-6 py-4">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${credit ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-[#0967ff]'}`}>
          {credit ? <ArrowDownLeft size={18} aria-hidden="true" /> : <ArrowUpRight size={18} aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-[#0b1637]"><bdi>{title}</bdi></p>
          {time && time !== '-' && <p className="mt-0.5 text-xs font-semibold text-slate-500"><bdi>{time}</bdi></p>}
        </div>
        <bdi dir="ltr" className={`whitespace-nowrap text-sm font-black tabular-nums ${credit ? 'text-emerald-700' : 'text-[#0b1637]'}`}>{credit ? '+' : '−'} {formatMoney(amount)}</bdi>
      </li>)}</ul>}
      {!data.accountLoading && !data.walletHistoryError && !rows.length && <div className="px-6 py-14 text-center">
        <Wallet className="mx-auto text-[#0967ff]" size={26} />
        <p className="mt-3 text-sm font-bold text-slate-600">{t('No wallet activity yet')}</p>
      </div>}
    </section>
  </>
}

function AddressesView() {
  const { t, locale } = useAccountText()
  const data = useHelpyData()
  const [dialog, setDialog] = useState<{ kind: 'add' } | { kind: 'edit' | 'delete'; address: LiveAddress } | null>(null)
  const [status, setStatus] = useState<AccountMessage | ''>('')
  const open = (next: NonNullable<typeof dialog>) => {
    setStatus('')
    setDialog(next)
  }
  const close = () => setDialog(null)
  return <>
    <PageHeading title={t("Saved addresses")} icon={MapPin} action={
      <button onClick={() => open({ kind: 'add' })} className="inline-flex items-center gap-2 rounded-xl bg-[#0967ff] px-4 py-3 text-sm font-black text-white shadow-lg shadow-blue-200 transition hover:bg-[#0759df]">
        <Plus size={17}/>{t("Add location")}
      </button>
    } />
    {status && <div role="status" className="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
      <CheckCircle2 size={17}/>{t(status)}
    </div>}
    {data.addressError && <p role="alert" className="mb-5 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
      {t('Saved addresses couldn’t load.')} <button className="underline" onClick={() => void data.refreshAccount()}>{t("Try again")}</button>
    </p>}
    {data.accountLoading && !data.addresses.length ? <div role="status" className="rounded-[28px] border border-blue-100 bg-white px-6 py-16 text-center text-sm font-bold text-slate-500">{t("Loading saved addresses…")}</div>
      : data.addresses.length ? <section className="grid gap-3" aria-label={t("Saved address list")}>
          {data.addresses.map(address => {
            const title = displayAddressTitle(address, locale, t)
            const type = addressType(address)
            const Icon = locationKinds.find(kind => kind.type === type)?.icon || MapPin
            return <article key={address.id} className="flex flex-wrap items-start gap-3 rounded-[24px] border border-blue-100 bg-white p-4 shadow-sm sm:items-center sm:p-5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-50 text-[#0967ff]"><Icon size={22}/></span>
              <div className="min-w-44 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-black text-[#0b1637]"><bdi>{title}</bdi></h2>
                  {addressIsDefault(address) && <span className="rounded-lg bg-blue-50 px-2 py-1 text-xs font-bold text-[#0759df]">{t("Default")}</span>}
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-600"><bdi>{displayAddressText(address, locale) || t('Address details unavailable')}</bdi></p>
              </div>
              {/^[1-9]\d*$/.test(address.id) && <div className="ms-auto flex gap-2">
                <button type="button" onClick={() => open({ kind: 'edit', address })} aria-label={t("Edit {name}", { name: title })} className="grid h-10 w-10 place-items-center rounded-xl border border-blue-100 text-[#0967ff] hover:bg-blue-50">
                  <Edit3 size={17}/>
                </button>
                <button type="button" onClick={() => open({ kind: 'delete', address })} aria-label={t("Delete {name}", { name: title })} className="grid h-10 w-10 place-items-center rounded-xl border border-rose-100 text-rose-700 hover:bg-rose-50">
                  <Trash2 size={17}/>
                </button>
              </div>}
            </article>
          })}
        </section>
        : !data.addressError && <div className="rounded-[28px] border border-dashed border-blue-200 bg-white px-6 py-16 text-center">
          <MapPin className="mx-auto text-[#0967ff]" size={29}/>
          <h2 className="mt-5 text-xl font-black text-[#0b1637]">{t("No saved addresses yet")}</h2>
          <p className="mt-2 text-sm font-medium text-slate-500">{t("Add a location once and select it quickly during checkout.")}</p>
          <button onClick={() => open({ kind: 'add' })} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0967ff] px-5 py-3 text-sm font-black text-white"><Plus size={16}/>{t("Add your first location")}</button>
        </div>}
    {dialog?.kind === 'delete' ? <AddressDeleteDialog
      entry={dialog.address}
      onClose={close}
      onDeleted={() => { close(); setStatus('Location deleted.') }}
    /> : dialog && <AddressLocationDialog
      entry={dialog.kind === 'edit' ? dialog.address : undefined}
      onClose={close}
      onSaved={() => { close(); setStatus(dialog.kind === 'edit' ? 'Location updated.' : 'Location saved.') }}
    />}
  </>
}

const locationKinds = [
  { type: 1, label: 'Home', icon: Home },
  { type: 2, label: 'Work', icon: Building2 },
  { type: 3, label: 'Other', icon: MapPin },
] as const

function addressType(entry: LiveAddress): 1 | 2 | 3 {
  const value = Number(entry.raw.address_type)
  if (value === 1 || value === 2 || value === 3) return value
  if (/^home$/i.test(entry.title)) return 1
  return /^(work|office)$/i.test(entry.title) ? 2 : 3
}

function displayAddressTitle(entry: LiveAddress, locale: CustomerLanguage, t: ReturnType<typeof useAccountText>['t']) {
  if (locale === 'en') return entry.title || t('Saved location')
  const label = localizedAccountField(entry.raw, locale, 'address_type_text')
  if (/\p{Script=Arabic}/u.test(label)) return label
  const type = addressType(entry)
  return t(type === 1 ? 'Home address' : type === 2 ? 'Work' : 'Other')
}

function displayAddressText(entry: LiveAddress, locale: CustomerLanguage) {
  return localizedAccountField(entry.raw, locale, 'full_address') || entry.address
}

function addressIsDefault(entry: LiveAddress) {
  return Number(entry.raw.is_default) === 1
}

function AddressDeleteDialog({ entry, onClose, onDeleted }: { entry: LiveAddress; onClose: () => void; onDeleted: () => void }) {
  const { t, locale, error: deletionError } = useAccountText()
  const data = useHelpyData()
  const dialog = useRef<HTMLDialogElement>(null)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const panel = dialog.current
    panel?.showModal()
    return () => panel?.close()
  }, [])

  const remove = async () => {
    setRemoving(true)
    setError('')
    try {
      await helpyApi.deleteAddress(entry.id)
      await data.refreshAccount()
      onDeleted()
    } catch (cause) {
      setError(deletionError(cause, 'Unable to delete this location. Try again.'))
      setRemoving(false)
    }
  }

  return <dialog ref={dialog} aria-labelledby="delete-location-title" aria-describedby="delete-location-address"
    onCancel={event => { event.preventDefault(); if (!removing) onClose() }}
    className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[26px] p-6 text-[#0b1637] shadow-2xl backdrop:bg-[#07152f]/55 backdrop:backdrop-blur-sm">
    <span className="grid h-11 w-11 place-items-center rounded-xl bg-rose-50 text-rose-700"><Trash2 size={21}/></span>
    <h2 id="delete-location-title" className="mt-4 text-xl font-extrabold">{t("Delete this location?")}</h2>
    <p id="delete-location-address" className="mt-2 text-sm leading-6 text-slate-600"><bdi>{displayAddressTitle(entry, locale, t)}</bdi>{entry.address && <> · <bdi>{displayAddressText(entry, locale)}</bdi></>}</p>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div className="mt-6 flex justify-end gap-3">
      <button autoFocus onClick={onClose} disabled={removing} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold">{t("Cancel")}</button>
      <button onClick={() => void remove()} disabled={removing} className="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{removing ? t('Deleting…') : t('Delete location')}</button>
    </div>
  </dialog>
}

type LocationForm = {
  type: 1 | 2 | 3
  isDefault: boolean
  countryId?: number
  baseAddress: string
  buildingNumber: string
  zone: string
  street: string
  stateId: string
  cityId: string
  landmark: string
  latitude?: number
  longitude?: number
}

function locationForm(entry?: LiveAddress, existing: LiveAddress[] = []): LocationForm {
  if (!entry) return {
    type: existing.some(address => addressType(address) === 1) ? 3 : 1,
    isDefault: existing.length === 0, buildingNumber: '', zone: '', street: '', stateId: '', cityId: '', baseAddress: '', landmark: '',
  }
  const raw = entry.raw
  const latitude = Number(valueOf(raw, 'latitute', 'latitude'))
  const longitude = Number(valueOf(raw, 'longitude'))
  const hasPin = Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
  return {
    type: addressType(entry),
    isDefault: addressIsDefault(entry),
    countryId: Number(raw.country_id) || undefined,
    baseAddress: textOf(raw, 'address_english', 'address'),
    buildingNumber: textOf(raw, 'flat_or_building_english', 'flat_or_building', 'building_number', 'building_no', 'building'),
    street: textOf(raw, 'locality_or_street_english', 'locality_or_street', 'street_number', 'street_name', 'street'),
    zone: textOf(raw, 'postal_code', 'zone_number', 'zone'),
    stateId: entry.stateId ? String(entry.stateId) : '',
    cityId: entry.cityId ? String(entry.cityId) : '',
    landmark: textOf(raw, 'landmark_english', 'landmark'),
    ...(hasPin ? { latitude, longitude } : {}),
  }
}

type AddressSaveInput = Parameters<typeof helpyApi.storeAddress>[0]

export function AddressLocationDialog({ entry, onClose, onSaved }: {
  entry?: LiveAddress
  onClose: () => void
  onSaved: (input: AddressSaveInput) => void
}) {
  const { t, locale, error: locationError } = useAccountText()
  const data = useHelpyData()
  const [step, setStep] = useState<'map' | 'details'>(entry ? 'details' : 'map')
  const [form, setForm] = useState(() => locationForm(entry, data.addresses))
  const [states, setStates] = useState<Array<{ id: number; name: string; nameAr?: string }>>([])
  const [cities, setCities] = useState<Array<{ id: number; name: string; nameAr?: string; latitude?: number; longitude?: number }>>([])
  const [loadingRegions, setLoadingRegions] = useState(true)
  const [loadingCities, setLoadingCities] = useState(false)
  const [locating, setLocating] = useState(false)
  const [resolving, setResolving] = useState(false)
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [mapQuery, setMapQuery] = useState('')
  const [detectedAddress, setDetectedAddress] = useState('')
  const [searchResults, setSearchResults] = useState<Array<{ id: string; label: string; latitude: number; longitude: number }>>([])
  const [error, setError] = useState('')
  const searchSequence = useRef(0)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const panel = dialog.current
    panel?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      panel?.close()
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    let active = true
    helpyApi.getStates()
      .then(rows => { if (active) setStates(rows.map(row => ({ id: row.id, name: row.name, nameAr: row.name_ar }))) })
      .catch(cause => { if (active) setError(locationError(cause, 'Unable to load municipalities.')) })
      .finally(() => { if (active) setLoadingRegions(false) })
    return () => { active = false }
  }, [locationError])

  useEffect(() => {
    const stateId = Number(form.stateId)
    setCities([])
    if (!stateId) { setLoadingCities(false); return }
    let active = true
    setLoadingCities(true)
    helpyApi.getCities(stateId)
      .then(rows => { if (active) setCities(rows.map(row => ({ id: row.id, name: row.name, nameAr: row.name_ar, latitude: row.latitude ? Number(row.latitude) : undefined, longitude: row.longitude ? Number(row.longitude) : undefined }))) })
      .catch(cause => { if (active) setError(locationError(cause, 'Unable to load areas.')) })
      .finally(() => { if (active) setLoadingCities(false) })
    return () => { active = false }
  }, [form.stateId, locationError])

  const update = <K extends keyof LocationForm,>(key: K, value: LocationForm[K]) => setForm(current => ({ ...current, [key]: value }))
  const useCurrentLocation = () => {
    if (resolving || locating) return
    if (!navigator.geolocation) { setError(t("Location services are not supported by this browser.")); return }
    setLocating(true); setError('')
    navigator.geolocation.getCurrentPosition(
      position => { selectPin(position.coords.latitude, position.coords.longitude); setLocating(false) },
      reason => { setError(reason.code === reason.PERMISSION_DENIED ? t('Allow location access in your browser to use your current position.') : t('We could not detect your current position. You can still enter the address manually.')); setLocating(false) },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  }
  const searchMap = async () => {
    if (resolving || searching) return
    const query = mapQuery.trim()
    if (query.length < 3) { setError(t("Enter at least three characters to search for a location.")); return }
    const sequence = ++searchSequence.current
    setSearching(true); setError('')
    try {
      const params = new URLSearchParams({ q: query, format: 'jsonv2', addressdetails: '1', countrycodes: 'qa', limit: '5', 'accept-language': 'en' })
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`)
      if (!response.ok) throw new Error(t("Location search is temporarily unavailable."))
      const rows = await response.json() as Array<Record<string, unknown>>
      if (sequence !== searchSequence.current) return
      setSearchResults(rows.map(row => ({ id: String(row.place_id), label: String(row.display_name || query), latitude: Number(row.lat), longitude: Number(row.lon) })).filter(row => Number.isFinite(row.latitude) && Number.isFinite(row.longitude)))
      if (!rows.length) setError(t("No matching Qatar locations were found. Try a nearby landmark or area."))
    } catch (cause) { if (sequence === searchSequence.current) setError(locationError(cause, 'Unable to search locations.')) }
    finally { if (sequence === searchSequence.current) setSearching(false) }
  }

  const resolvePin = async () => {
    if (locating || resolving) return
    if (form.latitude === undefined || form.longitude === undefined) { setError(t("Select a point on the map before continuing.")); return }
    setResolving(true); setError('')
    try {
      const params = new URLSearchParams({ lat: String(form.latitude), lon: String(form.longitude), format: 'jsonv2', addressdetails: '1', zoom: '18', 'accept-language': 'en' })
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`)
      if (!response.ok) throw new Error(t("We could not look up this pin automatically."))
      const result = await response.json() as Record<string, unknown>
      const address = result.address && typeof result.address === 'object' ? result.address as Record<string, unknown> : {}
      const value = (...keys: string[]) => String(keys.map(key => address[key]).find(item => item !== null && item !== undefined && item !== '') || '')
      const streetNumberFromMap = (() => {
        const rawStreet = value('street_number', 'road_reference', 'road', 'pedestrian', 'residential')
        if (/^\d{1,4}$/.test(rawStreet.trim())) return rawStreet.trim()
        return rawStreet.match(/(?:street|st|road)\s*[-#:]?\s*(\d{1,4})/i)?.[1]
          || rawStreet.match(/^(\d{1,4})(?:st|nd|rd|th)?\s+(?:street|road)\b/i)?.[1]
          || ''
      })()
      const normalized = (input: string) => input.toLowerCase().replace(/municipality/g, '').replace(/[^a-z0-9]+/g, '').trim()
      const distance = (left: string, right: string) => {
        const values = Array.from({ length: right.length + 1 }, (_, index) => index)
        for (let i = 1; i <= left.length; i += 1) { let previous = values[0]; values[0] = i; for (let j = 1; j <= right.length; j += 1) { const saved = values[j]; values[j] = Math.min(values[j] + 1, values[j - 1] + 1, previous + (left[i - 1] === right[j - 1] ? 0 : 1)); previous = saved } }
        return values[right.length]
      }
      const closest = <T extends { name: string }>(items: T[], target: string) => {
        const key = normalized(target)
        if (!key) return undefined
        const exact = items.find(item => normalized(item.name).includes(key) || key.includes(normalized(item.name)))
        if (exact) return exact
        const nearest = items.map(item => ({ item, score: distance(normalized(item.name), key) })).sort((a, b) => a.score - b.score)[0]
        return nearest?.score <= 3 ? nearest.item : undefined
      }
      const municipalityName = value('municipality', 'state_district', 'state', 'city')
      const areaName = value('suburb', 'city_district', 'neighbourhood', 'town', 'village', 'city')
      const stateMatch = closest(states, municipalityName)
      let availableCities = cities
      const stateId = Number(form.stateId) || stateMatch?.id
      if (stateId && !availableCities.length) {
        const rows = await helpyApi.getCities(stateId)
        availableCities = rows.map(row => ({ id: row.id, name: row.name, nameAr: row.name_ar, latitude: row.latitude ? Number(row.latitude) : undefined, longitude: row.longitude ? Number(row.longitude) : undefined }))
      }
      const namedCity = closest(availableCities, areaName)
      const cityMatch = namedCity || availableCities.filter(item => Number.isFinite(item.latitude) && Number.isFinite(item.longitude)).map(item => ({ item, distance: Math.hypot((item.latitude as number) - (form.latitude as number), ((item.longitude as number) - (form.longitude as number)) * .9) })).sort((a, b) => a.distance - b.distance)[0]?.item
      setDetectedAddress(String(result.display_name || t("Selected map location")))
      setForm(current => ({
        ...current,
        baseAddress: current.baseAddress || String(result.display_name ?? '').split(',')[0].trim().slice(0, 255),
        buildingNumber: current.buildingNumber || value('house_number', 'building'),
        street: current.street || streetNumberFromMap,
        stateId: stateId ? String(stateId) : '',
        cityId: current.cityId || (cityMatch ? String(cityMatch.id) : ''),
        landmark: current.landmark || value('amenity', 'shop', 'tourism'),
      }))
    } catch (cause) {
      setError(`${locationError(cause, 'Address lookup was unavailable.')} ${t('You can complete the details manually.')}`)
    } finally { setResolving(false); setStep('details') }
  }
  const save = async () => {
    if (saving) return
    const buildingNumber = form.buildingNumber.trim()
    const street = form.street.trim()
    const zone = form.zone.trim()
    if (!buildingNumber && !entry) { setError(t("Enter a building number or name.")); return }
    if (!street || !zone || !form.stateId || !form.cityId) { setError(t("Complete the street, zone, municipality and area fields.")); return }
    const title = locationKinds.find(kind => kind.type === form.type)?.label ?? 'Other'
    const address = form.baseAddress.trim() || cities.find(item => item.id === Number(form.cityId))?.name || street
    setSaving(true); setError('')
    try {
      const raw = entry?.raw
      const input: AddressSaveInput = {
        id: entry?.id, title, address, addressType: form.type, isDefault: form.isDefault,
        countryId: form.countryId, stateId: Number(form.stateId), cityId: Number(form.cityId),
        buildingNumber, zone, street, landmark: form.landmark.trim(), latitude: form.latitude, longitude: form.longitude,
        arabic: raw && {
          address: textOf(raw, 'address_ar'), building: textOf(raw, 'flat_or_building_ar'),
          street: textOf(raw, 'locality_or_street_ar'), landmark: textOf(raw, 'landmark_ar'),
        },
      }
      await data.addAddress(input)
      onSaved(input)
    } catch (cause) { setError(locationError(cause, 'Unable to save this location.')) }
    finally { setSaving(false) }
  }

  const pinSelected = form.latitude !== undefined && form.longitude !== undefined
  const selectPin = (latitude: number, longitude: number) => {
    if (resolving) return false
    // The customer app and the backend's municipality list are scoped to Qatar.
    if (latitude < 24.4 || latitude > 26.3 || longitude < 50.6 || longitude > 51.7) {
      setError(t("Choose a location in Qatar."))
      return false
    }
    setForm(current => ({ ...current, latitude, longitude }))
    setDetectedAddress('')
    setError('')
    return true
  }
  const enterDetails = () => {
    searchSequence.current += 1
    setSearching(false)
    setSearchResults([])
    setError('')
    setStep('details')
  }
  const updateQuery = (query: string) => {
    searchSequence.current += 1
    setMapQuery(query)
    setSearching(false)
    setSearchResults([])
    setError('')
  }
  const selectClass = 'h-12 w-full rounded-xl border border-slate-100 bg-slate-50 px-4 text-sm font-bold text-slate-700 outline-none focus:border-[#0967ff] focus:ring-2 focus:ring-blue-100'

  return <dialog ref={dialog} aria-labelledby="location-title"
    onCancel={event => { event.preventDefault(); if (!saving) onClose() }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-[28px] bg-white text-[#0b1637] shadow-2xl backdrop:bg-[#07152f]/55 backdrop:backdrop-blur-sm">
    <header className="sticky top-0 z-[500] flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-6 py-5">
      <div>
        <h2 id="location-title" className="text-2xl font-black tracking-tight">{step === 'map' ? t("Choose a location") : entry ? t("Edit location") : t("Address details")}</h2>
        {step === 'map' && <p className="mt-1 text-sm text-slate-600">{t("Select a point on the map or use your current location.")}</p>}
      </div>
      <button onClick={onClose} disabled={saving} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500" aria-label={t("Close")}><X size={18}/></button>
    </header>
    {step === 'map' ? <div className="p-4 sm:p-6">
      <div className="relative h-[min(48vh,440px)] min-h-[300px] overflow-hidden rounded-[24px] border border-blue-100 bg-[#e8f1fb]">
        <LocationMap latitude={form.latitude} longitude={form.longitude} onSelect={selectPin}/>
        <div className="absolute start-4 end-14 top-4 z-[450] sm:end-auto sm:w-[380px] rtl:start-14 rtl:end-4 sm:rtl:start-auto">
          <form onSubmit={event => { event.preventDefault(); void searchMap() }} className="flex items-center gap-2 rounded-2xl bg-white p-2 shadow-xl">
            <Search size={18} className="ms-2 shrink-0 text-slate-400"/>
            <input value={mapQuery} onChange={event => updateQuery(event.target.value)} aria-label={t("Search Qatar locations")} disabled={resolving}
              placeholder={t("Search street or landmark")} className="h-10 min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:text-slate-400"/>
            <button type="submit" aria-label={t("Search")} disabled={resolving || searching} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0967ff] text-white disabled:opacity-60">
              {searching ? <LoaderCircle className="animate-spin" size={17}/> : <ArrowRight size={17} className="rtl:rotate-180"/>}
            </button>
          </form>
          {searchResults.length > 0 && <div className="mt-2 max-h-44 overflow-y-auto rounded-2xl bg-white p-2 shadow-xl">
            {searchResults.map(result => {
              const [primary, ...rest] = result.label.split(',')
              return <button key={result.id} onClick={() => {
                if (!selectPin(result.latitude, result.longitude)) return
                updateQuery(primary)
                setDetectedAddress(result.label)
              }} className="flex w-full items-start gap-3 rounded-xl p-3 text-start transition hover:bg-blue-50">
                <MapPin size={16} className="mt-0.5 shrink-0 text-[#0967ff]"/>
                <span className="min-w-0"><span className="block truncate text-sm font-black">{primary}</span><span className="mt-0.5 line-clamp-1 text-xs text-slate-500">{rest.join(',').trim() || t("Qatar")}</span></span>
              </button>
            })}
          </div>}
        </div>
        <button onClick={useCurrentLocation} disabled={locating || resolving} className="absolute bottom-7 end-4 z-[450] flex h-10 items-center gap-2 rounded-xl bg-white px-3 text-sm font-bold text-[#0967ff] shadow-xl transition hover:bg-blue-50 disabled:opacity-60">
          {locating ? <LoaderCircle className="animate-spin" size={18}/> : <LocateFixed size={18}/>} {t("Current location")}
        </button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
        <button onClick={enterDetails} disabled={resolving} className="rounded-xl px-4 py-3 text-sm font-bold text-slate-600">
          {entry ? t("Back to details") : t("Enter address manually")}
        </button>
        <button onClick={() => void resolvePin()} disabled={!pinSelected || resolving || locating || loadingRegions}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0967ff] px-5 py-3 text-sm font-black text-white disabled:opacity-60">
          {resolving ? <><LoaderCircle className="animate-spin" size={17}/>{t("Finding address…")}</> : <><Check size={17}/>{t("Confirm this pin")}</>}
        </button>
      </div>
    </div> : <form onSubmit={event => { event.preventDefault(); void save() }}>
      <div className="grid lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="flex flex-col items-start border-b border-blue-100 bg-[#f4f8ff] p-5 lg:border-b-0 lg:border-e">
          {pinSelected
            ? <div className="h-48 w-full overflow-hidden rounded-2xl border border-blue-100 bg-blue-100 lg:h-64"><LocationMap latitude={form.latitude} longitude={form.longitude}/></div>
            : <div className="grid min-h-24 w-full place-items-center rounded-2xl border border-dashed border-blue-200 text-[#0967ff]"><MapPin size={25}/></div>}
          {detectedAddress && <p className="mt-3 text-sm leading-5 text-slate-600"><bdi>{detectedAddress}</bdi></p>}
          <button type="button" disabled={saving} onClick={() => { setError(''); setStep('map') }} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white py-2.5 text-sm font-bold text-[#0967ff]">
            <MapPin size={16}/>{pinSelected ? t("Adjust map pin") : t("Choose map pin")}
          </button>
        </aside>
        <div className="p-5 sm:p-6">
          <fieldset disabled={saving} className="space-y-5">
            <div>
              <p className="mb-2 text-sm font-bold">{t("Location type")}</p>
              <div role="group" aria-label={t("Location type")} className="grid grid-cols-3 gap-2">
                {locationKinds.map(({ type, label, icon: Icon }) => <button type="button" key={type} aria-pressed={form.type === type}
                  onClick={() => update('type', type)}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-sm font-bold ${form.type === type ? 'border-[#0967ff] bg-blue-50 text-[#0967ff]' : 'border-slate-200 text-slate-600 hover:border-blue-300'}`}>
                  <Icon size={17}/>{t(locale === 'ar' && type === 1 ? 'Home address' : label)}
                </button>)}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <LocationInput label={t("Building")} value={form.buildingNumber} onChange={value => update('buildingNumber', value)} placeholder="24" maxLength={255}/>
              <LocationInput label={t("Street")} value={form.street} onChange={value => update('street', value)} placeholder="950" maxLength={255}/>
              <LocationInput label={t("Zone")} value={form.zone} onChange={value => update('zone', value)} placeholder="66" inputMode="numeric" maxLength={10}/>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label><span className="mb-2 block text-xs font-black text-slate-600">{t("Municipality")}</span>
                <select value={form.stateId} onChange={event => setForm(current => ({ ...current, stateId: event.target.value, cityId: '' }))} disabled={loadingRegions} className={selectClass}>
                  <option value="">{loadingRegions ? t("Loading municipalities…") : t("Select municipality")}</option>
                  {states.map(item => <option key={item.id} value={item.id}>{locale === 'ar' && item.nameAr ? item.nameAr : item.name}</option>)}
                </select>
              </label>
              <label><span className="mb-2 block text-xs font-black text-slate-600">{t("Area")}</span>
                <select value={form.cityId} onChange={event => update('cityId', event.target.value)} disabled={!form.stateId || loadingCities} className={selectClass}>
                  <option value="">{loadingCities ? t("Loading areas…") : t("Select area")}</option>
                  {cities.map(item => <option key={item.id} value={item.id}>{locale === 'ar' && item.nameAr ? item.nameAr : item.name}</option>)}
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <LocationInput label={t("Place or address line (optional)")} value={form.baseAddress} onChange={value => update('baseAddress', value)} placeholder={t("Building or complex name")} maxLength={255}/>
              <LocationInput label={t("Nearby landmark (optional)")} value={form.landmark} onChange={value => update('landmark', value)} placeholder={t("Opposite the metro station")} maxLength={255}/>
            </div>
            <label className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/40 p-3 text-sm font-bold">
              <input type="checkbox" checked={form.isDefault} onChange={event => update('isDefault', event.target.checked)} className="h-4 w-4 accent-[#0967ff]"/>
              {t("Set as default booking location")}
            </label>
          </fieldset>
          {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}
        </div>
      </div>
      <div className="sticky bottom-0 z-[500] flex justify-end gap-3 border-t border-slate-100 bg-white/95 px-5 py-4 backdrop-blur">
        <button type="button" onClick={onClose} disabled={saving} className="rounded-xl px-5 py-3 text-sm font-bold text-slate-600">{t("Cancel")}</button>
        <button type="submit" disabled={saving || loadingRegions || loadingCities} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0967ff] px-5 py-3 text-sm font-black text-white disabled:opacity-60">
          {saving ? <><LoaderCircle className="animate-spin" size={17}/>{t("Saving…")}</> : entry ? t("Save changes") : t("Save location")}
        </button>
      </div>
    </form>}
  </dialog>
}

function LocationMap({ latitude, longitude, onSelect }: { latitude?: number; longitude?: number; onSelect?: (latitude: number, longitude: number) => void }) {
  const { t } = useAccountText()
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const select = useRef(onSelect)
  select.current = onSelect

  useEffect(() => {
    if (!container.current || map.current) return
    const interactive = Boolean(select.current)
    const instance = L.map(container.current, {
      zoomControl: false, dragging: interactive, keyboard: interactive, doubleClickZoom: interactive, scrollWheelZoom: false,
      touchZoom: interactive, boxZoom: interactive,
    }).setView([latitude ?? 25.2854, longitude ?? 51.5310], latitude === undefined ? 12 : 16)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' }).addTo(instance)
    if (interactive) {
      L.control.zoom({ position: 'topright' }).addTo(instance)
      instance.on('click', event => select.current?.(event.latlng.lat, event.latlng.lng))
    }
    map.current = instance
    const timer = window.setTimeout(() => instance.invalidateSize(), 0)
    return () => { window.clearTimeout(timer); instance.remove(); map.current = null; marker.current = null }
  }, [])

  useEffect(() => {
    const instance = map.current
    if (!instance || latitude === undefined || longitude === undefined) return
    if (!marker.current) marker.current = L.marker([latitude, longitude], { keyboard: false }).addTo(instance)
    else marker.current.setLatLng([latitude, longitude])
    instance.setView([latitude, longitude], Math.max(instance.getZoom(), 16), { animate: false })
  }, [latitude, longitude])

  return <>
    <div dir="ltr" ref={container} className="h-full w-full" aria-label={t(onSelect ? 'Interactive location map' : 'Map pin preview')}/>
    {onSelect && <button type="button" onClick={() => {
      const center = map.current?.getCenter()
      if (center) onSelect(center.lat, center.lng)
    }} className="absolute bottom-7 start-4 z-[450] flex h-10 items-center gap-2 rounded-xl bg-white px-3 text-sm font-bold text-[#0967ff] shadow-xl hover:bg-blue-50">
      <MapPin size={17}/>{t("Use map center")}
    </button>}
  </>
}

function LocationInput({ label, value, onChange, placeholder, maxLength, inputMode = 'text' }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; maxLength: number; inputMode?: 'text' | 'numeric' }) {
  return <label><span className="mb-2 block text-xs font-black text-slate-600">{label}</span><input value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} inputMode={inputMode} dir={inputMode === 'numeric' ? 'ltr' : 'auto'} maxLength={maxLength} className="h-12 w-full rounded-xl border border-slate-100 bg-slate-50 px-4 text-sm font-bold text-slate-700 outline-none placeholder:font-medium placeholder:text-slate-400 focus:border-[#0967ff] focus:ring-2 focus:ring-blue-100"/></label>
}

function NotificationsView({ navigate }: { navigate: Navigate }) {
  const { t, locale, number } = useAccountText()
  const { notifications: rows, notificationsLoading, notificationsError, refreshNotifications, markNotificationsRead } = useHelpyData()
  const [markingAll, setMarkingAll] = useState(false)
  const [hasReadError, setReadError] = useState(false)
  useEffect(() => { void refreshNotifications() }, [refreshNotifications])
  type NotificationRow = { id: string; icon: ElementType; iconClass: string; title: string; description: string; time: string; unread: boolean; screen: Screen; params?: any }
  const mapNotification = (row: HelpyNotification): NotificationRow => {
    const text = (...keys: string[]) => String(keys.map(key => row[key]).find(item => item !== null && item !== undefined && item !== '') || '')
    const type = text('notification_type', 'type', 'event_type').toLowerCase()
    const bookingValue = text('booking_id', 'order_id')
    const bookingId = /^[1-9]\d*$/.test(bookingValue) ? bookingValue : ''
    const peerId = text('sender_id', 'vendor_id', 'from_id')
    const isMessage = type.includes('message') || type.includes('chat')
    const isWallet = type.includes('wallet') || type.includes('payment') || type.includes('refund')
    const isReview = type.includes('review') || type.includes('rating')
    const isOffer = type.includes('offer') || type.includes('promo')
    const isBookingChat = type === 'booking_chat_message' && Boolean(bookingId)
    const target: Screen = isBookingChat ? 'chat-thread' : bookingId ? 'order-detail' : isMessage ? 'chat' : isWallet ? 'wallet' : isReview ? 'reviews' : isOffer ? 'deals' : 'notifications'
    const Icon = isMessage ? MessageCircle : bookingId ? CalendarDays : isWallet ? Wallet : isReview ? Star : isOffer ? Gift : Bell
    const iconClass = isMessage ? 'bg-violet-50 text-violet-600' : bookingId ? 'bg-blue-50 text-[#0967ff]' : isWallet ? 'bg-emerald-50 text-emerald-600' : isReview ? 'bg-amber-50 text-amber-600' : isOffer ? 'bg-rose-50 text-rose-500' : 'bg-blue-50 text-[#0967ff]'
    return { id: helpyNotificationId(row), icon: Icon, iconClass, title: localizedAccountField(row, locale, 'title', 'notification_title', 'subject') || t('Helpy update'), description: localizedAccountField(row, locale, 'message', 'body', 'description', 'notification_message'), time: text('created_at_formatted', 'time_ago', 'created_at', 'date'), unread: isUnreadHelpyNotification(row), screen: target, params: bookingId ? { id: bookingId } : peerId ? { peerId } : undefined }
  }
  const notifications = rows.map(mapNotification)
  const unreadCount = notifications.filter(notification => notification.unread).length
  const markAllRead = async () => {
    setMarkingAll(true)
    setReadError(false)
    try {
      await markNotificationsRead()
    } catch {
      setReadError(true)
    } finally {
      setMarkingAll(false)
    }
  }
  const open = ({ id, unread, screen, params }: NotificationRow) => {
    if (id && unread) {
      setReadError(false)
      void markNotificationsRead(id).catch(() => setReadError(true))
    }
    if (screen !== 'notifications') navigate(screen, params)
  }
  const refresh = () => {
    setReadError(false)
    void refreshNotifications()
  }
  return <>
    <PageHeading title={t('Notifications')} action={<div className="flex flex-wrap items-center gap-2">
      <button onClick={refresh} disabled={notificationsLoading} className="inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-white px-4 py-3 text-sm font-black text-[#0967ff] transition hover:bg-blue-50 disabled:opacity-50">
        <RefreshCw size={16} aria-hidden="true" className={notificationsLoading ? 'motion-safe:animate-spin' : ''} />
        {t('Refresh notifications')}
      </button>
      <button onClick={() => void markAllRead()} disabled={!unreadCount || markingAll} className="rounded-xl border border-blue-100 bg-white px-4 py-3 text-sm font-black text-[#0967ff] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50">{t('Mark all as read')}</button>
    </div>} />
    {hasReadError && <div role="alert" className="mb-5 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600">{t('Unable to mark notifications as read.')}</div>}
    {notificationsError && <p role="alert" className="mb-5 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
      {t('Couldn’t load notifications')} <button className="underline" onClick={refresh}>{t('Try again')}</button>
    </p>}
    {notificationsLoading && !notifications.length && <p role="status" className="rounded-[28px] border border-blue-100 bg-white px-6 py-16 text-center text-sm font-bold text-slate-500">{t('Loading notifications from Helpy…')}</p>}
    {!notificationsLoading && !notificationsError && !notifications.length && <div className="rounded-[28px] border border-dashed border-blue-200 bg-white px-6 py-20 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-blue-50 text-[#0967ff]"><Bell size={28} /></span>
      <h2 className="mt-5 text-xl font-black text-[#0b1637]">{t('You are all caught up')}</h2>
      <p className="mt-2 text-sm font-medium text-slate-500">{t('New booking and account notifications will appear here.')}</p>
    </div>}
    {!!notifications.length && <section className="overflow-hidden rounded-[28px] border border-blue-100 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <span className="text-xs font-black uppercase tracking-[.15em] text-slate-400">{t('Recent')}</span>
        {unreadCount > 0 && <span className="rounded-full bg-[#0967ff] px-2.5 py-1 text-[10px] font-black text-white">{t('{count} new', { count: number(unreadCount) })}</span>}
      </div>
      <div className="divide-y divide-slate-100">
        {notifications.map((notification, index) => {
          const { id, icon: Icon, iconClass, title, description, time, unread } = notification
          return <button key={id || 'unknown:' + index} onClick={() => open(notification)} className={`flex w-full items-start gap-4 px-6 py-5 text-start transition hover:bg-slate-50 ${unread ? 'bg-blue-50/40' : ''}`}>
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${iconClass}`}><Icon size={19} /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-black text-[#0b1637]"><bdi>{title}</bdi></span>
                <span className="text-xs font-bold text-slate-400"><bdi>{time}</bdi></span>
              </span>
              <span className="mt-1 block max-w-2xl text-sm leading-6 font-medium text-slate-500"><bdi>{description}</bdi></span>
            </span>
            {unread && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#0967ff]" />}
          </button>
        })}
      </div>
    </section>}
  </>
}

function Field({ label, value, editing, onChange, type = 'text' }: { label: string; value: string; editing: boolean; onChange: (value: string) => void; type?: string }) {
  const { t } = useAccountText()
  const direction = type === 'email' || type === 'tel' ? 'ltr' : 'auto'
  return <label className="block min-w-0"><span className="mb-2 block text-xs font-bold text-slate-500">{label}</span>{editing ? <input value={value} type={type} dir={direction} onChange={event => onChange(event.target.value)} className="h-12 min-w-0 w-full rounded-xl border border-blue-100 bg-blue-50/50 px-4 text-sm font-semibold text-[#0b1637] outline-none focus:border-[#0967ff] focus:ring-2 focus:ring-blue-100" /> : <div className="min-h-12 min-w-0 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm font-semibold leading-6 text-slate-700 [overflow-wrap:anywhere]">{value ? <bdi dir={direction}>{value}</bdi> : t('Not provided')}</div>}</label>
}
