export function isLoopbackHost(host: string) {
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
}

export function loopbackHttpOrigin(value?: string) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    if (['http:', 'https:'].includes(url.protocol) && isLoopbackHost(url.hostname) &&
      !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash) return url.origin
  } catch {
    return undefined
  }
  return undefined
}
