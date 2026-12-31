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

## Scope limitations

The current workflow deliberately audits pages that do not require live restaurant data or customer accounts. Public restaurant menus depend on Supabase records and are not included until a dedicated staging dataset and safe test credentials are available. Authenticated dashboards and restaurant-specific screens are also outside this browser suite until a staging account/data fixture can be used safely.

The checks use Chromium only; they do not replace Safari/WebKit testing or field testing on physical phones. After several comparable successful runs, review the scores and decide which stable checks should become blocking. Do not lower thresholds merely to silence a regression; investigate the report first.
