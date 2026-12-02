import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { isLoopbackHost, loopbackHttpOrigin } from './src/lib/loopbackOrigin'

const bookingMutation = /^\/api\/v1\/(?:add-booking|cancel-booking|reschedule-booking|add-review|booking-tracking\/\d+(?:\/[\w-]+)?|tap\/(?:create|reconcile-booking))\/?$/i

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_HELPY_PROXY_TARGET || 'https://admin.helpyapp.tech'
  const sandbox = env.VITE_HELPY_BOOKING_SANDBOX === '1' && loopbackHttpOrigin(target)
  return {
    plugins: [react(), {
      name: 'helpy-booking-sandbox',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method || '')) {
            next()
            return
          }
          let path = ''
          try {
            path = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname).replace(/\/{2,}/g, '/')
          } catch {
            response.writeHead(400)
            response.end()
            return
          }
          const authority = loopbackHttpOrigin('http://' + (request.headers.host || ''))
          const ip = request.socket.remoteAddress?.replace(/^::ffff:/, '')
          if (!bookingMutation.test(path) || (sandbox && authority && ip && isLoopbackHost(ip === '::1' ? '[::1]' : ip))) {
            next()
            return
          }
          response.writeHead(403, { 'Content-Type': 'application/json' })
          response.end(JSON.stringify({ status: false, message: 'Booking writes are available only with a local sandbox API.' }))
        })
      },
    }],
    server: {
      proxy: {
        '/api/v1': { target, changeOrigin: true },
      },
    },
  }
})
