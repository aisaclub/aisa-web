# AISA V15 — Direct Google APIs (preview, not yet live)

No Apps Script runtime or email agent. Current V16 uses a shared navy AISA identity for UI and email. Pages Functions use Google Sheets API, Google Drive API and Gmail API. Old Apps Script source is retained in Git history for rollback/reference only.

## One-time authorization
Use official account aisaclub.uitmjasin@gmail.com. Enable Sheets, Drive and Gmail API in a Google Cloud project. Configure an OAuth web client and consent; request offline access with scopes openid, email, spreadsheets, gmail.send and appropriate Drive scope. drive.file requires explicit grants for existing media files; broader drive scope may require restricted-scope review. The dedicated account is verified at token refresh. External apps in Testing usually receive seven-day refresh tokens; address production publishing/verification before cutover.

Set encrypted Cloudflare secrets GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN. Set GOOGLE_SPREADSHEET_ID and GOOGLE_MEDIA_FOLDER_ID. Retain AISA_ADMIN_PASSWORD and AISA_SESSION_SECRET. For preview use a separate private workbook and folder, AISA_PUBLIC_ORIGIN=exact preview origin, AISA_DIRECT_ENABLED=1. Never put credentials in GitHub or chat. Workbook and media folder must stay Restricted.

Run node migration/google-direct/setup.mjs once with Google env values in the local process environment. It creates hidden Notice_Confirmations if absent, checks all 17 headers and private permissions. No Apps Script needed. Production existing media folder needs correct folder ID and owner access.

## Email
Gmail API users/me/messages/send sends MIME multipart text/HTML from the verified official mailbox. No AI agent. Provider acceptance is not proof of inbox delivery. Keep existing sending quotas and recovery flow. AISA does not need a separate email relay.

## Write coordination
Named range ID aisa_v15_write_lock serializes writers across Pages isolates. Duplicate IDs are rejected by Google Sheets. New write locks use a fixed mutex ID plus an immutable unique owner guard and a 15-minute hard lease. Every Sheets mutation and release is atomically guarded by the owner ID; expired V2 leases can be replaced in one atomic batch. Uncertain writes are not replayed automatically. Legacy locks have no expiry and require manual reconciliation. Never remove only one of the two V2 named ranges. Before upgrading from legacy production, stop all old writers, verify pending requests are complete and reconcile the last save, then remove only the old AISA_LOCK_ named range. Old writer versions do not participate in fencing; do not run them concurrently with V2. The lease fences Sheets writes only; Gmail/Drive side effects still require reconciliation after uncertain requests. Old Apps Script and manual spreadsheet edits do not honor this lock. Stop old writer before cutover. No Cloudflare data storage.

## Cutover
Test against private copy and test folder: production-equivalent registration and concurrency, existing SHA-256 link compatibility, Gmail actual delivery, admin auth, CRUD, notices, uploads and quotas. Existing notice confirmation links use old script properties and expire in one hour; drain outstanding links before cutover. Verify OAuth refresh and access to all legacy media. Only then deploy production secrets, stop legacy writer, run setup on live workbook, switch deployment and smoke test. Archive old Apps Script afterward. Preview must not access live workbook. Main remains unchanged.

Tests: npm run test:direct (mock core and Google transport). Live API and real delivery not tested.

## V15.1 production feedback
Admin Settings → Check connection performs a read-only check of all 17 Sheets tables and the private media folder, with the official OAuth account verified. It does not send mail. Health returns configuration presence only. UI feedback covers supported mutations, native form validation, network failures, uncertain results, partial sends, uploads and stale data. V15 production activation requires AISA_DIRECT_ENABLED=1 in Production and redeployment. Keep the legacy writer disabled before activating the new writer. No real Google operations were performed by the mock suite.

## Short-lived write lock recovery
A login attempt reads and updates only System_Limits, not all club tables. This preserves both per-client and global password-attempt limits. On an uncertain Sheets write, the session remains poisoned (never replay the write), but finally attempts atomic deletion of its unique guard and the mutex so other requests can proceed. Late guarded writes are rejected once the guard is removed. Release retries are bounded and only apply to the same owner. If the release cannot be confirmed, the existing V2 lease expiry is the fallback. Verify real records and mail delivery before repeating any uncertain registration or update. Do not use the legacy production writer concurrently or manually delete either of a V2 owner's ranges separately.

## Current architecture
The named-range lease descriptions above apply to legacy builds only. The current runtime requires AISA_TRANSACTIONS for all writes and creates no named ranges. See docs/TRANSACTION-COORDINATOR-CUTOVER.md before deploying. Public/admin reads no longer trigger automatic activation writes; scheduled activation and member access reconciliation use the coordinator.

## Credentials at runtime (current)
Only production Pages requires Google/session secrets. The bound Durable Object receives the allowlisted runtime configuration via private RPC, without persistent credential copies. The five-minute cron invokes the fixed, throttled activation tick on production Pages. Follow the current cutover guide instead of older duplicated-secret instructions above.
