# AISA development release V7
This is a development release on main, NOT production certification.

## Implemented
V4: Blue Frost email layout, reference/verification code panels, grouped admin menu, loading skeleton and retry, one homepage connection status, automatic UiTM student email.
V5: eight-character email verification, ten-minute expiry, five failed attempts, resend throttle, server-side duplicate checks; printable approved membership display (no public verification/QR yet).
V6: approved-member event registration, capacity and deadlines, administrator-confirmed attendance, one feedback record, issue/revoke and verify participation certificates, printable certificate, finance ledger, referenced media view, aggregate reports. Event registrations and finance are private in the master workbook.
V7: regression tests and deployment checklist. Run npm test then npm run build.

## Actual checks
27/27 isolated backend rule tests passed during authoring. Spreadsheet and Gmail script JavaScript syntax checked. No real email sent, no test data added to the live workbook, no concurrent network integration test. A successful build and production browser checks have NOT been confirmed. The mocks replace Apps Script sheet operations and email delivery; they do not prove live authentication or quotas.
 
## One-time configuration
Workbook: https://docs.google.com/spreadsheets/d/15M42k4-rsDrK5WnOhfwZGKjOIVA2nSwfDZYsWIe0Lj8/edit
1. Set General access to Restricted. Only authorized AISA editors. Hidden tabs are not security boundaries. Protect computed ranges and sensitive sheets. The bridge refuses public link sharing. No real personal data should be imported until this is done.
2. In the workbook Apps Script, replace Code.gs with integrations/google-apps-script/Code.gs. Configure Script Properties AISA_BRIDGE_SECRET (random 32+ characters), AISA_ALLOWED_ORIGIN (https://aisa-club.pages.dev). Run authorizeAisaMail in the editor as the official AISA Gmail owner and grant MailApp permission. Deploy as web app, execute as owner; allow Cloudflare server POSTs. Redeploy after code changes.
3. The workbook backend now sends through MailApp directly as the AISA account. The standalone Gmail relay is legacy, not required by the website; disable old publicly accessible deployments if no other authorized system needs them. Never expose secret values in the repository. Existing GMAIL_RELAY_URL and GMAIL_RELAY_SECRET properties are unused.
4. Cloudflare production secrets: AISA_SHEETS_URL (workbook web app /exec), AISA_SHEETS_SECRET (same as bridge secret), AISA_ADMIN_PASSWORD (8+ characters; use a unique, hard-to-guess password), AISA_SESSION_SECRET (different random 32+ characters). R2 binding MEDIA for uploads. All active club data is in Sheets; legacy D1 is untouched and not queried by the active API.
5. Import verified historical real records from authorized exports, preserve references and relationships; do not overwrite formula spill areas. No seed student or unverified event data has been published. Keep recruitment closed until reconciled.
6. Deploy main; test /api/club?action=health for configuration flags and /api/club?action=public for real data. Health indicates configured values only, not a successful connection. Test actual email delivery, duplicate/concurrent submission, login/access, CRUD, subscription, media, events, attendance, certificates, financial records and mobile/desktop/PWA. Use isolated authorized test records and remove them after approval.

## Still incomplete
High-resolution official logo replacement (original provided, current GitHub PNG is low resolution); independent membership verification and QR check-in; member session/renewal; individual admin identities, roles and password reset; scheduled mail/retry with ambiguous-send protection; full media upload management, archive and FAQ; native PDF generation (currently browser print); real data migration; production connection/build/security and visual QA. Keep shared admin password private. Do not use private tracking reference as a public verification identifier. No background email trigger is installed. No deployment success claimed.
