# Supabase project setup

Foodly keeps its SQL schema in version-controlled migrations. Do not edit a shared or production database manually without a matching migration.

## Local development

Requirements:
- Docker Desktop or a compatible Docker Engine
- Supabase CLI v3
- Node.js version from the repository .nvmrc

Commands from the repository root (the local Postgres host port is 55432 in `supabase/config.toml`):

```bash
supabase start
supabase status
supabase db reset --local --no-seed
supabase test db --local
```

The local Supabase stack uses synthetic data only. The identity migration and pgTAP security tests are also executed by GitHub Actions.

## Hosted Supabase project

Create a Supabase project for Foodly, then set the following values in the deployment platform's secret/environment settings:

- NEXT_PUBLIC_SUPABASE_URL — public project URL
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY — publishable client key
- SUPABASE_SERVICE_ROLE_KEY — server-only service role secret
- AUTH_RATE_LIMIT_SECRET — random server-only secret, at least 32 characters
- DEVICE_TOKEN_SECRET — random server-only secret, at least 32 characters

Never commit .env.local or any real credential. Never expose SUPABASE_SERVICE_ROLE_KEY or AUTH_RATE_LIMIT_SECRET with a NEXT_PUBLIC_ prefix.

## Phone authentication and SMS

The login, recovery and staff invitation flows use Supabase Auth phone OTP. Before enabling production account creation:
1. Enable Phone authentication in Supabase Auth.
2. Configure an SMS provider and an approved sender.
3. Set safe OTP expiry and resend-rate limits.
4. Test delivery, code verification and abuse limits with controlled test numbers.
5. Confirm the selected provider can deliver reliably to Iranian mobile networks.

The final provider and sender-ID choice is still an external integration decision. Do not assume that a hosted SMS integration is operational merely because the application code is present.

## Migration policy

- Keep every schema change in a dated SQL file under migrations/.
- Add a new corrective migration instead of editing a migration after it has been applied to a shared database.
- Test from a clean database using supabase db reset --local --no-seed.
- Run the pgTAP suite using supabase test db --local.
- Review RLS for every new public table before using it from the application.
- Use only synthetic identities and restaurant records in local seed/test data.

## Stage 3 boundary

The identity, menu, QR and order schemas are versioned in this repository. A separate hosted project named `foodly-staging` is provisioned and healthy, but it currently has no migrations or application tables applied. The older `foodly` project is not the staging target and must not be modified by the staging workflow. Restaurant manager provisioning must be called only after the subscription payment is verified by the server in Stage 4.


## Hosted Staging database setup

The guarded workflow is `.github/workflows/staging-database-setup.yml`. It runs only from the `staging` branch and refuses to run if the configured Staging project ref matches the existing production project ref.

Before running it, configure these repository settings privately:
- Repository variable `FOODLY_STAGING_PROJECT_REF` = the project ref for `foodly-staging`.
- Repository secret `FOODLY_STAGING_DB_PASSWORD` = that project's database password.
- Repository secret `FOODLY_STAGING_SUPABASE_ACCESS_TOKEN` = a dedicated Supabase access token.
- Keep the existing `SUPABASE_PROJECT_REF` secret so the production-target guard can compare project refs.

Never paste access tokens, database passwords, or service-role keys into chat or commit them. First run the workflow with `seed_fixture: skip` to apply the version-controlled migrations. To enable the synthetic fixture later, create the test-only Auth user `foodly-staging-owner@example.com` in the Staging Auth dashboard; do not add a real phone number or mark a phone verified. Then run the workflow with `seed_fixture: apply`. The fixture contains fake menu items, one synthetic table and a deterministic test QR token only.


## Trusted-device policy

A browser without a valid trusted-device cookie must verify its phone with SMS OTP on first sign-in. It does not need a password for that first device verification. After successful verification, the server issues an HttpOnly cookie containing a random opaque token. The database stores only its HMAC using DEVICE_TOKEN_SECRET. Later logins from the trusted browser require the account password. Each account can trust at most five devices; revoking a device also revokes all sessions associated with it.


## Stage 4: subscriptions and ZarinPal

The subscription schema and server-side payment orchestration are stored in migrations. The application stores all plan and invoice amounts in Toman and converts the server-computed amount to Rial for ZarinPal. Browser form values never determine the payable amount.

Configure these server-only variables in the deployment platform:
- ZARINPAL_MERCHANT_ID — the merchant UUID supplied to the legal merchant account
- ZARINPAL_ENV — sandbox or production
- FOODLY_OWNER_USER_ID — the UUID of the single central Foodly owner account

Never use a NEXT_PUBLIC_ prefix for these values. Do not commit credentials.

Before production:
1. Provision the hosted Supabase project and apply migrations in order.
2. Configure and test Supabase Phone Auth with an approved SMS provider.
3. Configure the ZarinPal merchant environment and verify the current API endpoints and currency unit against the merchant dashboard documentation.
4. Test successful, cancelled, failed, duplicate-callback and ambiguous-verification cases in the sandbox.
5. Connect a scheduled worker to claim subscription reminder jobs and send the approved fixed SMS templates.
6. Schedule purge of failed payment attempts older than 30 days.
7. Confirm legal merchant ownership and operating eligibility before enabling live charges.

A network timeout during gateway verification is not treated as a successful payment. The payment enters review_required and no subscription is activated until the server can verify it.

Refund approval immediately revokes the subscription; the actual full refund must be performed and confirmed with the payment provider before the refund request is marked completed.

The subscription reminder queue records the exact three-day and one-hour target times. A scheduled worker and SMS provider are still required for actual delivery.