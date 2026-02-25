/**
 * ClawPass API Worker
 * Routes: health, auth, cookies, tokens, clawpass.md
 */
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import type { Env } from './types'
import { authRoutes } from './handlers/auth'
import { cookieRoutes } from './handlers/cookies'
import { tokenRoutes } from './handlers/tokens'
import { clawpassMdRoutes } from './handlers/clawpass-md'
import { domainRoutes } from './handlers/domains'
import { requireApiToken } from './middleware/auth'

const app = new Hono<{ Bindings: Env }>()

app.use('*', logger())
app.use(
  '*',
  cors({
    origin: (origin) => {
      if (!origin) return null
      if (origin.startsWith('https://clawpass.app') || origin.startsWith('https://api.clawpass.app')) return origin
      if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) return origin
      if (origin.startsWith('chrome-extension://')) return origin
      return null
    },
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
)

app.get('/health', (c) => {
  return c.json({
    ok: true,
    service: 'clawpass',
    timestamp: new Date().toISOString(),
  })
})

app.route('/auth', authRoutes)
app.route('/cookies', cookieRoutes)
app.route('/tokens', tokenRoutes)
app.route('/', domainRoutes)
app.route('/', clawpassMdRoutes)

app.post('/skill', requireApiToken, (c) => {
  return c.json({
    error: 'Skill execution is not implemented yet (milestone 2). Use GET /domains to list available domains.',
    hint: 'Clawpass.md describes how your Agent should call this endpoint once implemented.',
  }, 501)
})

export default app
