# Foodly backup and recovery runbook

Status checked: 2027-01-01. Foodly has a hosted Supabase project and a configured read-only backup-metadata monitor. The encrypted PostgreSQL export workflow and its Backblaze B2 Object Lock preflight/postflight controls are merged into main and covered by mocked CI tests. No live B2 destination, credentials, encrypted upload, complete Auth/Storage recovery, or isolated restore drill has been verified.

## 1. Recovery objectives

Before production launch, the product owner must approve measurable Recovery Point Objective (RPO) and Recovery Time Objective (RTO).

For planning only, the initial MVP target is:
- RPO: no more than 24 hours of database changes lost.
- RTO: restore core ordering and manager access within one business day.

These are targets, not current guarantees. Actual results depend on the selected Supabase plan, database size, backup age, available project capacity, Storage object recovery, and the time needed to reconfigure services. Record measured values after a staging restore drill.

## 2. Backup coverage and provider requirements

### PostgreSQL

Supabase currently documents automatic daily database backups for Pro, Team, and Enterprise projects. The documented daily-backup retention is 7 days for Pro, 14 days for Team, and up to 30 days for Enterprise. Free projects do not receive automatic daily backups and must arrange regular exports and off-site storage themselves.

The product currently uses Supabase PostgreSQL. The application repository and versioned migrations are not a substitute for a database backup: they preserve code and schema history, not live customer/order/payment rows.

Production launch gate:
1. Confirm the actual Supabase plan and the backup retention shown in the Dashboard.
2. Confirm a recent completed backup exists.
3. If the project remains on Free, do not claim scheduled backup coverage. A separate secure export and off-site storage process must be configured before real customer data is accepted.
4. Decide whether Point-in-Time Recovery (PITR) is worth its additional recurring cost for the desired RPO. Do not enable a paid add-on without reviewing its current price and retention window.

Supabase documentation:
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery

### Storage objects and project configuration

Supabase-managed daily database backups do not contain the binary objects stored through Supabase Storage. Separately, the Supabase CLI `db dump` command excludes the managed `auth` and `storage` schemas, as well as schemas created by extensions, from its logical dump. Therefore Foodly's `roles.sql`, `schema.sql`, and `data.sql` do not contain Auth user rows, Storage metadata rows, or Storage object bytes. Deleted images or other uploaded files are not brought back merely by restoring a PostgreSQL logical export.

The following items require a separate inventory and recovery procedure:
- Supabase Storage objects and bucket metadata/configuration, including restaurant logos, covers, and food images. Neither Storage table rows nor the actual object bytes are included in this CLI dump.
- Managed `auth` and `storage` schema definitions, their table rows, and any custom policies or triggers attached to those schemas.
- Edge Functions and their deployment configuration.
- Auth users and identities, provider configuration, redirect URLs, JWT signing secrets, and API keys. None of the managed `auth` schema rows are included in `data.sql`.
- Realtime settings, webhooks, external integrations, Vault secrets, and other project settings.
- Custom database role passwords, which must be reset after a daily-backup restore if custom roles are used.

A restore-to-new-project operation copies database data but requires manual reconfiguration of several project services. Storage objects and settings, Edge Functions, Auth settings/API keys, Realtime settings, and integrations are not automatically recreated by that process.

Reference: https://supabase.com/docs/guides/platform/clone-project

## 3. Encrypted external daily PostgreSQL backup

The workflow at `.github/workflows/supabase-database-backup.yml` is designed for daily execution at 04:17 UTC and manual execution. Scheduled runs are disabled by default and execute only when the repository variable `FOODLY_BACKUP_ENABLED` is set to `true`; manual runs remain available for the first setup test. It exports the application-managed PostgreSQL roles, schema, and data with the Supabase CLI, creates a checksum manifest, packages the files, encrypts the archive client-side with age, uploads the encrypted object to an external S3-compatible bucket, and verifies both the remote object size and its effective Object Lock retention.

**Recommended destination: Backblaze B2 Cloud Storage.** It has an S3-compatible API and supports Object Lock with a default bucket-retention rule. The B2 account region is chosen at account creation and cannot later be changed; for this project, select **EU Central (Amsterdam)** before creating the account. Copy the exact endpoint and region shown in the bucket details. The account and any billing configuration should be managed by the project owner/parent or guardian, not by sharing account credentials in chat.

