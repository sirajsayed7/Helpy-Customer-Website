import { useLayoutEffect, useSyncExternalStore } from 'react'

export type CustomerLanguage = 'en' | 'ar'

const STORAGE_KEY = 'helpy_app_language'
const listeners = new Set<() => void>()

function readLanguage(): CustomerLanguage | undefined {
  if (typeof window === 'undefined') return
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'ar' ? 'ar' : 'en'
  } catch {
    return undefined
  }
}

let language: CustomerLanguage = readLanguage() ?? 'en'

export function getCustomerLanguage() {
  return language
}

export function customerDirection(locale: CustomerLanguage) {
  return locale === 'ar' ? 'rtl' : 'ltr'
}

function publish(next: CustomerLanguage) {
  if (language === next) return
  language = next
  listeners.forEach(listener => listener())
}

function syncStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY && event.key !== null) return
  const saved = readLanguage()
  if (saved) publish(saved)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1 && typeof window !== 'undefined') window.addEventListener('storage', syncStorage)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && typeof window !== 'undefined') window.removeEventListener('storage', syncStorage)
  }
}

export function setCustomerLanguage(next: CustomerLanguage) {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // The current tab can still use the selected language.
    }
  }
  publish(next)
}

export function useCustomerLanguage() {
  return useSyncExternalStore(subscribe, getCustomerLanguage, () => 'en' as const)
}

// Supply the language actually used by the current screen, which may be English
// while a translation is still pending.
export function useCustomerDocumentLanguage(locale: CustomerLanguage) {
  useLayoutEffect(() => {
    const root = document.documentElement
    const previousLanguage = root.getAttribute('lang')
    const previousDirection = root.getAttribute('dir')
    root.lang = locale
    root.dir = customerDirection(locale)
    return () => {
      if (previousLanguage === null) root.removeAttribute('lang')
      else root.lang = previousLanguage
      if (previousDirection === null) root.removeAttribute('dir')
      else root.dir = previousDirection
    }
  }, [locale])
}
