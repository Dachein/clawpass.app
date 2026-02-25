/**
 * Cookie CRUD: list, store, delete (user JWT required)
 */
import { Hono } from 'hono'
import type { Env } from '../types'
import { requireUser } from '../middleware/auth'
import { encryptCookies } from '../services/crypto'
import { supabaseFetch } from '../services/supabase'

const app = new Hono<{ Bindings: Env }>()

app.use('*', requireUser)

app.get('/', async (c) => {
  const { userId } = c.get('auth')
  if (c.get('auth').type !== 'user') return c.json({ error: 'Forbidden' }, 403)

  const userToken = c.req.header('Authorization')?.replace(/^Bearer\s+/i, '').trim()
  const res = await supabaseFetch(
    c.env,
    `/cookies?user_id=eq.${userId}&select=domain,cookie_count,captured_at,expires_at,updated_at&order=updated_at.desc`,
    userToken ? { userToken } : {}
  )
  if (!res.ok) return c.json({ error: 'Failed to list cookies' }, 500)
  const rows = await res.json()
  return c.json({ cookies: rows })
})

app.post('/', async (c) => {
  const { userId } = c.get('auth')
  if (c.get('auth').type !== 'user') return c.json({ error: 'Forbidden' }, 403)

  const body = await c.req.json().catch(() => ({})) as { domain: string; cookies: object[] }
  if (!body.domain || !Array.isArray(body.cookies)) {
    return c.json({ error: 'domain and cookies array required' }, 400)
  }

  const domain = body.domain.replace(/^\./, '').toLowerCase()
  const cookies = body.cookies as { name: string; value: string; expires?: number }[]
  const valid = cookies.filter((x) => x.name && x.value)
  if (valid.length === 0) return c.json({ error: 'No valid cookies' }, 400)

  let expiresAt: number | null = null
  for (const co of valid) {
    if (co.expires && co.expires > 0) {
      const t = co.expires > 1e12 ? co.expires : co.expires * 1000
      if (!expiresAt || t < expiresAt) expiresAt = t
    }
  }

  const encrypted = await encryptCookies(valid, c.env.COOKIE_ENCRYPTION_KEY)

  const res = await supabaseFetch(c.env, '/cookies', {
    method: 'POST',
    serviceRole: true,
    body: JSON.stringify({
      user_id: userId,
      domain,
      cookies_encrypted: encrypted,
      cookie_count: valid.length,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      updated_at: new Date().toISOString(),
    }),
  })

  if (res.status === 409) {
    const updateRes = await supabaseFetch(
      c.env,
      `/cookies?user_id=eq.${userId}&domain=eq.${encodeURIComponent(domain)}`,
      {
        method: 'PATCH',
        serviceRole: true,
        body: JSON.stringify({
          cookies_encrypted: encrypted,
          cookie_count: valid.length,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
          updated_at: new Date().toISOString(),
        }),
      }
    )
    if (!updateRes.ok) return c.json({ error: 'Failed to update cookies' }, 500)
    const updated = (await updateRes.json()) as Record<string, unknown>[]
    return c.json({ ok: true, domain, cookie_count: valid.length, row: updated?.[0] })
  }

  if (!res.ok) {
    const err = await res.text()
    return c.json({ error: 'Failed to store cookies', detail: err }, 500)
  }
  const created = (await res.json()) as Record<string, unknown>[]
  return c.json({ ok: true, domain, cookie_count: valid.length, row: created?.[0] })
})

app.delete('/:domain', async (c) => {
  const { userId } = c.get('auth')
  if (c.get('auth').type !== 'user') return c.json({ error: 'Forbidden' }, 403)

  const domain = decodeURIComponent(c.req.param('domain')).replace(/^\./, '').toLowerCase()

  const res = await supabaseFetch(
    c.env,
    `/cookies?user_id=eq.${userId}&domain=eq.${encodeURIComponent(domain)}`,
    { method: 'DELETE', serviceRole: true }
  )
  if (!res.ok) return c.json({ error: 'Failed to delete' }, 500)
  return c.json({ ok: true, domain })
})

export const cookieRoutes = app
