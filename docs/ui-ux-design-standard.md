# AISA UI/UX design standard

**Clarity first, consistency second, aesthetics third.**

This is the governing design principle for the AISA public website and administration workspace. Minimalism must never obscure meaning or functionality.

## 1. Clarity
- Primary actions, navigation, multi-step flows and confirmation dialogs use visible, meaningful English labels. Add a familiar icon only when it improves comprehension.
- Icon-only controls are reserved for familiar, compact contextual tools such as refresh, close, export and row actions. Distinct operations require distinct symbols, accessible names and keyboard-accessible tooltips where appropriate.
- Show explicit loading, validation, success and failure states. Never report a successful save until the backend confirms it.
- Existing ordinary edits auto-save after three seconds of inactivity. Publication, destructive actions, security changes and other consequential operations retain explicit confirmation under the autosave policy.
- Avoid redundant controls, ambiguous abbreviations, duplicated content and broken words in badges.

## 2. Consistency
- Use shared components and tokens across public pages and admin modules. The same action has the same meaning, icon, wording and behavior everywhere; different actions must be distinguishable.
- Maintain the existing navy-blue AISA identity and the official campus wording: UiTM Melaka Kampus Jasin.
- Align cards, fields and action groups; preserve responsive layouts and meaningful information hierarchy.
- Use English throughout the interface, feedback messages and email templates.

## 3. Aesthetics
- Use restrained decoration, typography, spacing and animation to support the task rather than compete with it.
- Preserve visible focus indicators, sufficient contrast, readable text, reduced-motion preferences and appropriate touch targets. Aim for WCAG 2.2 AA; do not claim compliance without testing.
- Prefer an understandable, accessible layout over a visually minimal but ambiguous interface.

## Acceptance gate
For each changed interface, verify the actual user task, labels and icons, keyboard navigation, focus management, validation, loading/error/success feedback, and responsive layout. Check the nine supported viewport widths (320, 375, 390, 430, 768, 1024, 1280, 1440, 1920 px). Review both public and administrative contexts, and distinguish source checks, mock browser checks and live production verification.

Related: [Adaptive action review](adaptive-action-review.md), [Auto-save policy](autosave-policy.md).
