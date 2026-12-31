# Test strategy

Automated quality checks are split by responsibility:

- `npm run test:backup`: backup health monitor unit tests.
- `npm run test:mobile-layout`: resource classification, browser measurement accounting, viewport metadata, horizontal overflow, and resource-budget unit tests.
- GitHub Actions runs a production-browser mobile check on `/` and `/login` at 320, 360, 375, 390, and 430 CSS-pixel widths. It verifies document fit and same-origin transfer budgets in Chromium.

Minimum future coverage:
- Restaurant-to-restaurant data isolation and RLS
- Role and permission boundaries
- Subscription payment verification and idempotency
- Table QR binding and reservation checks
- Order numbering, duplicate submission prevention, and state transitions
- Inventory concurrency and compensating transactions
- RTL and responsive rendering for public menus and authenticated staff workflows at multiple screen sizes

A feature is not considered complete merely because its page renders. The current mobile browser suite covers only the public introduction and manager login; it does not claim coverage of live restaurant menus, authenticated dashboards, Safari/WebKit, or physical phones.
