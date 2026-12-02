import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { bookingChat } from '../api/bookingChat'
import { getHelpyAccessToken, hasHelpyUserSession } from '../api/helpy'
import { useNav } from '../context/NavContext'
import { useCustomerLanguage, type CustomerLanguage } from '../lib/customerLanguage'

export type UnreadMessagesPage = Awaited<ReturnType<typeof bookingChat.unread>>

type UnreadMessagesState = {
  page?: UnreadMessagesPage
  loading: boolean
  failed: boolean
}

const UnreadMessages = createContext<UnreadMessagesState & { refresh: () => void }>({
  loading: false, failed: false, refresh: () => undefined,
})

export function DesktopUnreadMessagesProvider({ children }: { children: ReactNode }) {
  const { isLoggedIn, sessionRevision } = useNav()
  const language = useCustomerLanguage()
  const [state, setState] = useState<UnreadMessagesState & { revision: number; language: CustomerLanguage }>()
  const refreshRef = useRef<(immediate?: boolean) => void>()
  const refresh = useCallback(() => refreshRef.current?.(true), [])

  useEffect(() => {
    const token = isLoggedIn && hasHelpyUserSession() ? getHelpyAccessToken() : null
    if (!token) return
    const controller = new AbortController()
    const matchesSession = () => !controller.signal.aborted && hasHelpyUserSession() && getHelpyAccessToken() === token
    let running = false
    let queued = false

    async function load(immediate = false) {
      if (!matchesSession() || document.hidden) return
      if (running) {
        queued ||= immediate
        return
      }
      running = true
      if (immediate) setState(previous => previous?.revision === sessionRevision && previous.language === language
        ? { ...previous, loading: !previous.page, failed: false } : previous)
      try {
        const page = await bookingChat.unread(1, controller.signal)
        if (matchesSession()) setState({ revision: sessionRevision, language, page, loading: false, failed: false })
      } catch {
        if (matchesSession()) setState(previous => ({
          revision: sessionRevision, language, loading: false, failed: true,
          page: previous?.revision === sessionRevision && previous.language === language ? previous.page : undefined,
        }))
      } finally {
        running = false
        if (queued) { queued = false; void load() }
      }
    }

    const readWhenVisible = () => { void load() }
    refreshRef.current = load
    readWhenVisible()
    const timer = window.setInterval(readWhenVisible, 15_000)
    document.addEventListener('visibilitychange', readWhenVisible)
    window.addEventListener('focus', readWhenVisible)
    return () => {
      controller.abort()
      refreshRef.current = undefined
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', readWhenVisible)
      window.removeEventListener('focus', readWhenVisible)
    }
  }, [isLoggedIn, sessionRevision, language])

  const current = isLoggedIn && state?.revision === sessionRevision && state.language === language ? state : undefined
  return <UnreadMessages.Provider value={{
    page: current?.page, loading: current?.loading ?? isLoggedIn, failed: current?.failed ?? false, refresh,
  }}>{children}</UnreadMessages.Provider>
}

export function useDesktopUnreadMessages() {
  return useContext(UnreadMessages)
}
