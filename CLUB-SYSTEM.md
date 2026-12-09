# AISA Club Management System

One English light theme, Blue Frost identity, SVG line icons, responsive interface, recruitment-first homepage, PWA shell.

## Production configuration

Existing D1 binding DB is required. Apply migration 0005_club_management.sql or allow the API to create its two support tables on first use. Existing tables and registrations are retained. Configure AISA_ADMIN_PASSWORD (at least 16 characters) and AISA_SESSION_SECRET (random, at least 32 characters) as Cloudflare secrets, never in Git. The admin login fails closed if not configured. Set GMAIL_RELAY_URL (secured relay) or RESEND_API_KEY and AISA_EMAIL_FROM (verified sender). Use Cloudflare rate limits/Turnstile in addition to the basic database rate limits; use individual admin accounts or Cloudflare Access for long-term accountability. Shared committee password does not provide individual audit identity.

## Modules
Public: home, application, reference status tracking, approved membership record print, activities, notices, committee/advisors, notice subscription, PWA installation help. Existing short-format references require committee assistance. Admin: dashboard, review/status/PIC/notes, membership list and CSV, CRUD for activities/notices/committee/advisors, subscribers, individual receipt/status email, targeted email campaigns (max 20 per request), provider acceptance logs and recruitment settings. No game, theme picker or mock success. Existing database values and text are not translated automatically. Use the admin portal to edit those records into English. Email accepted means provider acceptance, not inbox delivery. No production test emails are sent by this commit.

Run npm ci and npm run build before deployment, then test all flows against isolated D1 and test mail provider. The current PWA uses SVG icons; iOS home-screen behaviour must be verified. Service worker never caches API data or queues submissions. The legacy React files are retained for history/compatibility but the active entry is src/club.js. Production branch and D1 binding depend on the Cloudflare Pages project.
