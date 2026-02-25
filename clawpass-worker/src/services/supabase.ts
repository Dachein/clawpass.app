/**
 * Supabase REST API helpers (no SDK dependency for Worker size)
 */
import type { Env } from '../types'

export function supabaseHeaders(env: Env, useServiceRole = false): HeadersInit {
  const key = useServiceRole ? env.SUPABASE_SERVICE_ROLE_KEY : env.SUPABASE_ANON_KEY
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  }
}

export async function supabaseFetch(
  env: Env,
  path: string,
  options: RequestInit & { serviceRole?: boolean; userToken?: string } = {}
): Promise<Response> {
  const { serviceRole, userToken, ...rest } = options
  const url = `${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1${path}`
  const headers: HeadersInit = userToken
    ? { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${userToken}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }
    : supabaseHeaders(env, serviceRole ?? false)
  return fetch(url, {
    ...rest,
    headers: { ...headers, ...(rest.headers as HeadersInit) },
  })
}
