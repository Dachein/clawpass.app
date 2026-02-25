/**
 * Auth: signup, login (proxy to Supabase Auth)
 */
import { Hono } from 'hono'
import type { Env } from '../types'

const app = new Hono<{ Bindings: Env }>()
const AUTH_PATH = '/auth/v1'

async function proxyAuth(path: string, body: unknown, env: Env): Promise<Response> {
  const url = `${env.SUPABASE_URL.replace(/\/$/, '')}${AUTH_PATH}${path}`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return new Response(JSON.stringify(data), {
    status: res.status,
    headers: { 'Content-Type': 'application/json' },
  })
}

app.post('/signup', async (c) => {
  const body = await c.req.json().catch(() => ({})) as { email?: string; password?: string }
  if (!body.email || !body.password) {
    return c.json({ error: 'email and password required' }, 400)
  }
  return proxyAuth('/signup', { email: body.email, password: body.password }, c.env)
})

app.post('/login', async (c) => {
  const body = await c.req.json().catch(() => ({})) as { email?: string; password?: string }
  if (!body.email || !body.password) {
    return c.json({ error: 'email and password required' }, 400)
  }
  const url = `${c.env.SUPABASE_URL.replace(/\/$/, '')}${AUTH_PATH}/token?grant_type=password`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: c.env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${c.env.SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: body.email, password: body.password }),
  })
  const data = await res.json().catch(() => ({}))
  return new Response(JSON.stringify(data), {
    status: res.status,
    headers: { 'Content-Type': 'application/json' },
  })
})

export const authRoutes = app
