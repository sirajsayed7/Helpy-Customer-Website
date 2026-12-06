import { useEffect, useRef, useState } from 'react'
import { CreditCard, ExternalLink, RefreshCw } from 'lucide-react'
import { bookingSandboxEnabled } from '../api/bookingSandbox'
import { getSandboxHostedPayment, isPendingSandboxTap } from '../api/desktopCheckout'
import { reconcileReturnedSandboxTap, sandboxTapPaymentState } from '../api/sandboxTapReturn'
import type { LiveBooking } from '../context/HelpyDataContext'
import { useBookingText } from './DesktopBookingText'

type Props = { booking: LiveBooking; fresh: boolean; refreshBooking: () => void }

export default function DesktopSandboxPayment(props: Props) {
  if (!bookingSandboxEnabled()) return null
  return <PaymentActions {...props} />
}

function PaymentActions({ booking, fresh, refreshBooking }: Props) {
  const { t, format } = useBookingText()
  const [checkout, setCheckout] = useState<Awaited<ReturnType<typeof getSandboxHostedPayment>>>()
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof sandboxTapPaymentState>>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<AbortController>()
  const automaticAttempted = useRef(false)
  const awaitingPayment = isPendingSandboxTap(booking)

  useEffect(() => () => pending.current?.abort(), [])

  async function run(action: (signal: AbortSignal) => Promise<void>, fallback: string) {
    if (!fresh || !awaitingPayment || pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setError('')
    try {
      await action(controller.signal)
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error && [
        'Tap returned a different payment amount or environment.',
        'A hosted Tap sandbox payment is unavailable for this booking.',
        'This browser couldn’t save the test payment to resume it.',
      ].includes(cause.message) ? cause.message : fallback)
    } finally {
      pending.current = undefined
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function verify() {
    return run(async signal => {
      try {
        await reconcileReturnedSandboxTap(booking, signal)
        const status = await sandboxTapPaymentState(booking, true, signal)
        if (!signal.aborted) setReceipt(status)
      } finally {
        if (!signal.aborted) refreshBooking()
      }
    }, 'The payment status couldn’t be checked. Try again.')
  }

  useEffect(() => {
    if (!fresh) return
    const controller = new AbortController()
    void sandboxTapPaymentState(booking, awaitingPayment, controller.signal).then(status => {
      if (controller.signal.aborted) return
      setReceipt(status)
      if (status !== 'returned' || automaticAttempted.current || pending.current) return
      automaticAttempted.current = true
      void verify()
    }).catch(() => {
      if (!controller.signal.aborted) setError('The payment status couldn’t be checked. Try again.')
    })
    return () => { controller.abort() }
  }, [booking, fresh, awaitingPayment])

  function prepare() {
    return run(async signal => {
      const result = await getSandboxHostedPayment(booking, signal)
      if (signal.aborted) return
      setCheckout(result)
      if (result.kind === 'checking') refreshBooking()
    }, 'Tap checkout couldn’t load. Try again.')
  }

  if (!awaitingPayment) return null
  const checking = checkout?.kind === 'checking' || receipt === 'returned' || receipt === 'submitted'
  const checkStatus = () => {
    if (fresh && receipt === 'returned') void verify()
    else refreshBooking()
  }

  return <section className="rounded-2xl border border-[#dce8f7] bg-white p-5 shadow-sm md:p-6">
    <div className="flex items-center gap-3">
      <CreditCard className="text-[#0967ff]" size={19} aria-hidden="true" />
      <h2 className="text-xl font-extrabold">{t('Tap sandbox payment')}</h2>
      <span className="ms-auto font-extrabold">{format.currency.format(booking.price)}</span>
    </div>
    <p className="mt-2 text-sm text-[#526482]" role="status">{t(!fresh ? 'Refresh this booking before continuing with payment.'
      : checking ? 'Waiting for the server to confirm the payment.'
      : 'Complete the test payment on Tap, then return to this booking.')}</p>
    <div className="mt-4 flex flex-wrap gap-2">
      {!fresh || checking ? null : checkout?.kind === 'hosted' ? <a href={checkout.url} target="_blank" rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0967ff] px-4 text-sm font-bold text-white hover:bg-[#0755d4]">
        {t('Open Tap sandbox')} <ExternalLink size={15} aria-hidden="true" />
      </a> : <button type="button" onClick={() => { void prepare() }} disabled={busy}
        className="inline-flex min-h-11 items-center rounded-xl bg-[#0967ff] px-4 text-sm font-bold text-white hover:bg-[#0755d4] disabled:opacity-60">
        {t(busy ? 'Preparing Tap…' : 'Prepare Tap payment')}
      </button>}
      <button type="button" onClick={checkStatus} disabled={busy}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#dce8f7] px-4 text-sm font-bold text-[#0967ff] hover:bg-[#eef5ff]">
        <RefreshCw size={15} aria-hidden="true" /> {t('Check payment status')}
      </button>
    </div>
    {error && <p className="mt-3 text-sm text-red-700" role="alert">{t(error)}</p>}
  </section>
}
