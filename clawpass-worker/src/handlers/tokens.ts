/**
 * API token management: create, list, revoke (user JWT required)
 */
import { Hono } from 'hono'
import type { Env } from '../types'
import { requireUser } from '../middleware/auth'
import { hashToken } from '../middleware/auth'
import { supabaseFetch } from '../services/supabase'

const app = new Hono<{ Bindings: Env }>()
const TOKEN_PREFIX = 'cp_'

function generateToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  const base64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return TOKEN_PREFIX + base64
}

app.use('*', requireUser)

app.post('/create', async (c) => {
  const { userId } = c.get('auth')
  if (c.get('auth').type !== 'user') return c.json({ error: 'Forbidden' }, 403)

  const body = (await c.req.json().catch(() => ({}))) as { name?: string }
  const name = (body.name as string) || 'default'

  const rawToken = generateToken()
  const tokenHash = await hashToken(rawToken)

  const res = await supabaseFetch(c.env, '/api_tokens', {
    method: 'POST',
    serviceRole: true,
    body: JSON.stringify({
      user_id: userId,
      token_hash: tokenHash,
      name,
    }),
  })
  if (!res.ok) {
    const err = await res.text()
    return c.json({ error: 'Failed to create token', detail: err }, 500)
  }
  const rows = await res.json()
  return c.json({
    ok: true,
    token: rawToken,
    name,
    id: (rows as { id: string }[])?.[0]?.id,
    warning: 'Store this token securely; it will not be shown again.',
  })
})

app.get('/', async (c) => {
  const { userId } = c.get('auth')
  if (c.get('auth').type !== 'user') return c.json({ error: 'Forbidden' }, 403)

  const userToken = c.req.header('Authorization')?.replace(/^Bearer\s+/i, '').trim()
  const res = await supabaseFetch(
    c.env,
    `/api_tokens?user_id=eq.${userId}&select=id,name,last_used_at,created_at,revoked&order=created_at.desc`,
    userToken ? { userToken } : {}
  )
  if (!res.ok) return c.json({ error: 'Failed to list tokens' }, 500)
  const rows = await res.json()
  return c.json({ tokens: rows })
})

app.delete('/:id', async (c) => {
  const { userId } = c.get('auth')
  if (c.get('auth').type !== 'user') return c.json({ error: 'Forbidden' }, 403)

  const id = c.req.param('id')

  const res = await supabaseFetch(
    c.env,
    `/api_tokens?id=eq.${id}&user_id=eq.${userId}`,
    { method: 'PATCH', serviceRole: true, body: JSON.stringify({ revoked: true }) }
  )
  if (!res.ok) return c.json({ error: 'Failed to revoke token' }, 500)
  return c.json({ ok: true, id })
})

export const tokenRoutes = app
