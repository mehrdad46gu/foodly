# Test strategy

Automated quality checks are split by responsibility:

- `npm run test:backup`: backup health monitor unit tests.
- `npm run test:mobile-layout`: resource classification, browser measurement accounting, viewport metadata, horizontal overflow, and resource-budget unit tests.
- `npm run test:staging-responsive`: public-only or authenticated route coverage, Persian RTL assertions, overflow detection, staging-origin validation, and authenticated-session safeguards.
- `npm run test:staging-fixture`: guards for the synthetic-only SQL fixture, disabled automatic seeding, the explicit non-production migration target, and the Render Staging Blueprint.
- The manual-only `Foodly staging responsive checks` workflow checks a configured staging menu at five mobile widths; optional manager, cashier and station sessions extend role coverage.
- The manual-only `Foodly Staging database setup` workflow applies migrations and an optional synthetic fixture only when dispatched from the dedicated `staging` branch, with a production-project-ref equality guard.
- GitHub Actions runs a production-browser mobile check on `/` and `/login` at 320, 360, 375, 390, and 430 CSS-pixel widths. It verifies document fit and same-origin transfer budgets in Chromium.

Minimum future coverage:
- Restaurant-to-restaurant data isolation and RLS
- Role and permission boundaries
- Subscription payment verification and idempotency
- Table QR binding and reservation checks
- Order numbering, duplicate submission prevention, and state transitions
- Inventory concurrency and compensating transactions
- RTL and responsive rendering for public menus and authenticated staff workflows at multiple screen sizes

A feature is not considered complete merely because its page renders. The always-on CI browser suite covers the public introduction and manager login. The separate staging workflow is designed to cover real public menus and authenticated manager/cashier/station routes when dedicated staging accounts and valid session states are configured. Neither suite replaces Safari/WebKit or physical-phone testing.


The Staging database fixture is also exercised in the database CI job against the ephemeral local Supabase stack only. CI inserts one synthetic Auth user with no confirmed phone, applies `supabase/seed/staging.sql`, and asserts the resulting synthetic restaurant, active test subscription, seven open days, menu items, table, and QR. The hosted Staging workflow is manual-only and requires a distinct project ref; it is not called by CI.
