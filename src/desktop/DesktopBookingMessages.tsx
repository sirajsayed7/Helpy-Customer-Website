import { ArrowLeft, ArrowRight, CheckCheck, ImagePlus, MessageCircle, Send, X } from 'lucide-react'
import { Fragment, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { bookingChat, canOpenBookingChat, validChatBooking, validChatPhoto, type BookingChatMessage } from '../api/bookingChat'
import { useHelpyData } from '../context/HelpyDataContext'
import { useNav } from '../context/NavContext'
import { customerDirection, type CustomerLanguage } from '../lib/customerLanguage'
import { useDesktopHelpText } from '../lib/desktopHelpText'
import { useDesktopUnreadMessages, type UnreadMessagesPage } from './DesktopUnreadMessages'

const panel = 'rounded-3xl border border-[#dce8f7] bg-white shadow-sm'
const action = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#0967ff] px-4 py-2 text-sm font-bold text-white hover:bg-[#0755d4] disabled:opacity-55'
const link = 'inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-[#0967ff] hover:bg-[#edf5ff] disabled:opacity-55'
const clockOptions = { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', calendar: 'gregory', timeZone: 'Asia/Qatar' } as const
const chatClocks = {
  en: new Intl.DateTimeFormat('en-GB', clockOptions),
  ar: new Intl.DateTimeFormat('ar-QA', clockOptions),
}

function formatTime(language: CustomerLanguage, value?: number | null) {
  return value && Number.isFinite(new Date(value).getTime()) ? chatClocks[language].format(value) : ''
}

function messageKey(message: BookingChatMessage) {
  return message.senderId + '/' + (message.clientId || message.id)
}

function mergeMessages(base: BookingChatMessage[], next: BookingChatMessage[]) {
  return [...new Map([...base, ...next].map(message => [messageKey(message), message])).values()]
    .sort((left, right) => left.sent - right.sent)
}

type Thread = Awaited<ReturnType<typeof bookingChat.thread>>
type History = Awaited<ReturnType<typeof bookingChat.history>>

export function DesktopBookingMessages({ bookingId }: { bookingId?: string }) {
  const { isLoggedIn, navigate } = useNav()
  const { t } = useDesktopHelpText()
  const id = bookingId && validChatBooking(bookingId) ? bookingId : undefined

  if (!isLoggedIn) return <section className={panel + ' max-w-2xl p-7'}>
    <MessageCircle size={28} className="mb-4 text-[#0967ff]" />
    <h1 className="text-2xl font-extrabold">{t('Sign in to view your messages')}</h1>
    <p className="mt-2 text-sm text-[#526482]">{t('Open your booking conversations with service providers.')}</p>
    <button className={action + ' mt-5'} onClick={() => navigate('login', {
      returnTo: id ? { screen: 'chat-thread', params: { id } } : { screen: 'chat' },
    })}>{t('Sign in')} <ArrowRight size={16} className="rtl:rotate-180" /></button>
  </section>

  return id ? <Conversation key={id} bookingId={id} /> : <MessagesInbox />
}

function MessagesInbox() {
  const { bookings, accountLoading, bookingError } = useHelpyData()
  const { navigate } = useNav()
  const { t, errorText } = useDesktopHelpText()
  const { page: firstPage, loading, failed, refresh } = useDesktopUnreadMessages()
  const [more, setMore] = useState<{ key: string; page?: UnreadMessagesPage; loading?: boolean; failed?: boolean }>()
  const loadRequest = useRef<AbortController>()
  const firstPageKey = JSON.stringify(firstPage?.items.map(item => [item.id, item.lastMessage.id]) ?? []) + '/' + firstPage?.nextPage
  const pages = more?.key === firstPageKey ? more : undefined
  const nextPage = pages?.page ? pages.page.nextPage : firstPage?.nextPage
  const firstItems = firstPage?.items ?? []
  const firstIds = new Set(firstItems.map(item => item.id))
  const updates = [...firstItems, ...(pages?.page?.items ?? []).filter(item => !firstIds.has(item.id))]

  useEffect(() => () => {
    loadRequest.current?.abort()
    loadRequest.current = undefined
  }, [firstPageKey])

  async function loadMore() {
    if (!nextPage || loadRequest.current) return
    const controller = new AbortController()
    loadRequest.current = controller
    setMore({ ...pages, key: firstPageKey, loading: true, failed: false })
    try {
      const result = await bookingChat.unread(nextPage, controller.signal)
      if (controller.signal.aborted) return
      setMore({ key: firstPageKey, page: {
        nextPage: result.nextPage && result.nextPage > nextPage ? result.nextPage : null,
        items: [...new Map([...(pages?.page?.items ?? []), ...result.items].map(item => [item.id, item])).values()],
      } })
    } catch {
      if (!controller.signal.aborted) setMore({ ...pages, key: firstPageKey, loading: false, failed: true })
    } finally {
      if (loadRequest.current === controller) loadRequest.current = undefined
    }
  }

  const unreadIds = new Set(updates.map(item => item.id))
  const otherBookings = bookings.filter(booking => canOpenBookingChat(booking) && !unreadIds.has(booking.id))
  const openThread = (id: string) => navigate('chat-thread', { id })
  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-4xl font-extrabold tracking-tight">{t('Messages')}</h1>
      <button className={link} onClick={() => navigate('contact-us')}>{t('Helpy support')} <ArrowRight size={16} className="rtl:rotate-180" /></button>
    </header>
    <section className={panel + ' p-5 sm:p-7'} aria-labelledby="booking-conversations">
      <h2 id="booking-conversations" className="text-lg font-extrabold">{t('Booking conversations')}</h2>
      {loading && <p className="mt-3 text-sm text-[#526482]" role="status">{t('Checking for new messages…')}</p>}
      {(failed || pages?.failed) && <p className="mt-3 text-sm text-[#526482]" role="status">{t('Unread messages couldn’t load.')} <button className="font-bold text-[#0967ff] underline" onClick={failed ? refresh : loadMore}>{t('Try again')}</button></p>}
      <ul className="mt-3 divide-y divide-[#e3edf8]">
        {updates.map(item => <li key={item.id}><button onClick={() => openThread(item.id)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-4 text-start hover:bg-[#f3f7fd]">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0967ff] text-white"><MessageCircle size={17} /></span>
          <span className="min-w-0 flex-1">
            <strong className="block truncate"><bdi>{item.provider || t('Service provider')}</bdi></strong>
            <span className="block truncate text-sm text-[#526482]"><bdi>{item.lastMessage.body || (item.lastMessage.privatePhoto || item.lastMessage.photoUrl ? t('Photo attachment') : item.service || item.reference)}</bdi></span>
          </span>
          <span className="rounded-full bg-[#e8f2ff] px-2.5 py-1 text-xs font-bold text-[#0755d4]">{t('Unread')}</span>
        </button></li>)}
        {otherBookings.map(item => <li key={item.id}><button onClick={() => openThread(item.id)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-4 text-start hover:bg-[#f3f7fd]">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#edf5ff] text-[#0967ff]"><MessageCircle size={17} /></span>
          <span className="min-w-0 flex-1">
            <strong className="block truncate"><bdi>{item.provider || t('Service provider')}</bdi></strong>
            <span className="block truncate text-sm text-[#526482]">
              <bdi>{item.service}</bdi>{item.service && item.reference && ' · '}<bdi dir="ltr">{item.reference}</bdi>
            </span>
          </span>
          <ArrowRight size={16} className="shrink-0 text-[#0967ff] rtl:rotate-180" />
        </button></li>)}
      </ul>
      {!!nextPage && <button className={link + ' mt-3'} disabled={pages?.loading} onClick={loadMore}>{t('More unread messages')}</button>}
      {!accountLoading && !loading && !failed && !updates.length && !otherBookings.length && <div className="mt-2 py-8 text-center">
        <p className="text-sm text-[#526482]">{bookingError ? errorText(bookingError, 'Bookings couldn’t load.') : t('Your provider conversations will appear here when you have a booking.')}</p>
        <button className={link + ' mt-2'} onClick={() => navigate('orders')}>{t('My bookings')} <ArrowRight size={16} className="rtl:rotate-180" /></button>
      </div>}
    </section>
  </div>
}

function Conversation({ bookingId }: { bookingId: string }) {
  const { navigate } = useNav()
  const { language, t, errorText } = useDesktopHelpText()
  const { refresh: refreshUnread } = useDesktopUnreadMessages()
  const [thread, setThread] = useState<Thread>()
  const [earlierCursor, setEarlierCursor] = useState<{ next?: string }>()
  const [history, setHistory] = useState<History>()
  const [showHistory, setShowHistory] = useState(false)
  const [problem, setProblem] = useState('')
  const [actionError, setActionError] = useState('')
  const [draft, setDraft] = useState('')
  const [photo, setPhoto] = useState<File>()
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const actionController = useRef<AbortController>()
  const readThrough = useRef(0)
  const pending = useRef<{ id: string; text: string; photo?: File }>()
  const latestMessage = useRef<HTMLDivElement>(null)

  useEffect(() => () => actionController.current?.abort(), [])
  useEffect(() => {
    if (showHistory) return
    const controller = new AbortController()
    let loading = false
    async function refresh() {
      if (loading || document.hidden || controller.signal.aborted) return
      loading = true
      try {
        const result = await bookingChat.thread(bookingId, controller.signal)
        if (controller.signal.aborted) return
        setThread(current => ({ ...result, messages: mergeMessages(current?.messages || [], result.messages) }))
        setProblem('')
        const lastUnread = result.messages.reduce((latest, message) =>
          message.senderId !== result.owner && !message.read ? Math.max(latest, Number(message.id) || 0) : latest, readThrough.current)
        if (!document.hidden && lastUnread > readThrough.current) {
          await bookingChat.read(bookingId, String(lastUnread), controller.signal).then(() => {
            if (controller.signal.aborted) return
            readThrough.current = lastUnread
            refreshUnread()
          }).catch(() => {})
        }
      } catch (error) {
        if (!controller.signal.aborted) setProblem(error instanceof Error ? error.message : 'Messages couldn’t load.')
      } finally {
        loading = false
      }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 5000)
    const visible = () => { if (!document.hidden) void refresh() }
    document.addEventListener('visibilitychange', visible)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [bookingId, language, refreshUnread, retry, showHistory])

  const cursor = earlierCursor ? earlierCursor.next : thread?.beforeId
  const visible = showHistory ? history?.messages || [] : thread?.messages || []
  const owner = showHistory ? history?.owner : thread?.owner
  const lastVisible = visible[visible.length - 1]?.id
  useEffect(() => {
    if (lastVisible) latestMessage.current?.scrollIntoView({ block: 'nearest' })
  }, [lastVisible])

  async function runAction(action: (signal: AbortSignal) => Promise<void>) {
    if (actionController.current) return
    const controller = new AbortController()
    actionController.current = controller
    setActionError('')
    setBusy(true)
    try { await action(controller.signal) }
    catch (error) { if (!controller.signal.aborted) setActionError(error instanceof Error ? error.message : 'Please try again.') }
    finally {
      actionController.current = undefined
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function openHistory() {
    setShowHistory(true)
    if (!history) void runAction(async signal => {
      const result = await bookingChat.history(bookingId, signal)
      if (!signal.aborted) setHistory({ ...result, messages: mergeMessages([], result.messages) })
    })
  }

  function loadEarlier() {
    if (!cursor) return
    void runAction(async signal => {
      const result = await bookingChat.thread(bookingId, signal, cursor)
      if (signal.aborted) return
      setEarlierCursor({ next: result.beforeId })
      setThread(current => current ? { ...current, messages: mergeMessages(result.messages, current.messages) } : current)
    })
  }

  function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!validChatPhoto(file)) {
      setActionError('Choose a JPG, PNG, GIF, or WebP photo up to 5 MB.')
      return
    }
    setActionError('')
    setPhoto(file)
  }

  function send(event: FormEvent) {
    event.preventDefault()
    if (!thread?.canSend || showHistory || busy) return
    const text = photo ? '' : draft.trim()
    if (!text && !photo) return
    let attempt = pending.current
    if (!attempt || attempt.text !== text || attempt.photo !== photo) {
      const id = globalThis.crypto.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('')
      attempt = { id, text, photo }
      pending.current = attempt
    }
    const { id, photo: attachment } = attempt
    void runAction(async signal => {
      const message = await bookingChat.send(bookingId, id, text, attachment, signal)
      if (signal.aborted) return
      pending.current = undefined
      setThread(current => current ? { ...current, messages: mergeMessages(current.messages, [message]) } : current)
      if (attachment) setPhoto(undefined)
      else setDraft('')
    })
  }

  const subtitle = thread ? [thread.service, thread.reference, formatTime(language, thread.scheduledAt)].filter(Boolean) : []
  return <div className="mx-auto max-w-5xl">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <button className={link} onClick={() => navigate('chat')}><ArrowLeft size={16} className="rtl:rotate-180" /> {t('All messages')}</button>
      <button className={link} onClick={() => navigate('order-detail', { id: bookingId })}>{t('View booking')} <ArrowRight size={16} className="rtl:rotate-180" /></button>
    </div>
    <section className={panel + ' overflow-hidden'}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce8f7] bg-[#f8fbff] p-5 sm:px-7">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight">
            {showHistory ? t('Previous messages') : <bdi>{thread?.provider || t('Booking conversation')}</bdi>}
          </h1>
          <p className="mt-1 break-words text-sm text-[#526482]">
            {showHistory ? t('Shared across past bookings') : subtitle.map((item, index) =>
              <Fragment key={index}>{index > 0 && ' · '}<bdi>{item}</bdi></Fragment>)}
          </p>
        </div>
        {showHistory ? <button className={link} disabled={busy} onClick={() => { setShowHistory(false); setActionError('') }}>{t('Current conversation')}</button>
          : thread?.hasHistory && <button className={link} disabled={busy} onClick={openHistory}>{t('Previous messages')}</button>}
      </header>
      <div className="max-h-[min(520px,55vh)] min-h-[280px] overflow-y-auto p-5 sm:px-7">
        {!showHistory && problem && <p className="mb-3 text-sm text-[#526482]" role="status">{errorText(problem, 'Messages couldn’t load.')} <button className="font-bold text-[#0967ff] underline" onClick={() => setRetry(value => value + 1)}>{t('Try again')}</button></p>}
        {!showHistory && cursor && <div className="mb-3 text-center"><button className={link} disabled={busy} onClick={loadEarlier}>{t('Load earlier messages')}</button></div>}
        {!visible.length && <p className="mt-12 text-center text-sm text-[#526482]">
          {(showHistory ? busy : !thread && !problem) ? t('Loading conversation…')
            : (showHistory ? history : thread) ? t('No messages yet.') : ''}
        </p>}
        <ol className="space-y-4" aria-label={t('Conversation messages')} role="log" aria-live="polite">
          {visible.map(message => {
            const own = message.senderId === owner
            const sent = formatTime(language, message.sent)
            return <li key={messageKey(message)} className={'flex ' + (own ? 'justify-end' : 'justify-start')}>
              <div className={'max-w-[88%] rounded-2xl px-4 py-3 sm:max-w-[70%] ' + (own ? 'bg-[#0967ff] text-white' : 'bg-[#edf4ff] text-[#102044]')}>
                {(message.privatePhoto || message.photoUrl) && <ChatPhoto key={message.id} bookingId={bookingId} message={message} />}
                {message.body && <p className="whitespace-pre-wrap break-words text-start text-sm leading-relaxed" dir="auto">{message.body}</p>}
                <div className={'mt-1 flex justify-end gap-1 text-[11px] ' + (own ? 'text-blue-50' : 'text-[#526482]')}>
                  {sent && <time dateTime={new Date(message.sent).toISOString()}>{sent}</time>}
                  {own && message.read && <CheckCheck size={14} aria-label={t('Read')} />}
                </div>
              </div>
            </li>
          })}
        </ol>
        <div ref={latestMessage} />
      </div>
      {actionError && <div className="px-5 pb-3 text-sm text-red-700 sm:px-7" role="alert">{errorText(actionError, 'Please try again.')}
        {showHistory && !history && !busy && <button onClick={openHistory} className="ms-2 font-bold underline">{t('Try again')}</button>}
      </div>}
      {!showHistory && thread && (thread.canSend ? <form onSubmit={send} className="border-t border-[#dce8f7] p-4 sm:px-7">
        {photo && <div className="mb-3 flex w-fit max-w-full items-center gap-2 rounded-xl bg-[#edf5ff] px-3 py-2 text-sm">
          <bdi className="truncate">{photo.name}</bdi>
          <button type="button" disabled={busy} className="text-[#0967ff]" onClick={() => { setPhoto(undefined); setActionError('') }} aria-label={t('Remove photo')}><X size={17} /></button>
        </div>}
        <div className="flex items-center gap-2">
          <label className={'relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#edf5ff] text-[#0967ff] focus-within:ring-2 focus-within:ring-blue-500 ' + (busy ? 'opacity-55' : 'cursor-pointer')}>
            <ImagePlus size={19} />
            <input type="file" className="sr-only" accept="image/jpeg,image/png,image/gif,image/webp" aria-label={t('Attach a photo')} onChange={pickPhoto} disabled={busy} />
          </label>
          <input className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#dce8f7] px-3 text-sm" aria-label={t('Message')} value={draft}
            onChange={event => setDraft(event.target.value)} placeholder={t(photo ? 'Ready to send photo' : 'Write a message')} disabled={busy || Boolean(photo)}
            maxLength={2000} dir={draft ? 'auto' : customerDirection(language)} />
          <button className={action} disabled={busy || !(photo || draft.trim())}><Send size={16} className="rtl:-scale-x-100" />{t(busy ? 'Sending…' : 'Send')}</button>
        </div>
      </form> : <p className="border-t border-[#dce8f7] px-5 py-4 text-sm text-[#526482] sm:px-7">{t('This conversation is read only.')}</p>)}
    </section>
  </div>
}

function ChatPhoto({ bookingId, message }: { bookingId: string; message: BookingChatMessage }) {
  const { t } = useDesktopHelpText()
  const [source, setSource] = useState('')
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!message.privatePhoto) return
    const controller = new AbortController()
    let url = ''
    setFailed(false)
    void bookingChat.photo(bookingId, message.id, controller.signal).then(blob => {
      if (!controller.signal.aborted) { url = URL.createObjectURL(blob); setSource(url) }
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url) }
  }, [bookingId, message.id, message.privatePhoto, retry])
  const src = message.privatePhoto ? source : message.photoUrl
  return failed ? <button className="text-sm font-bold underline" onClick={() => setRetry(value => value + 1)}>{t('Reload photo')}</button>
    : src ? <a href={src} target="_blank" rel="noopener noreferrer" className="block">
      <img src={src} referrerPolicy="no-referrer" alt={t('Photo attachment')} className="mb-1 max-h-72 w-auto rounded-xl object-contain" />
    </a> : <span className="text-sm">{t('Loading photo…')}</span>
}
