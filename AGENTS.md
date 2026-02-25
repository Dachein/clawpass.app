# AGENTS.md

## Cursor Cloud specific instructions

### Project overview

ClawPass is a two-component system: a **Cloudflare Worker API** (`clawpass-worker/`) and a **Chrome Extension** (`clawpass-extension/`). The extension has no build step (vanilla JS). The worker uses Hono + TypeScript and runs via `wrangler dev`.

### Services

| Component | Start command | Port | Notes |
|-----------|--------------|------|-------|
| clawpass-worker | `npm run dev` (in `clawpass-worker/`) | 8787 | Requires `.dev.vars` (see below) |
| clawpass-extension | Load unpacked in Chrome | N/A | No build step needed |

### Worker dev setup

- **Package manager**: npm (lockfile: `package-lock.json`)
- **Dev vars**: Copy `.dev.vars.example` to `.dev.vars` in `clawpass-worker/`. For local dev without Supabase, placeholder values work — the `/health` endpoint functions without valid Supabase credentials, but auth/cookies/tokens endpoints require a real Supabase project.
- **Encryption key**: Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### Key commands (from `clawpass-worker/`)

- `npm run dev` — start local dev server on port 8787
- `npm run types` — TypeScript type checking (`tsc --noEmit`)
- `npm run deploy` — deploy to Cloudflare Workers

### Known issues

- `npm run types` has a pre-existing TS error in `src/middleware/auth.ts` line 91: `createLocalJWKSet(jwks)` receives `unknown` from `res.json()`. This does not affect runtime behavior — wrangler dev compiles separately.

### Gotchas

- The worker dev server (`wrangler dev`) reads `.dev.vars` at startup. If you change `.dev.vars`, restart the server.
- Auth endpoints (`/auth/signup`, `/auth/login`) proxy directly to the Supabase Auth API. Without a real Supabase project URL/keys, these return 500 errors, which is expected.
- The `/health` endpoint is the best smoke test — it requires no external dependencies.
