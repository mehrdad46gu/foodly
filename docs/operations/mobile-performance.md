# Mobile performance baseline

Foodly's CI audits the production build with Lighthouse using a repeatable mobile profile.

## Scope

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

Lighthouse in CI is a lab measurement on a hosted runner. It is not a measurement from a physical phone or real customer traffic, and it does not replace field Core Web Vitals.

## Scope limitations

The current workflow deliberately audits pages that do not require live restaurant data or customer accounts. Public restaurant menus depend on Supabase records and are not included until a dedicated staging dataset and safe test credentials are available.

After several comparable successful runs, review the scores and decide which stable checks should become blocking. Do not lower thresholds merely to silence a regression; investigate the report first.
