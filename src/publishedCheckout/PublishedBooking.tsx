import type { Screen } from '../context/NavContext'
import { hasHelpyUserSession } from './client'
import { HelpyDataProvider } from './data'
import { LiveDesktopCheckout, LiveDesktopService } from './Screens'

type Props = {
  screen: 'appointment' | 'payment'
  params?: Parameters<typeof LiveDesktopService>[0]['params']
  navigate: (screen: Screen, params?: any) => void
}

// The published transaction flow owns its availability, booking draft and Tap
// requests. Only the service ID crosses over from the discovery and cart UI.
export default function PublishedBooking({ screen, params, navigate }: Props) {
  const id = Number(params?.booking?.service?.serviceVendorMapId ?? params?.serviceVendorMapId)
  if (!Number.isSafeInteger(id) || id <= 0) {
    return <button className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white" onClick={() => navigate('providers')}>Choose a service</button>
  }
  if (!hasHelpyUserSession()) {
    return <button className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white" onClick={() => navigate('login', {
      returnTo: { screen: 'appointment', params: { serviceVendorMapId: id } },
    })}>Sign in to book</button>
  }
  return <HelpyDataProvider>
    {screen === 'payment' && params?.booking
      ? <LiveDesktopCheckout params={params} navigate={navigate} />
      : <LiveDesktopService key={id} params={{ serviceVendorMapId: id }} navigate={navigate} />}
  </HelpyDataProvider>
}
