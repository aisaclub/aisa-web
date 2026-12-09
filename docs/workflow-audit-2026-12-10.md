# AISA workflow audit — 10 December 2026
Source review of membership, settings, organisation, activities and communication; not a live acceptance test.

## Implemented in this change
- Admin Settings > Google integration > Open spreadsheet. URL derived from the authenticated deployment's configured spreadsheet ID, not embedded in public content. Google account permissions still apply. Opens a new tab with noopener/noreferrer.
- Shared icon mapping and browser assertion at all nine test widths.

## Remaining priorities
- P0: Committee assignment: current schema reads only first 15 columns, ignoring spreadsheet member_id and private student_id. Replace manual editor with member lookup, role selection, optional photo; validate active membership and prevent duplicate appointments and exclusive-role conflicts. Preserve existing appointments without inventing memberships. Define historical session visibility and archive rules. Do not expose student IDs publicly.
- P0: Production integration and ID migration acceptance: verify existing member access, old activity URL compatibility, counters after deletion and concurrent writes, direct spreadsheet edit permissions and readback. Preview deliberately cannot access live data.
- P1: Academic session: settings entry exists in sheet but is not in the current Settings whitelist or editor. Make session explicit and validate rollover without rewriting history.
- P1: Activity lifecycle: distinguish actual completion, cancellation, postponement, external registration and internal registration; protect registered participants and notify them if events change. Current state is derived from date/capacity alone.
- P1: Participant management: current admin view lists registrations without cancellation/attendance management; define whether these features are in scope, do not introduce certificates or OTP.
- P1: Communications: review private template boundaries, ambiguous send outcomes and queue recovery. Current recipient confirmation and rate limits exist; test actual delivery only with authorised test addresses.
- P1: Advisor official profile URL is in sheet but not read by schema; verify titles/research areas and image loading before publishing.
- P1: Admin authentication is shared password; evaluate named operator accounts if more than one person administers records. Current audit actor is generic Committee. Decide authority levels, backup/recovery and retention.
- P2: Accessibility: complete keyboard, screen reader, contrast, zoom and touch tooltip audits; icon-only buttons need meaningful accessible names. Browser smoke checks are not WCAG certification.
- P2: Content/data: consistent English wording, validate references, protect formulas/counters, establish controlled manual spreadsheet edits, archive old sessions and confirm attendance counts.

Do not claim full production readiness until actual verification is completed.
