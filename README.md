# ClawPass

**ClawPass** is an Agent browser service that lets you store cookies for private sites and generate a `Clawpass.md` file that instructs your Agent how to use the API.

- **Website**: [clawpass.app](https://clawpass.app)
- **API**: [api.clawpass.app](https://api.clawpass.app)

## Components

| Package | Description |
|---------|-------------|
| **clawpass-worker** | Cloudflare Worker API: auth, cookies, API tokens, Clawpass.md generation |
| **clawpass-extension** | Chrome extension: capture cookies, generate Clawpass.md |

## Quick Start

1. **Supabase**: Create a project at [supabase.com](https://supabase.com) and run migrations in `clawpass-worker/supabase/migrations/`.
2. **Worker**: Deploy the worker (see [clawpass-worker/README.md](clawpass-worker/README.md)).
3. **Extension**: Install the Chrome extension from `clawpass-extension/` (see [clawpass-extension/README.md](clawpass-extension/README.md)).

## Usage

1. Sign in via the extension.
2. Navigate to a site you're logged into (e.g. web.okjike.com), click "Save cookies for this site".
3. Click "Generate Clawpass.md" and copy the output to your Agent.
4. Your Agent can use the API token in Clawpass.md to access private domains.

## License

MIT
