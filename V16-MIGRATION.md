# V16 vanilla rebuild — preview branch
- Static HTML pages in public/ and public/admin/, CSS in public/css/v16.css, vanilla JS modules in public/js/.
- Build: npm run build copies public/ into dist/ to retain the existing Pages build settings. No React frontend compilation. Active Pages Functions converted to JavaScript, with Google direct API modules retained unchanged. Retired React/TypeScript source and legacy unused D1 functions removed from this branch; original V15 source is retained in main and Git history. No npm frontend dependencies.
- Public and admin poll their existing GET endpoints every 60 seconds while visible. No background email sends, writes or automatic form submissions. Unsaved drafts, dialogs and ongoing operations pause rendering; last successful data retained on failure; reconnect and tab visibility trigger refresh. Browser background timers may be throttled.
- Existing root hash routes redirect to separate HTML pages, including private membership and confirmation links. Token remains in fragment.
- Preview branch only. Do not merge to main before verifying Google OAuth, admin sessions, data read/write, all forms, media, email, legacy links, accessibility, responsive rendering, and exact feature parity.
- Run npm run test:all (Direct Google, sync, registration, HCI, icon tests and static build). Real production API writes and email tests require controlled demo records.

## V16.1 visual refresh
Recruitment-first landing page with original animated SVG AI visual, pause control, reduced-motion preference, responsive navigation, truthful registration CTA and actual Google Sheets statistics. Admin includes compact workspace, membership activation visualization and consistent icons. No external animation libraries, generated activity images or fake statistics. Visual browser verification is still required.

## V16.8
Restored navy Kinetic Intelligence public headers, service rails and animated AI core. Shared action icons retain accessible labels, hover/focus tooltips and 44px target size. Navigation, filters and thumbnails retain their labels/visual semantics. Legacy D1 SQL and Apps Script sources remain recoverable from Git history. No changes to the live database or production secrets.
