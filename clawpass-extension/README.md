# ClawPass Chrome Extension

Capture and manage cookies for your Agent. Generate Clawpass.md for secure API access.

## Setup

1. Create a Supabase project at https://supabase.com and run the migrations in `clawpass-worker/supabase/migrations/`.
2. Deploy or run the ClawPass worker (see `clawpass-worker/README.md`) and set its URL if not using `https://api.clawpass.app`.
3. For local worker: in the extension popup you can set `chrome.storage.local.clawpass_api_base` to `http://localhost:8787` (e.g. via DevTools on the popup).

## Install in Chrome

1. Open `chrome://extensions/`.
2. Enable "Developer mode".
3. Click "Load unpacked" and select this folder (`clawpass-extension`).
4. Pin the ClawPass icon to the toolbar.

## E2E Test

1. **Sign in**: Open the extension popup, enter email/password, click Sign in (or Create account first).
2. **Capture cookies**: Navigate to any site you are logged into (e.g. https://example.com), open the popup, click "Save cookies for this site". Confirm the status shows "Saved N cookies for example.com".
3. **Generate Clawpass.md**: In the popup click "Generate Clawpass.md". The file is copied to the clipboard (or downloaded). Paste into a file and verify it contains:
   - API endpoint and token instructions
   - Your saved domain (e.g. example.com)
   - How to use public URLs (grd.okfrontier.com) and private URLs (POST /skill with Bearer token)
4. **Verify**: Give the generated Clawpass.md to your Agent; the Agent can read it to know how to call the ClawPass API (skill execution is implemented in a later milestone).

## Permissions

- `cookies`: Read cookies for the current site when you click "Save cookies for this site".
- `activeTab`: Get the current tab URL/domain.
- `storage`: Store your JWT locally.
- `host_permissions`: Access the ClawPass API and all URLs (for cookie capture).
