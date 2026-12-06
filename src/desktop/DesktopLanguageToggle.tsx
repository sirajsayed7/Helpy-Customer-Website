import { Globe2 } from 'lucide-react'
import { customerDirection, setCustomerLanguage, useCustomerLanguage, type CustomerLanguage } from '../lib/customerLanguage'
import { customerText } from '../lib/customerLanguageText'

export function DesktopLanguageToggle({ className = '', onLanguageChange }: {
  className?: string
  onLanguageChange?: (language: CustomerLanguage) => void
}) {
  const language = useCustomerLanguage()
  const next = language === 'ar' ? 'en' : 'ar'
  const label = customerText(language, next === 'ar' ? 'Switch to Arabic' : 'Switch to English')
  return <button
    type="button"
    lang={language}
    dir={customerDirection(language)}
    aria-label={label}
    title={label}
    onClick={() => { setCustomerLanguage(next); onLanguageChange?.(next) }}
    className={'inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-2.5 text-sm font-bold text-[#405472] transition hover:bg-[#eef5ff] hover:text-[#0967ff] focus-visible:outline-blue-600 ' + className}
  >
    <Globe2 size={17} aria-hidden="true" />
    <span lang={next} dir={customerDirection(next)}>{next === 'ar' ? customerText('ar', 'Arabic') : 'EN'}</span>
  </button>
}
