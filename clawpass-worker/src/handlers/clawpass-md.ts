/**
 * GET /clawpass.md - Generate Agent configuration document (user JWT required)
 */
import { Hono } from 'hono'
import type { Env } from '../types'
import { requireUser } from '../middleware/auth'
import { supabaseFetch } from '../services/supabase'

const app = new Hono<{ Bindings: Env }>()

app.get('/clawpass.md', requireUser, async (c) => {
  const { userId } = c.get('auth')
  if (c.get('auth').type !== 'user') return c.json({ error: 'Forbidden' }, 403)

  const env = c.env
  const base = env.API_BASE || 'https://api.clawpass.app'
  const grdBase = 'https://grd.okfrontier.com'

  const userToken = c.req.header('Authorization')?.replace(/^Bearer\s+/i, '').trim()
  const cookiesRes = await supabaseFetch(
    env,
    `/cookies?user_id=eq.${userId}&select=domain,expires_at&order=domain`,
    userToken ? { userToken } : {}
  )
  const domains = cookiesRes.ok ? ((await cookiesRes.json()) as { domain: string; expires_at: string | null }[]) : []

  const tokensRes = await supabaseFetch(
    env,
    `/api_tokens?user_id=eq.${userId}&revoked=eq.false&select=id&limit=1`,
    userToken ? { userToken } : {}
  )
  const tokens = tokensRes.ok ? ((await tokensRes.json()) as { id: string }[]) : []
  const hasToken = tokens.length > 0

  const lines: string[] = [
    '# ClawPass Configuration',
    '',
    '## API Access',
    '',
    `- Endpoint: ${base}`,
    hasToken
      ? '- Token: Set `Authorization: Bearer cp_xxx` (your API token from ClawPass).'
      : '- Token: Create an API token in ClawPass extension, then set `Authorization: Bearer cp_xxx`.',
    '',
    '## Available Domains',
    '',
  ]

  if (domains.length === 0) {
    lines.push('You have no saved cookies yet. Use the ClawPass extension to capture cookies for sites you need.')
  } else {
    lines.push('You have authenticated access to:')
    lines.push('')
    for (const row of domains) {
      const exp = row.expires_at ? ` (expires: ${row.expires_at.slice(0, 10)})` : ''
      lines.push(`- ${row.domain}${exp}`)
    }
  }

  lines.push('')
  lines.push('## How to Use')
  lines.push('')
  lines.push('### Read any public URL (no auth needed)')
  lines.push('')
  lines.push(`\`GET ${grdBase}/r?url={url}&format=json\``)
  lines.push('')
  lines.push('### Read a private/authenticated URL (requires ClawPass)')
  lines.push('')
  lines.push('```')
  lines.push(`POST ${base}/skill`)
  lines.push('Authorization: Bearer cp_xxxxxxxxxxxx')
  lines.push('Content-Type: application/json')
  lines.push('')
  lines.push('{')
  lines.push('  "url": "https://example.com/private-page",')
  lines.push('  "action": "extract"')
  lines.push('}')
  lines.push('```')
  lines.push('')
  lines.push('The service will inject your saved cookies and return the page content as markdown.')
  lines.push('')
  lines.push('## Available Skills')
  lines.push('')
  lines.push('- **web-reader**: Extract any URL to markdown (public or with your cookies).')
  lines.push('- **youtube-subtitles**: Get video transcript (public, via grd.okfrontier.com/r).')
  lines.push('- More skills: see ClawPass documentation.')
  lines.push('')
  const md = lines.join('\n')
  return new Response(md, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': 'inline; filename="Clawpass.md"',
    },
  })
})

export const clawpassMdRoutes = app
