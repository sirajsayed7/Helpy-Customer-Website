import { getHelpyAccessToken, hasHelpyUserSession } from './helpy'
import { getCustomerLanguage } from '../lib/customerLanguage'

const env = import.meta.env as Record<string, string | boolean | undefined>
const apiBase = String(env.DEV ? '/api/v1' : env.VITE_HELPY_API_BASE || 'https://admin.helpyapp.tech/api/v1').replace(/\/$/, '')
const photoTypes = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/gif', 'gif'], ['image/webp', 'webp']])
const bookingIdPattern = /^[1-9]\d*$/

type MessageRow = {
  id: string | number
  client_id?: string
  sender_id: number
  body: string
  sent: string | number
  read?: string
  photo?: boolean
  photo_url?: string | null
}

export type BookingChatMessage = {
  id: string
  clientId?: string
  senderId: string
  body: string
  sent: number
  read?: string
  privatePhoto: boolean
  photoUrl?: string
}

type ThreadRow = {
  own_id: number
  peer_name?: string | null
  reference: string
  service?: string | null
  scheduled_at?: number | null
  can_send: boolean
  has_legacy_history: boolean
  before_id?: string | number | null
  messages: MessageRow[]
}

type InboxRow = {
  booking_id: string | number
  peer_name?: string | null
  reference: string
  service?: string | null
  scheduled_at?: number | null
  last_message: MessageRow
}

export function validChatBooking(id: string) {
  return bookingIdPattern.test(id)
}

export function canOpenBookingChat(booking: { id: string; providerId: number; raw: Record<string, unknown> }) {
  return validChatBooking(booking.id) && Number.isSafeInteger(booking.providerId) && booking.providerId > 0
    && !booking.raw.localStatus && !['4', '5'].includes(String(booking.raw.booking_status))
}

function threadPath(id: string) {
  if (!validChatBooking(id)) throw new Error('Invalid booking link.')
  return 'booking-chats/' + id
}

function authorizedFetch(path: string, options: RequestInit = {}) {
  const token = getHelpyAccessToken()
  if (!token || !hasHelpyUserSession()) throw new Error('Sign in to view booking messages.')
  const headers = new Headers(options.headers)
  headers.set('Authorization', 'Bearer ' + token)
  return fetch(apiBase + '/' + path, { cache: 'no-store', ...options, headers })
}

async function request<T>(path: string, signal?: AbortSignal, body?: Record<string, string> | FormData) {
  const headers = new Headers({ Accept: 'application/json', language: getCustomerLanguage(), lan: '25.2854', long: '51.5310' })
  const multipart = body instanceof FormData
  if (body && !multipart) headers.set('Content-Type', 'application/json')
  const response = await authorizedFetch(path, {
    headers, signal, method: body ? 'POST' : 'GET', body: multipart ? body : JSON.stringify(body),
  })
  const payload = await response.json().catch(() => null) as { status?: boolean; data?: T } | null
  if (!response.ok || !payload?.status) {
    if ([401, 403].includes(response.status)) throw new Error('This conversation is unavailable for your account.')
    if (response.status === 404) throw new Error('This conversation couldn’t be found.')
    throw new Error('Booking messages are temporarily unavailable.')
  }
  return payload.data as T
}

function publicPhotoUrl(value?: string | null) {
  if (!value) return undefined
  try {
    const url = new URL(value, apiBase.startsWith('/') ? window.location.origin : apiBase + '/')
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined
  } catch { return undefined }
}

function mapMessage(row: MessageRow): BookingChatMessage {
  return {
    id: String(row.id), clientId: row.client_id, senderId: String(row.sender_id),
    body: row.body || '', sent: Number(row.sent) || Date.parse(String(row.sent)) || 0, read: row.read,
    privatePhoto: Boolean(row.photo), photoUrl: row.photo ? undefined : publicPhotoUrl(row.photo_url),
  }
}

export function validChatPhoto(file: File) {
  return photoTypes.has(file.type) && file.size > 0 && file.size <= 5 * 1024 * 1024
}

export const bookingChat = {
  async unread(page: number, signal: AbortSignal) {
    const data = await request<{ next_page: number | null; threads: InboxRow[] }>('booking-chats?unread=1&page=' + page, signal)
    return {
      nextPage: data.next_page,
      items: data.threads.filter(row => validChatBooking(String(row.booking_id))).map(row => ({
        id: String(row.booking_id), provider: row.peer_name || '', reference: row.reference,
        service: row.service || '', lastMessage: mapMessage(row.last_message),
      })),
    }
  },
  async thread(id: string, signal: AbortSignal, beforeId?: string) {
    const query = beforeId ? '?before_id=' + encodeURIComponent(beforeId) : ''
    const data = await request<ThreadRow>(threadPath(id) + query, signal)
    return {
      owner: String(data.own_id), provider: data.peer_name || '', reference: data.reference,
      service: data.service || '', scheduledAt: data.scheduled_at, canSend: data.can_send === true,
      hasHistory: data.has_legacy_history === true,
      beforeId: data.before_id ? String(data.before_id) : undefined, messages: data.messages.map(mapMessage),
    }
  },
  async history(id: string, signal: AbortSignal) {
    const data = await request<{ own_id: number; messages: MessageRow[] }>(threadPath(id) + '/history', signal)
    return { owner: String(data.own_id), messages: data.messages.map(mapMessage) }
  },
  async read(id: string, throughId: string, signal: AbortSignal) {
    await request(threadPath(id) + '/read', signal, { through_id: throughId })
  },
  async send(id: string, clientId: string, text: string, photo: File | undefined, signal: AbortSignal) {
    const values = { client_id: clientId, body: text }
    let body: typeof values | FormData = values
    if (photo) {
      if (!validChatPhoto(photo)) throw new Error('Invalid attachment.')
      body = new FormData()
      for (const [key, value] of Object.entries(values)) body.append(key, value)
      body.append('image', photo, 'photo.' + photoTypes.get(photo.type))
    }
    return mapMessage(await request<MessageRow>(threadPath(id) + '/messages', signal, body))
  },
  async photo(id: string, messageId: string, signal: AbortSignal) {
    const response = await authorizedFetch(threadPath(id) + '/messages/' + encodeURIComponent(messageId) + '/photo', { signal })
    if (!response.ok) throw new Error('The photo couldn’t load.')
    const blob = await response.blob()
    if (!photoTypes.has(blob.type) || !blob.size) throw new Error('The photo couldn’t load.')
    return blob
  },
}
