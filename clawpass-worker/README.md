# ClawPass Worker

API for ClawPass: auth, cookies, API tokens, and Clawpass.md generation.

## Prerequisites

- Node 18+
- A Supabase project with migrations from `supabase/migrations/` applied
- Wrangler CLI: `npm install -g wrangler` (or use npx)

## Local development

1. Copy `.dev.vars.example` to `.dev.vars` and set:

```bash
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
COOKIE_ENCRYPTION_KEY=64_character_hex_string_for_aes_256
```

To generate a 32-byte hex key: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

2. Run the worker:

```bash
npm run dev
```

The API will be at `http://localhost:8787`. Point the Chrome extension to this URL for local testing (see extension README).

## Deploy

1. Configure secrets:

```bash
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_ANON_KEY
wrangler secret put SUPABASE_SERVICE_ROLE_KEY
wrangler secret put COOKIE_ENCRYPTION_KEY
```

2. Deploy:

```bash
npm run deploy
```

Add a custom domain `api.clawpass.app` in the Cloudflare dashboard and update `wrangler.toml` routes if needed.

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | /health | none | Health check |
| POST | /auth/signup | none | Register |
| POST | /auth/login | none | Login |
| GET | /cookies | user JWT | List cookie domains |
| POST | /cookies | user JWT | Store cookies for a domain |
| DELETE | /cookies/:domain | user JWT | Delete cookies for a domain |
| POST | /tokens/create | user JWT | Create API token |
| GET | /tokens | user JWT | List API tokens |
| DELETE | /tokens/:id | user JWT | Revoke token |
| GET | /clawpass.md | user JWT | Generate Agent config document |
| GET | /domains | API token | List domains (for Agent) |
| POST | /skill | API token | Execute skill (milestone 2) |
