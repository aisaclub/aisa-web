# AISA membership auto activation

Only complete, unique registrations with the literal status Awaiting email and valid registration/consent timestamps are eligible at age >= 24 hours. The job does not modify suspended, withdrawn, rejected, graduated, incomplete, duplicate, or committee-reinstated records. It sets membership status Active and the initial academic session if missing, records AUTO_ACTIVATION in Audit_Logs, preserves the existing membership ID and private token, and does not set Membership_Access.activated_at. A member must still confirm private access with the token before using their private profile, event registration and QR card. No email is automatically resent. Admin profile shows automatic activation and email access confirmation separately. Batches are capped at 50 and use the existing shared Sheets write lock.

## Deployment

Deploy the v17-claymorphism Pages branch normally first. Public/admin read requests and membership requests also reconcile eligible records as a fallback, so an eligible registration is handled on the next successful check.

Pages Functions cannot host Cron Triggers. Deploy the separate private scheduled Worker in the official AISA Cloudflare account using `npx wrangler deploy --config wrangler.auto-activation.json`. Configure the same official Google OAuth credentials and database configuration using secure Worker secret settings (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, GOOGLE_SPREADSHEET_ID, GOOGLE_MEDIA_FOLDER_ID). Never commit the secret values. The Worker refuses to run against another spreadsheet or public origin and exposes no HTTP operation. Cron is every five minutes, with activation at the first successful run after the 24-hour threshold. Verify Cron invocation logs and corresponding audit entries in Sheets. No website traffic is required when the scheduled Worker is deployed. No migration or schema change is necessary.

Run npm run test:all before deployment. This branch does not itself provision the scheduled Worker or its secrets.
