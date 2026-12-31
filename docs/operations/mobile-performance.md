# Mobile performance baseline

Foodly's CI audits the production build and checks layout/resource limits in a real Chromium browser.

## Automated browser checks

The workflow starts the production build and checks the public introduction and manager login routes at five viewport widths:

- 320 × 740
- 360 × 800
- 375 × 812
- 390 × 844
- 430 × 932

Each run uses a fresh mobile browser context, device scale factor 2, and reduced motion. The checks fail when the document is wider than the viewport by more than one CSS pixel, mobile viewport metadata is missing/incorrect, a same-origin route does not return HTTP 200, or an uncaught page error occurs.

Playwright is installed into the GitHub runner's temporary directory and is not added to Foodly's production or development dependencies.

## Per-page resource budgets

The check measures navigation transfer size plus same-origin resource transfer sizes. When a browser reports no transfer size for an entry, encoded body size is used as a fallback. These are conservative CI guardrails, not a promise about every visitor's exact network usage.

| Metric | Maximum |
|---|---:|
| Total observed same-origin transfer | 1,800,000 bytes |
| HTML document | 350,000 bytes |
| JavaScript | 900,000 bytes |
| CSS | 350,000 bytes |
| Images and SVG icons | 500,000 bytes |
| Fonts | 250,000 bytes |
| Requests including document | 60 |

The unit tests for resource classification, byte accounting, viewport checks, overflow detection, and budget failures run with `npm run test:mobile-layout`.

## First measured baseline

The first successful Chromium resource-budget run for PR #25 (GitHub Actions run 53028168653, 2026-12-31) measured these same-origin resources on the production build. The values were consistent across all five viewport widths.

| Route | Total observed | JavaScript | CSS | Images | Fonts | Requests |
|---|---:|---:|---:|---:|---:|---:|
| / | 168.8 KiB | 140.5 KiB | 14.3 KiB | 0.0 KiB | 0.0 KiB | 12 |
| /login | 167.5 KiB | 140.5 KiB | 14.3 KiB | 0.0 KiB | 0.0 KiB | 14 |

These are measured same-origin browser entries only (navigation document plus same-origin subresources); they are not a complete network-traffic or cross-origin third-party measurement. The zero image/font values describe only these two tested routes and must not be generalized to restaurant menus or other pages.

The PR #25 checks passed, and the post-merge main CI run 53028612852 also passed, including lint, typecheck, production build, Chromium viewport/resource checks, Lighthouse collection, database migration reset, and PostgreSQL security tests. Lighthouse reports are retained as the foodly-mobile-lighthouse-results artifact; numeric Lighthouse category scores have not yet been transcribed into this document.

## Lighthouse profile

- Routes: `/` (public introduction) and `/login` (manager sign-in).
- Profile: mobile emulation, 390 × 844 CSS-pixel viewport, device scale factor 2.
- Repetitions: three Lighthouse runs per route.
- Reports: saved as the `foodly-mobile-lighthouse-results` GitHub Actions artifact. The workflow does not upload reports to temporary public storage.
- Initial thresholds: Performance 0.60, Accessibility 0.90, Best Practices 0.90, and SEO 0.90. These are warnings, not blocking gates, until a stable baseline has been observed.

## Reading the results

Open the relevant GitHub Actions run and download the Lighthouse artifact. Compare the same route and mobile profile across runs. Pay particular attention to:

- Largest Contentful Paint (LCP)
- Cumulative Layout Shift (CLS)
- Interaction to Next Paint (INP) lab proxy / Total Blocking Time (TBT)
- Accessibility findings and tap-target issues
- Total transferred bytes and image/font payload

Lighthouse and the viewport checks are lab measurements on a hosted runner. They do not measure a physical phone, real customer traffic, or actual mobile carrier conditions.

## Staging menu and dashboard checks

A separate manual-only workflow, documented in `docs/operations/staging-responsive-testing.md`, is provided for a dedicated staging deployment. It checks the public restaurant menu and manager dashboard routes, with optional cashier and station-worker sessions, at the same five mobile widths. It is read-only and does not submit forms or mutate restaurant data.

The workflow requires synthetic staging data and valid Playwright storage states from dedicated accounts that have completed Foodly's normal trusted-device verification. It deliberately does not bypass OTP, device trust, session validation, RLS, or role checks. Session states are authentication secrets: store them only as GitHub Actions secrets, never in the repository or chat, and rotate/revoke them after use.

The staging workflow has not yet been executed because the repository does not currently have a configured staging origin, synthetic test restaurant, or dedicated authenticated test sessions. Until those are provisioned, the new harness is unit-tested but real menu/dashboard visual coverage remains pending.

The checks use Chromium only; they do not replace Safari/WebKit testing or field testing on physical phones. After several comparable successful runs, review the scores and decide which stable checks should become blocking. Do not lower thresholds merely to silence a regression; investigate the report first.
