# V16 vanilla rebuild — preview branch
- Static HTML pages in public/ and public/admin/, CSS in public/css/v16.css, vanilla JS modules in public/js/.
- Build: npm run build copies public/ into dist/ to retain the existing Pages build settings. No React frontend compilation. Existing server-side Pages Functions and Google direct API modules intentionally retained; TypeScript backend conversion and removal of old React source/dependencies are deferred until parity testing.
- Public and admin poll their existing GET endpoints every 60 seconds while visible. No background email sends, writes or automatic form submissions. Unsaved drafts, dialogs and ongoing operations pause rendering; last successful data retained on failure; reconnect and tab visibility trigger refresh. Browser background timers may be throttled.
- Existing root hash routes redirect to separate HTML pages, including private membership and confirmation links. Token remains in fragment.
- Preview branch only. Do not merge to main before verifying Google OAuth, admin sessions, data read/write, all forms, media, email, legacy links, accessibility, responsive rendering, and exact feature parity.
- Run npm run test:vanilla, npm test, npm run test:direct, npm run build. Real production API writes and email tests require controlled demo records.
