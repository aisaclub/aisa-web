# AISA V2 — production setup and data migration

## Current source
React V2 editorial public pages, activity gallery, organisation tiers, dashboard charts, admin preview and audit view. R2 image upload route requires `MEDIA` bucket binding. Existing D1 operations are retained by default. No silent fallback between data stores.

## Google Sheets
Workbook: https://docs.google.com/spreadsheets/d/15M42k4-rsDrK5WnOhfwZGKjOIVA2nSwfDZYsWIe0Lj8/edit
The workbook already has formula-driven Dashboard, Applications, Members, Activity_Gallery and Reports plus settings, content, subscriber and email tabs. Applications uses internal status values Baru, Disemak, Lulus, Perlu Dihubungi, Aktif, Rejected, Withdrawn. Do not overwrite formula columns or the Members spill range.

1. Change sharing to Restricted; grant access only to authorized committee accounts. AISA's script will reject requests if sharing is not private.
2. Back up D1 and Sheet. Keep recruitment closed during migration. Export existing records from D1 to corresponding Sheets tabs preserving IDs, dates (ISO text), statuses, references and phone strings. Settings map key/value; gallery maps activity IDs and URLs. Do not copy formula columns. Reconcile counts, duplicates, relationships and legacy references before cutover. No automatic migration or deletion.
3. In the workbook choose Extensions > Apps Script. Copy `integrations/google-apps-script/Code.gs` into Code.gs. Set Script properties AISA_BRIDGE_SECRET (32+ random characters), AISA_ALLOWED_ORIGIN (https://aisa-club.pages.dev). Deploy as a web app, execute as owner; access option allowing Cloudflare POST without Google login. Script requires owner permission for Drive, Sheets and MailApp. Secret is never placed in workbook or frontend. Use an isolated test workbook/script first (change WORKBOOK only in test copy).
4. In Cloudflare Pages project aisa-club configure `AISA_SHEETS_URL` (web app /exec URL) and `AISA_SHEETS_SECRET` (same secret) in backend secrets. Existing D1 DB stays bound for rate limiting, and AISA_ADMIN_PASSWORD and AISA_SESSION_SECRET stay configured. Do not enable AISA_DATA_STORE=sheets until authorized test registration, duplicate prevention, tracking, permissions, all CRUD, formula spill, notice opt-in/out, email and migration tests pass. Once enabled, unavailable Sheets fails closed; no silent fallback to D1.
5. Set up an R2 bucket, binding MEDIA. Uploaded image URLs use same-origin /api/club?action=media&key=...; public media is only for approved public assets. Do not upload private student records. Max 12 photos per gallery, 5 MB each. Unreferenced uploads may remain until manually cleaned.
6. Verify Cloudflare Git integration main, build npm run build, output dist, and Node version from .nvmrc. Build and deploy access are required. Recheck service worker/PWA on iOS and desktop.

## Operational limits
Apps Script serializes script operations using LockService, but direct spreadsheet editors bypass that lock. Restrict editing of application records, IDs, calculated columns and status transitions. Sheets mode uses MailApp with Google daily quotas, not the D1 Gmail relay. Email acceptance does not prove delivery. Queue tracks immediate attempts; no automatic retry scheduler. Status changes via admin trigger configured active templates; direct sheet edits do not automatically send mail. Shared admin session identifies Committee, not an individual. No secrets or student data in Git.
