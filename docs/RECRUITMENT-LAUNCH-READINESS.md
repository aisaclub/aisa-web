# Recruitment launch readiness — 13 December 2026

## Evidence
Reviewed commit 2ef78d70cbdf798193c4f32ab986068c05a840d7. GitHub Actions run 49112054911: npm test:all passed; browser QA 225/234 passed. All nine failures are Join AISA student ID paste truncation caused by native maxlength before input sanitization. This commit removes premature native truncation on registration/recovery fields, while retaining JavaScript normalization and server validation. Full browser regression must be rerun; no production load test performed.

## Release blockers
- Spreadsheet-wide named-range write lock rejects concurrent writes; external photo upload and email sending occur while holding the lock. An unconfirmed write deliberately leaves the lock in place. Introduce bounded queued writes and an ownership-safe recovery procedure. Never automatically clear an uncertain lock.
- Registration limit is 12 requests per IP per hour, 240 globally. Shared campus Wi-Fi can hit the first limit. Add bot protection, per-student cooldown and appropriate overall capacity protection before adjusting the IP limit.
- Decouple registration persistence from activation email dispatch. Design durable, deduplicated retry and reconciliation; never log private tokens in plaintext. Prioritize transactional emails over announcements.
- Public auto-sync and profile image fetches consume Google API quotas. Measure actual read/write operations, caching and quota usage before raising throughput.
- Validate live private media access, activation/recovery, duplicate submissions, concurrent ID allocation, network interruption, partial commits and Gmail acceptance.
- Create a separate restricted test spreadsheet and Drive folder. Run staged concurrency tests at 5, 10, 25 and 50 simultaneous submissions using fake email transport. Require zero duplicate IDs, zero lost registrations and clear feedback for throttled requests.
- Verify deployed revision, backup/restore procedure, monitoring and manual support before broad recruitment.

References: https://developers.google.com/workspace/sheets/api/limits ; https://support.google.com/mail/answer/22839 ; https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

No live data, credentials, recruitment setting or deployment configuration changed.
