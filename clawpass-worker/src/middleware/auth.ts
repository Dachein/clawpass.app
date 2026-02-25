/**
 * JWT (user) and API token verification middleware
 */
import type { Context, Next } from 'hono'
import { createLocalJWKSet, jwtVerify } from 'jose'
import type { Env } from '../types'

const BEARER_PREFIX = 'Bearer '

export type AuthPayload =
  | { type: 'user'; userId: string; email?: string }
  | { type: 'api'; userId: string; tokenId: string }

declare module 'hono' {
  interface ContextVariableMap {
    auth: AuthPayload
  }
}

/**
 * Verify Supabase JWT and set c.get('auth') to { type: 'user', userId }
 * Uses Supabase JWKS for verification when JWT_SECRET not set.
 */
export async function requireUser(c: Context<{ Bindings: Env }>, next: Next) {
  const authHeader = c.req.header('Authorization')
  if (!authHeader?.startsWith(BEARER_PREFIX)) {
    return c.json({ error: 'Missing or invalid Authorization header' }, 401)
  }
  const token = authHeader.slice(BEARER_PREFIX.length).trim()
  if (!token) {
    return c.json({ error: 'Empty token' }, 401)
  }

  const payload = await verifySupabaseJwt(token, c.env)
  if (!payload?.sub) {
    return c.json({ error: 'Invalid or expired token' }, 401)
  }

  c.set('auth', { type: 'user', userId: payload.sub, email: payload.email })
  await next()
}

/**
 * Verify API token (Bearer cp_xxx) and set c.get('auth') to { type: 'api', userId, tokenId }
 * Uses Supabase to look up token hash.
 */
export async function requireApiToken(c: Context<{ Bindings: Env }>, next: Next) {
  const authHeader = c.req.header('Authorization')
  if (!authHeader?.startsWith(BEARER_PREFIX)) {
    return c.json({ error: 'Missing or invalid Authorization header' }, 401)
  }
  const token = authHeader.slice(BEARER_PREFIX.length).trim()
  if (!token.startsWith('cp_')) {
    return c.json({ error: 'Invalid API token format' }, 401)
  }

  const hash = await hashToken(token)
  const res = await fetch(
    `${c.env.SUPABASE_URL}/rest/v1/api_tokens?token_hash=eq.${encodeURIComponent(hash)}&revoked=eq.false&select=id,user_id`,
    {
      headers: {
        apikey: c.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${c.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    }
  )
  if (!res.ok) {
    return c.json({ error: 'Token lookup failed' }, 500)
  }
  const rows = (await res.json()) as { id: string; user_id: string }[]
  if (!rows?.length) {
    return c.json({ error: 'Invalid or revoked token' }, 401)
  }

  c.set('auth', { type: 'api', userId: rows[0].user_id, tokenId: rows[0].id })
  await next()
}

async function verifySupabaseJwt(
  token: string,
  env: Env
): Promise<{ sub: string; email?: string } | null> {
  try {
    const supabaseUrl = env.SUPABASE_URL.replace(/\/$/, '')
    const jwksUrl = `${supabaseUrl}/auth/v1/.well-known/jwks.json`
    const res = await fetch(jwksUrl, {
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}` },
    })
    if (!res.ok) return null
    const jwks = await res.json()
    const JWKS = createLocalJWKSet(jwks)
    const { payload } = await jwtVerify(token, JWKS)
    const sub = payload.sub as string
    const email = payload.email as string | undefined
    return sub ? { sub, email } : null
  } catch {
    return null
  }
}

async function hashToken(token: string): Promise<string> {
  const buf = new TextEncoder().encode(token)
  const hash = await crypto.subtle.digest('SHA-256', buf)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export { hashToken }