Pricing shown by Backblaze on December 31, 2026: the first 10 GB of storage is free; stored data above that starts at **$6.95 per TB per month**. Egress is free up to 3× the average monthly stored amount, with additional egress priced separately. This is a usage-based service, so review the current rate and usage alerts before activating it; do not assume storage remains free if the database and backup history exceed 10 GB.

**Activation status (2027-01-01):** the encrypted PostgreSQL export workflow is merged through PR #19, and bucket-level preflight plus per-object Compliance retention checks are merged through PR #22. PR #22 CI run `53010526301` passed. Live backup is **not active**: the private B2 bucket, approved Compliance retention duration, restricted application key, database connection URI, and age public recipient are not configured/verified here. Scheduled execution remains gated by `FOODLY_BACKUP_ENABLED`. A green code CI run is not proof that a live backup has been uploaded.

### Required configuration

Use the Supabase Dashboard **Connect** panel and copy the **Session pooler** connection string (Session mode, port 5432). GitHub-hosted runners are IPv4-only; Supabase recommends the shared Session pooler for this case. Percent-encode reserved characters in the database password before using the URI. Do not paste the connection URI into chat or source code.

Create one private B2 bucket dedicated to Foodly backups. Enable Object Lock and configure a **default COMPLIANCE retention period** only after the project owner has decided and reviewed the retention duration. Backblaze states that Object Lock cannot be disabled after it is enabled on a bucket; locked objects cannot be modified or deleted before their retention date. Do not guess the retention period or add a lifecycle deletion rule before the restore and data-retention policy have been reviewed.

Create a standard B2 application key restricted to that bucket and the file-name prefix `foodly/<PROJECT_REF>/database/`. The backup key needs these capabilities:

- `listAllBucketNames`, `listFiles`, `readFiles`, and `writeFiles` for the S3-compatible multipart/list/read/upload path.
- `readBucketRetentions` and `readFileRetentions` so the workflow can inspect the bucket default and verify each uploaded object.

Do **not** grant `deleteFiles`, `writeBucketRetentions`, `writeFileRetentions`, or `bypassGovernance`. B2 requires `listAllBucketNames` for S3 compatibility when an application key is bucket-restricted; because that permission can list bucket names in the account, keep the B2 account dedicated to Foodly and create no unrelated buckets in it. Configure Object Lock with a separate owner/admin session; the daily backup key can read retention state but cannot change it or delete objects.

Add these repository Actions secrets:

- `SUPABASE_DB_URL`: the Session pooler PostgreSQL connection URI.
- `SUPABASE_PROJECT_REF`: the existing 20-character project reference.
- `BACKUP_AGE_RECIPIENT`: the age public recipient, beginning with `age1`.
- `BACKUP_S3_ENDPOINT`: the exact HTTPS S3 endpoint shown in the B2 bucket details.
- `BACKUP_S3_REGION`: the B2 region code corresponding to that endpoint (do not substitute `auto`).
- `BACKUP_S3_BUCKET`: the private B2 bucket name.
- `BACKUP_S3_ACCESS_KEY_ID` and `BACKUP_S3_SECRET_ACCESS_KEY`: the restricted B2 application key ID and application key.

The workflow checks that the bucket has a default COMPLIANCE retention rule **before** it creates plaintext database exports. After upload, it checks that the individual object has COMPLIANCE mode and a future retention date. It fails closed if either check is missing or incorrect.

After a successful manual upload, set the repository variable `FOODLY_BACKUP_ENABLED=true` under **Settings → Secrets and variables → Actions → Variables** to activate the daily schedule. Keep this variable unset until the first real encrypted object has been uploaded, size-verified, and retention-verified.

### Encryption key custody

Generate the age identity on a trusted device with the age tools installed:

```bash
age-keygen -o foodly-backup-identity.txt
age-keygen -y foodly-backup-identity.txt
```

The first command creates the **private recovery identity**. The second prints its public recipient. Store the private identity offline in a secure place and keep a separate protected recovery copy. Put only the public recipient in `BACKUP_AGE_RECIPIENT`. Never upload or paste the private identity into GitHub, chat, source code, or workflow logs. If the private identity is lost, the encrypted backups cannot be decrypted.

### What the workflow does

