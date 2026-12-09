# AISA V16.8 — Vanilla web application (preview)

## Edit the website
- `public/*.html`: public pages
- `public/admin/*.html`: administration pages
- `public/css/v16.css`: shared design system and responsiveness
- `public/js/public.js`: public page logic
- `public/js/admin.js`: committee workspace
- `public/js/api.js`: same-origin API and protected 60-second refresh
- `functions/api/*.js`: server-side Cloudflare Pages Functions
- `migration/google-direct/*.mjs`: Google Sheets, Drive and Gmail integrations

## Cloudflare Pages
Existing build command: `npm run build`; output: `dist`. No framework or frontend dependencies. The build copies public assets, never server code or credentials. Preserve current environment secrets and do not connect a preview to the live Google spreadsheet. A preview needs separate test data and authorized origin.

Run `npm run test:all` before deploying. See [migration notes](V16-MIGRATION.md). This is a preview, not a validated production release.

## Repository cleanup
Retired D1 SQL schema/migrations, Apps Script and Gmail relay source, legacy-only rule tests and outdated deployment guides were removed. Previous commit 8544480e93d2fdc4a0daa837a5a2f9bf25c814fc retains the archive. Current direct Google setup, tests, public/admin routes and rollback instructions remain. No live database changes.
