# V16.5 HCI and motion design record

Research: Nielsen Norman Group, Ten Usability Heuristics (https://www.nngroup.com/articles/ten-usability-heuristics/); Fitts's Law (https://www.nngroup.com/articles/fitts-law/); WCAG 2.2 (https://www.w3.org/TR/WCAG22/); web.dev performant CSS animation (https://web.dev/articles/animations-guide); UX Planet motion article (https://uxplanet.org/claude-design-create-stunning-animations-and-motion-graphics-f6ada52dc4a0), accessible excerpt only.

Design decision: avoid generic AI artwork, repeated CTAs, ungrounded marketing statistics, fake activity photographs, floating chips and perpetual decorative motion. Homepage uses editorial typography, actual activity media, a finite SVG network introduction and a single content-level membership CTA. Main navigation retains global membership access. Admin retains six modules and grouped tab routes.

Implementation: 44px minimum height target for standard buttons (not a complete WCAG audit); real indeterminate network progress, loading skeleton, busy state, dismissible messages, error indication, 60s sync countdown, pause on editing, reduced motion, finite scroll reveals and keyboard focus. Confirmation uses in-page native dialog styling, not window.confirm. Browser reload/close protection can still trigger browser-controlled warning. Duplicate event tile links consolidated to a single details action. Public and admin use shared CSS and server endpoints. No extra libraries.

Verification scope: source and simulated checks only until actual browser audit, contrast checks, screen-reader testing, integration tests and production deployment. Do not claim WCAG compliance.

## V16.8 implementation and cleanup
Navy page headers and animated AI core restored, with offscreen pause. Shared SVG actions use 44px targets, accessible names, keyboard/hover tooltips and focus restoration. Navigation/filter labels retained to avoid ambiguous icons. Research: https://www.nngroup.com/articles/icon-usability/ and https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide. 16 action mapping checks passed; actual browser and full WCAG verification pending. The Direct Google API dispatcher and media module do not depend on retired integrations. The removed legacy test read only the two Apps Script sources; the active direct core/transport tests are retained. Removed files:
- `AISA-V2-DEPLOYMENT.md`
- `RECRUITMENT-RELEASE.md`
- `integrations/gmail-relay/Code.gs`
- `integrations/google-apps-script/Code.gs`
- `schema.sql`
- `wrangler.toml.example`
- `tests/club-rules.mjs`
- `migrations/0001_initial_schema.sql`
- `migrations/0002_seed_data.sql`
- `migrations/0003_add_extended_attributes.sql`
- `migrations/0004_seed_official_content.sql`
- `migrations/0005_club_management.sql`
- `migrations/0006_recruitment_settings.sql`
- `migrations/0007_visual_details.sql`
No live data or production credentials changed.
