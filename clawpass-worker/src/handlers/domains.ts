/**
 * GET /domains - List domains with active cookies (API token auth, for Agent)
 */
import { Hono } from 'hono'
import type { Env } from '../types'
import { requireApiToken } from '../middleware/auth'
import { supabaseFetch } from '../services/supabase'

const app = new Hono<{ Bindings: Env }>()

app.get('/domains', requireApiToken, async (c) => {
  const { userId } = c.get('auth')
  const res = await supabaseFetch(
    c.env,
    `/cookies?user_id=eq.${userId}&select=domain,expires_at&order=domain`,
    { serviceRole: true }
  )
  if (!res.ok) return c.json({ error: 'Failed to list domains' }, 500)
  const rows = (await res.json()) as { domain: string; expires_at: string | null }[]
  return c.json({ domains: rows })
})

export const domainRoutes = app
