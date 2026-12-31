# Staging responsive and operational browser checks

This workflow checks the real Foodly public menu and authenticated operational pages against a dedicated staging deployment. It is manual-only and read-only. It does not run against production.

## Coverage

All configured routes are checked at 320, 360, 375, 390, and 430 CSS-pixel widths with Chromium mobile emulation, touch enabled, device scale factor 2, and reduced motion.

- Public menu: one configured public menu path.
- Manager: overview, menu, tables/QR, orders, inventory, reports, settings, staff, reviews, official announcements, and devices.
- Cashier (optional): overview, menu, tables/QR, orders, inventory, reports, settings, and devices.
- Station worker (optional): overview, station queue, and devices.

Each page must return HTTP 200, remain on the expected route (no login or permission redirect), retain Persian RTL metadata, expose a visible main landmark and level-one heading, avoid document-level horizontal overflow, and produce no uncaught browser errors or same-origin 5xx responses.

The suite is read-only. It never submits forms, clicks mutation buttons, creates orders, or changes menu/table/staff data. It does not assert that a page has data; staging fixtures should contain representative categories, menu items, tables, orders, inventory and reports so visual states are useful.

## Required staging setup

An adult project owner should provision a separate staging deployment and synthetic test data. Never use a real customer account or production data.

Configure these GitHub repository settings:

| Setting | Type | Purpose |
|---|---|---|
| `FOODLY_STAGING_BASE_URL` | Actions secret | HTTPS origin of the staging app, without path/query |
| `FOODLY_STAGING_PUBLIC_MENU_PATH` | Actions variable | Public path such as `/menu/foodly-visual-test` |
| `FOODLY_STAGING_MANAGER_STORAGE_STATE_B64` | Actions secret | Base64-encoded Playwright storage state for a dedicated staging manager |
| `FOODLY_STAGING_CASHIER_STORAGE_STATE_B64` | Actions secret (optional) | Dedicated staging cashier session |
| `FOODLY_STAGING_STATION_STORAGE_STATE_B64` | Actions secret (optional) | Dedicated staging station-worker session |

The manager session is required. Cashier and station sessions are optional; their route suites run only when the matching secret is configured.

## Preparing authenticated sessions

Foodly requires a trusted device and a valid active session. Do not weaken OTP, device trust, session checks, RLS, or authorization for browser testing.

1. Create dedicated staging-only manager, cashier, and station users through the normal Foodly onboarding process. Use synthetic names and records.
2. Complete the normal one-time device verification for each test account in a trusted browser. This may require the configured OTP channel; no OTP is automated or bypassed by this workflow.
3. While signed in to the staging origin, export Playwright storage state from that browser. Encode the JSON file as base64 and store it directly as the corresponding GitHub Actions secret. Do not paste it into chat, commit it, or print it in logs.
4. Keep test accounts restricted to the staging restaurant and synthetic data. Revoke the sessions and rotate the secrets after use or if exposure is suspected.

A storage state contains authentication cookies and must be treated as a password. The test runner validates that cookies and local-storage origins belong to the configured staging host. It never logs or uploads the state.

## Running

Open GitHub Actions → **Foodly staging responsive checks** → **Run workflow**. The workflow is manual-only. If required settings are absent or a session has expired, the run fails with a configuration or authentication/navigation assertion; it does not silently report a successful visual test.

## Limits

This is a Chromium lab test, not a substitute for Safari/WebKit or physical-phone checks. It validates layout, route availability and basic runtime health, not every business action. Order creation, table mutation, inventory changes, staff changes, printing and SMS are deliberately excluded. Keep those as separate controlled acceptance tests.
