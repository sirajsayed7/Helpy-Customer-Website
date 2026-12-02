import { isLoopbackHost, loopbackHttpOrigin } from '../lib/loopbackOrigin'

const env = import.meta.env as Record<string, string | boolean | undefined>

export function bookingSandboxEnabled() {
  return env.DEV === true && env.VITE_HELPY_BOOKING_SANDBOX === '1' &&
    typeof env.VITE_HELPY_PROXY_TARGET === 'string' && Boolean(loopbackHttpOrigin(env.VITE_HELPY_PROXY_TARGET)) &&
    typeof window !== 'undefined' && isLoopbackHost(window.location.hostname)
}
