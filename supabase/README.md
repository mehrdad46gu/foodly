# Supabase project setup

Foodly keeps its SQL schema in version-controlled migrations. Do not edit a shared or production database manually without a matching migration.

## Local development

Requirements:
- Docker Desktop or a compatible Docker Engine
- Supabase CLI v2
- Node.js version from the repository .nvmrc

Commands from the repository root:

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

The identity schema and server-side flows are in the repository. The hosted Supabase project has not yet been provisioned or connected. Restaurant manager provisioning must be called only after the subscription payment is verified by the server in Stage 4.


## Trusted-device policy

A browser without a valid trusted-device cookie must verify its phone with SMS OTP on first sign-in. It does not need a password for that first device verification. After successful verification, the server issues an HttpOnly cookie containing a random opaque token. The database stores only its HMAC using DEVICE_TOKEN_SECRET. Later logins from the trusted browser require the account password. Each account can trust at most five devices; revoking a device also revokes all sessions associated with it.