1. Creates roles, schema, and data SQL exports using the documented `supabase db dump --remote` commands.
2. Captures command output rather than printing it, because the command may disclose connection target details.
3. Checks that all three export files are non-empty, writes SHA-256 checksums, and records a small manifest without connection credentials.
4. Creates a compressed archive and encrypts it locally on the ephemeral runner with the age public recipient.
5. Uploads only the encrypted `.age` file to a unique object key under `foodly/<project-ref>/database/`.
6. Checks that the remote object's content length matches the local encrypted file, then verifies that the uploaded object itself has COMPLIANCE mode and a future retention date. The temporary plaintext dump and archive are deleted when the job exits.

The job does not upload SQL dumps as GitHub artifacts or commit them to this public repository. It does not overwrite prior timestamped object keys and does not delete old backups. B2 Object Lock Compliance retention is checked on every run; the job's app key is deliberately unable to delete objects or change bucket/object retention.

### Coverage limitations and recovery gate

The Supabase CLI `db dump` command excludes Supabase-managed `auth` and `storage` schemas and schemas created by extensions. This applies to the logical schema and data exports: `data.sql` does not contain Auth user/identity rows or Storage metadata rows. The export therefore does not back up Auth password hashes, MFA factors, refresh tokens, Storage bucket metadata, or Storage object bytes. Custom policies/triggers attached to managed schemas, cron jobs, Vault secrets, Auth provider settings, JWT/API keys, Edge Functions, Realtime settings, and project configuration require separate handling. Treat the included application data as sensitive because it may contain customer contact details, order records, and other business data.

This is a sensitive PostgreSQL logical export component for user-defined schemas, not a complete project backup. Before Foodly accepts production customer data, the remaining work is to design and verify independent Auth recovery, Storage metadata/object backup, and project-configuration recovery, then restore the encrypted archive into an isolated staging project and validate schema, RLS, roles, representative application records, and application behavior. Auth continuity must be verified through its separate recovery procedure, not inferred from this dump. Never test restore against the live production project.

Official references:
- Supabase automated backups with GitHub Actions: https://supabase.com/docs/guides/deployment/ci/backups
- Supabase CLI backup and restore: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- Supabase PostgreSQL connection methods: https://supabase.com/docs/guides/database/connecting-to-postgres

## 4. Automated backup freshness monitor

The workflow at .github/workflows/supabase-backup-health.yml can be started manually from GitHub Actions. Its daily schedule is disabled because the current Foodly project is on the Free plan and does not have provider-managed daily backup records. Re-enable a schedule only after provider-managed daily backups are available.

It is deliberately read-only. It:
- Calls GET /v1/projects/{ref}/database/backups.
- Finds the newest record with status COMPLETED.
- Fails when no completed backup is listed or the newest completed backup is older than 36 hours.
- Reports the project region, backup timestamp/age, backup type, failed-record count, and PITR/WAL-G flags.
- Never downloads customer data, database dumps, Storage objects, or secrets.
- Does not create, delete, or restore backups.

The API endpoint requires the fine-grained Management API permission backups_read (under database:read).

### GitHub configuration

