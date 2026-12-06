import { HelpyApiError, helpyApi } from './helpy'

const DEVICE_ID_KEY = 'helpy_web_device_id'

export class OtpRetryError extends Error {
  constructor(readonly retryAfterSeconds?: number) {
    super('Too many verification attempts. Please wait a few minutes before trying again.')
  }
}

export class OtpExpiredError extends Error {
  constructor() {
    super('Your code expired. Request a new code to continue.')
  }
}

function getDeviceId() {
  const existing = window.sessionStorage.getItem(DEVICE_ID_KEY)
  if (existing) return existing
  const id = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `web-${Date.now()}-${Math.random().toString(36).slice(2)}`
  window.sessionStorage.setItem(DEVICE_ID_KEY, id)
  return id
}

async function submitVerification(request: Promise<unknown>, unavailableMessage: string) {
  try {
    await request
  } catch (error) {
    if (error instanceof TypeError) throw new Error('Check your connection and try again.')
    if (error instanceof HelpyApiError && error.status === 429) {
      throw new OtpRetryError(error.retryAfterSeconds)
    }
    if (error instanceof HelpyApiError && error.status >= 500) {
      throw new Error(unavailableMessage)
    }
    if (error instanceof HelpyApiError && error.status === 400) {
      const message = error.message.trim().toLowerCase().replace(/[.!]+$/, '')
      if (message === 'otp expired' || message === 'انتهت صلاحية otp') throw new OtpExpiredError()
    }
    throw error
  }
}

const SEND_UNAVAILABLE = 'Helpy couldn’t send the email code right now. Please try again shortly.'
const VERIFY_UNAVAILABLE = 'Helpy couldn’t verify the email code right now. Please try again shortly.'

export async function requestLoginOtp(email: string) {
  await submitVerification(helpyApi.sendLoginOtp(email.trim().toLowerCase()), SEND_UNAVAILABLE)
}

export async function requestRegistrationOtp(email: string, phoneNumber: string) {
  await submitVerification(helpyApi.sendRegistrationOtp({
    email: email.trim().toLowerCase(),
    phoneNumber: phoneNumber.replace(/\s/g, ''),
  }), SEND_UNAVAILABLE)
}

export async function verifyLoginOtp(email: string, code: string) {
  await submitVerification(helpyApi.loginWithOtp({
    email: email.trim().toLowerCase(),
    code,
    deviceId: getDeviceId(),
    // The live API currently exposes only the APK's accepted device values.
    // Keep this compatibility value until the backend adds an explicit web type.
    deviceType: 'android',
  }), VERIFY_UNAVAILABLE)
  return true
}

export async function completeRegistration(input: { name: string; email: string; phoneNumber: string; code: string }) {
  await submitVerification(helpyApi.registerUser({
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    phoneNumber: input.phoneNumber.replace(/\s/g, ''),
    code: input.code,
  }), VERIFY_UNAVAILABLE)
  return true
}