1. In Supabase, open **Account → Access Tokens** and create a **fine-grained** personal access token.
2. Scope it to the one Foodly Supabase project. Grant only **Database → Backups → Read only** (`backups_read`; the endpoint's OAuth scope is `database:read`). Set an expiry appropriate for the monitoring job and copy the token once.
3. In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `SUPABASE_ACCESS_TOKEN`: the scoped fine-grained token.
   - `SUPABASE_PROJECT_REF`: the 20-character project ref from the Supabase project URL/dashboard.
4. Open **Actions → Supabase backup health → Run workflow** and run it manually. A successful run must show a recent `COMPLETED` backup, its timestamp and age, and the explicit metadata-only disclaimer.
5. The workflow is manual-only. It is an optional monitor for provider-managed backups; it is not the independent encrypted export workflow described in section 3.

Do not paste the token into chat, GitHub issues, source files, workflow YAML, or logs. Do not use the Supabase service-role key, database password, or an unrestricted/legacy token. The monitor requires only read access to backup metadata.

If either secret is missing, the manually triggered workflow fails with an explicit configuration error. It does not report a green backup-health result without inspecting the project. A `403` usually indicates a missing token permission or insufficient project access; verify the fine-grained token scope. A missing/invalid project ref should be corrected from the project URL.

The 36-hour freshness threshold is an operational stale-backup alarm with a 12-hour grace beyond a nominal daily cycle; it is not a guarantee that the actual RPO is 36 hours or less. The provisional RPO target remains 24 hours, but daily snapshot timing and provider scheduling can affect the achieved recovery point. A tighter RPO requires evaluating PITR and validating it in a restore drill. Do not promise the target until that drill measures it. The checker uses each backup record's `inserted_at` field for freshness; the supplementary `physical_backup_data` date fields are reported as available/unavailable but are not required to validate a listed completed backup. If the API returns no `COMPLETED` records, the check fails with an explicit plan/export warning rather than reporting green.

API reference: https://supabase.com/docs/reference/api/v1-list-all-backups

### What the monitor does not prove

A successful API check proves only that Supabase reported a sufficiently recent completed backup record. It does not:
- Perform a restore or prove that a backup is internally restorable.
- Verify continuity of WAL archives or guarantee a precise PITR restore point.
- Back up or verify Storage object bytes.
- Verify Auth, Edge Functions, Realtime, webhook, email/SMS, or payment gateway configuration.
- Replace a human-reviewed restore drill.

The output explicitly states that it is a metadata check, not a restore test.

## 5. Retention and deletion policy

Until the operating jurisdiction and applicable accounting/privacy obligations are confirmed, Foodly must not run an automated purge of financial or operational ledgers.

| Data group | Temporary operational rule | Deletion condition |
| --- | --- | --- |
| Orders, order status events, inventory transactions | Preserve the business record and its audit trail | No automatic purge until legal retention policy is approved |
| Subscription payments, invoices, refunds, payment audit | Preserve append-only financial history | No automatic purge until accounting/legal retention is approved |
| Security and administrative audit events | Preserve evidence of sensitive actions | Purge only under an approved retention schedule |
| Deleted staff records and soft-deleted operational items | Keep the existing 30-day restore window where applicable | Hard-delete only after that window and after dependency checks |
| Customer contact data | Collect the minimum needed; restrict access by role | Retain only while needed for the documented operational purpose or legal requirement |
| Storage objects | Keep object ownership/path linked to the restaurant; track deletions | Delete only through an audited process coordinated with database records |
| Provider backups | Follow the selected Supabase plan's available retention window | Provider-managed according to plan and project lifecycle |

Do not copy production personal data into local development or public CI fixtures. Use synthetic or anonymized data for restore drills. Ensure a deletion request is reconciled across active rows, Storage objects, audit requirements, and retained backups; an old provider backup may contain records that have since been deleted from the live project.

## 6. Restore procedure

### Before starting

1. Open an incident record. Record the incident identifier, discovery time, suspected data-loss start, decision owner, and affected services.
2. Pause risky writes or scheduled jobs if doing so is safe. Do not delete or overwrite the source project.
3. Select a recovery point that is before the corruption/deletion event.
4. Confirm that the target is a separate temporary/staging Supabase project in the intended region.
5. Confirm who is authorized to approve restoration and cutover. A restore can replace data and must never be started merely as a routine health check.

### Restore into a separate project

Preferred approach: use Supabase's restore-to-new-project flow when the source project/plan supports it, or use the provider's documented backup restore process to create an isolated recovery target. The restore-to-new-project feature currently requires a paid plan and physical backups; verify availability in the Dashboard at the time of the incident.

Do not point a production application at the recovery project until the validation checklist below passes and the responsible owner explicitly approves cutover.

For an external age-encrypted logical archive, first decrypt it on a trusted recovery device using the private identity kept offline, then inspect and verify the contents before any restore:

```bash
age --decrypt --identity foodly-backup-identity.txt --output foodly-postgres.tar.gz backup.tar.gz.age
mkdir restore-inspection
 tar -xzf foodly-postgres.tar.gz -C restore-inspection
(cd restore-inspection && sha256sum --check SHA256SUMS)
```

The decrypted SQL files contain sensitive application data. Keep them on an encrypted trusted device, do not upload them to GitHub, and do not restore them into the live project as a test.

**Important side-effect warning:** Supabase's restore-to-new-project operation is a binary restore. Enabled extensions that perform external operations (for example `pg_net`, `pg_cron`, or wrappers) can start running as soon as restoration finishes, and the clone flow does not provide a pre-restore pause/exclusion step for these jobs. Before a drill, inventory such jobs and triggers, keep real SMS/payment/webhook credentials out of the recovery environment until review is complete, and ensure the target cannot contact production systems. If external side effects cannot be made safe, use a reviewed logical-restore procedure that lets the operator inspect/remove those definitions first; account separately for secrets and encryption-root-key material that a logical dump may not include.

For PITR, select the recovery timestamp in the provider's supported restore workflow. Review the PITR add-on status and retention window first. Do not issue a destructive restore request against the live project as an experiment.

### Validation checklist

- [ ] Record the source backup/recovery timestamp and the target project reference in the incident record.
- [ ] Confirm all expected migrations/schema objects exist and no migration is unexpectedly missing.
- [ ] Compare aggregate counts for restaurants, memberships, tables, menu items, orders, delivered orders, subscriptions, payments, refunds, and inventory transactions against known reference metrics.
- [ ] Run database security tests and verify RLS tenant isolation between at least two synthetic/test restaurants.
- [ ] Verify role behavior: manager, cashier, and station worker; confirm station access remains scoped to its own station.
- [ ] Test Auth sign-in with a controlled test account; review custom DB roles and reset any custom-role passwords that were not carried by the backup.
- [ ] Re-deploy and verify Edge Functions; reapply Auth provider/redirect, Realtime, webhook, and integration settings from the approved configuration inventory.
- [ ] Restore Storage objects through the separate object-backup process; compare object counts and checksums where a manifest exists.
- [ ] Test representative public menu images and private object access rules.
- [ ] Verify SMS/payment providers in sandbox or with non-customer test credentials before reopening production traffic.
- [ ] Record validation outcomes, measured RPO/RTO, missing items, and approval for cutover.

Supabase references:
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/platform/clone-project
- https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore

## 7. Recovery audit record

For every restore, record:
- Incident ID and reason.
- Approver and operator.
- Source project identifier and target project identifier.
- Recovery source (daily backup or PITR) and exact timestamp.
- Restore start/end timestamps.
- Measured RPO and RTO.
- Migration, RLS, Auth, Storage, Edge Function, and integration validation results.
- Missing or reconciled records.
- Secret/key rotation performed, when applicable.
- Cutover approval and time.
- Follow-up actions and owner.

Never paste API tokens, database URLs, customer records, backup downloads, or raw production exports into the audit note or GitHub.

## 8. Current implementation boundary

The repository contains the provider-backup metadata checker, the encrypted external PostgreSQL export workflow and archive tests. The hosted Supabase project and read-only metadata-monitor secrets are configured. The independent database export still requires its Session pooler URI, age key pair, and external S3-compatible bucket credentials. Auth user data, Storage metadata/object bytes, custom managed-schema policies/triggers, project/Auth provider settings, and a completed isolated restore drill remain release gates. The included application data must be protected as production customer and business information. These gates are not implied by green CI.


### Free-plan logical export procedure (manual fallback)

Supabase documents manual CLI exports for Free projects. The current CLI guide requires Supabase CLI and Docker, plus the database connection string from the Dashboard's **Connect** panel. Keep that connection string in a local environment variable or password manager; never paste it into chat, a GitHub issue, a source file, or terminal output.

Run the three documented exports from a trusted computer with Docker installed:

```bash
supabase db dump --remote="$SUPABASE_DB_URL" -f roles.sql --role-only
supabase db dump --remote="$SUPABASE_DB_URL" -f schema.sql
supabase db dump --remote="$SUPABASE_DB_URL" -f data.sql --use-copy --data-only
```

These files contain database structure, application data, and role definitions. They are sensitive and must be encrypted before being moved or stored outside the trusted computer. The Foodly GitHub repository is public: **never commit raw SQL dumps or upload unencrypted dumps as Actions artifacts**.

Coverage limitation: Supabase CLI `db dump` excludes managed `auth` and `storage` schemas and extension-created schemas from both schema and data exports. Consequently, `data.sql` does not contain Auth user/identity rows or Storage metadata rows. Storage object bytes, managed-schema custom policies/triggers, project settings, Edge Functions, and integration secrets need separately designed and tested procedures. If Supabase Vault is used, its secrets need a separate export; any plaintext export must be protected. The included application data can still contain personal and financial/operational business information.

Do not treat these manual SQL files as a complete Foodly recovery plan. Before production data is accepted, configure encrypted off-site storage, define a separate Storage object backup, document Auth recovery, and complete an isolated restore drill. The CLI commands above are the provider-documented starting point for the database portion only.

References:
- https://supabase.com/kb/faqs/platform/free-plan-backups
- https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- https://supabase.com/docs/reference/cli/supabase-config
