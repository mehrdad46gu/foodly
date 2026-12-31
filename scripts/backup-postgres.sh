#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

fail() {
  printf '::error::%s\n' "$1" >&2
  exit 1
}

if [[ -z "$SUPABASE_DB_URL" ]]; then fail "Missing required GitHub Actions secret: SUPABASE_DB_URL"; fi
if [[ -z "$SUPABASE_PROJECT_REF" ]]; then fail "Missing required GitHub Actions secret: SUPABASE_PROJECT_REF"; fi
if [[ -z "$BACKUP_AGE_RECIPIENT" ]]; then fail "Missing required GitHub Actions secret: BACKUP_AGE_RECIPIENT"; fi
if [[ -z "$BACKUP_S3_ENDPOINT" ]]; then fail "Missing required GitHub Actions secret: BACKUP_S3_ENDPOINT"; fi
if [[ -z "$BACKUP_S3_REGION" ]]; then fail "Missing required GitHub Actions secret: BACKUP_S3_REGION"; fi
if [[ -z "$BACKUP_S3_BUCKET" ]]; then fail "Missing required GitHub Actions secret: BACKUP_S3_BUCKET"; fi
if [[ -z "$BACKUP_S3_ACCESS_KEY_ID" ]]; then fail "Missing required GitHub Actions secret: BACKUP_S3_ACCESS_KEY_ID"; fi
if [[ -z "$BACKUP_S3_SECRET_ACCESS_KEY" ]]; then fail "Missing required GitHub Actions secret: BACKUP_S3_SECRET_ACCESS_KEY"; fi

[[ "$SUPABASE_PROJECT_REF" =~ ^[a-z0-9]{20}$ ]] ||
  fail "SUPABASE_PROJECT_REF must be the 20-character Supabase project reference."

[[ "$SUPABASE_DB_URL" =~ ^postgres(ql)?:// ]] ||
  fail "SUPABASE_DB_URL must be a PostgreSQL connection URI copied from Supabase Connect."

[[ "$BACKUP_AGE_RECIPIENT" =~ ^age1[0-9a-z]+$ ]] ||
  fail "BACKUP_AGE_RECIPIENT must be an age public recipient beginning with age1."

[[ "$BACKUP_S3_ENDPOINT" =~ ^https:// ]] ||
  fail "BACKUP_S3_ENDPOINT must use HTTPS."

[[ "$BACKUP_S3_BUCKET" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ ]] ||
  fail "BACKUP_S3_BUCKET is not a valid S3-compatible bucket name."

command -v supabase >/dev/null 2>&1 || fail "Supabase CLI is not installed."
command -v age >/dev/null 2>&1 || fail "age encryption tool is not installed."
command -v aws >/dev/null 2>&1 || fail "AWS CLI is not installed."
command -v sha256sum >/dev/null 2>&1 || fail "sha256sum is not installed."
command -v jq >/dev/null 2>&1 || fail "jq is not installed."
command -v date >/dev/null 2>&1 || fail "date is not installed."

WORK_DIR="$(mktemp -d "$PWD/.foodly-backup.XXXXXX")"
cleanup() {
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT

export AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID"
export AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY"
export AWS_DEFAULT_REGION="$BACKUP_S3_REGION"
export AWS_EC2_METADATA_DISABLED=true
export AWS_PAGER=""

# Fail before creating plaintext exports unless the remote bucket has a
# default COMPLIANCE retention rule. The upload key itself must not be able
# to modify bucket retention or delete objects.
if ! aws s3api get-object-lock-configuration \
  --bucket "$BACKUP_S3_BUCKET" \
  --endpoint-url "$BACKUP_S3_ENDPOINT" \
  --region "$BACKUP_S3_REGION" \
  --output json >"$WORK_DIR/bucket-lock.json" 2>"$WORK_DIR/bucket-lock.stderr.log"; then
  fail "Could not read the backup bucket Object Lock configuration. The bucket must have Object Lock enabled and the app key needs readBucketRetentions."
fi

if ! jq -e '
  .ObjectLockEnabled == "Enabled" and
  .Rule.DefaultRetention.Mode == "COMPLIANCE" and
  ((.Rule.DefaultRetention.Days // 0) > 0 or (.Rule.DefaultRetention.Years // 0) > 0)
' "$WORK_DIR/bucket-lock.json" >/dev/null; then
  fail "The backup bucket must enforce a positive default retention period in COMPLIANCE mode before any database export is created."
fi

default_retention_mode="$(jq -r '.Rule.DefaultRetention.Mode' "$WORK_DIR/bucket-lock.json")"
default_retention_days="$(jq -r '.Rule.DefaultRetention.Days // empty' "$WORK_DIR/bucket-lock.json")"
default_retention_years="$(jq -r '.Rule.DefaultRetention.Years // empty' "$WORK_DIR/bucket-lock.json")"
if [[ -n "$default_retention_days" ]]; then
  default_retention_label="$default_retention_days days"
else
  default_retention_label="$default_retention_years years"
fi

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
commit_sha="$GITHUB_SHA"
short_sha="$(printf '%s' "$commit_sha" | cut -c1-12)"
run_id="$GITHUB_RUN_ID"
run_attempt="$GITHUB_RUN_ATTEMPT"
run_label="$run_id-$run_attempt-$short_sha"
archive_name="foodly-postgres-$timestamp-$run_label.tar.gz"
encrypted_name="$archive_name.age"
archive_path="$WORK_DIR/$archive_name"
encrypted_path="$WORK_DIR/$encrypted_name"

run_dump() {
  label="$1"
  output_file="$2"
  shift 2

  # Supabase CLI may print the connection target. Capture all output so the
  # database URI can never be copied into public Actions logs.
  if ! supabase db dump --remote="$SUPABASE_DB_URL" -f "$output_file" "$@" \
    >"$WORK_DIR/$label.stdout.log" 2>"$WORK_DIR/$label.stderr.log"; then
    fail "Supabase database export failed while creating $label.sql. Check the DB URL, Session pooler settings, and database password; CLI output was suppressed to protect connection details."
  fi

  [[ -s "$output_file" ]] ||
    fail "Supabase CLI returned an empty $label.sql export."
}

run_dump "roles" "$WORK_DIR/roles.sql" --role-only
run_dump "schema" "$WORK_DIR/schema.sql"
run_dump "data" "$WORK_DIR/data.sql" --use-copy --data-only

(
  cd "$WORK_DIR"
  sha256sum roles.sql schema.sql data.sql > SHA256SUMS
)

cat > "$WORK_DIR/manifest.json" <<EOF
{
  "format_version": 1,
  "created_at_utc": "$timestamp",
  "repository": "$GITHUB_REPOSITORY",
  "supabase_project_ref": "$SUPABASE_PROJECT_REF",
  "git_commit": "$commit_sha",
  "workflow_run_id": "$run_id",
  "database_exports": ["roles.sql", "schema.sql", "data.sql"],
  "checksums": "SHA256SUMS",
  "encryption": "age",
  "bucket_object_lock_mode": "$default_retention_mode",
  "bucket_default_retention": "$default_retention_label",
  "coverage": "PostgreSQL role definitions plus user-defined schemas and their data. Supabase CLI excludes managed auth and storage schemas and extension-created schemas from db dump. Storage object bytes, Auth users, managed schema definitions, Vault secrets, and project settings are not included.",
  "sensitive_data": "The archive can contain customer contact details, order records, and other confidential application data; treat it as sensitive production data."
}
EOF

tar -czf "$archive_path" -C "$WORK_DIR" \
  roles.sql schema.sql data.sql SHA256SUMS manifest.json ||
  fail "Could not package the database exports."

age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" \
  --output "$encrypted_path" "$archive_path" ||
  fail "Could not encrypt the database archive."

[[ -s "$encrypted_path" ]] ||
  fail "The encrypted database archive is empty."

object_key="foodly/$SUPABASE_PROJECT_REF/database/$timestamp/$encrypted_name"
if ! aws s3 cp "$encrypted_path" "s3://$BACKUP_S3_BUCKET/$object_key" \
  --endpoint-url "$BACKUP_S3_ENDPOINT" \
  --region "$BACKUP_S3_REGION" \
  --only-show-errors --no-progress \
  >"$WORK_DIR/upload.stdout.log" 2>"$WORK_DIR/upload.stderr.log"; then
  fail "Encrypted backup upload failed. Verify the S3 endpoint, bucket, region, and bucket-scoped credentials."
fi

expected_size="$(stat -c '%s' "$encrypted_path")"
if ! remote_size="$(aws s3api head-object \
  --bucket "$BACKUP_S3_BUCKET" \
  --key "$object_key" \
  --endpoint-url "$BACKUP_S3_ENDPOINT" \
  --region "$BACKUP_S3_REGION" \
  --query ContentLength \
  --output text 2>"$WORK_DIR/head.stderr.log")"; then
  fail "The encrypted backup was uploaded but remote object verification failed."
fi

[[ "$remote_size" == "$expected_size" ]] ||
  fail "Remote backup object size does not match the encrypted local archive."

if ! aws s3api get-object-retention \
  --bucket "$BACKUP_S3_BUCKET" \
  --key "$object_key" \
  --endpoint-url "$BACKUP_S3_ENDPOINT" \
  --region "$BACKUP_S3_REGION" \
  --output json >"$WORK_DIR/object-retention.json" 2>"$WORK_DIR/object-retention.stderr.log"; then
  fail "The encrypted backup was uploaded, but its Object Lock retention could not be verified. The app key needs readFileRetentions."
fi

object_retention_mode="$(jq -r '.Retention.Mode // empty' "$WORK_DIR/object-retention.json")"
object_retain_until="$(jq -r '.Retention.RetainUntilDate // empty' "$WORK_DIR/object-retention.json")"
[[ "$object_retention_mode" == "COMPLIANCE" ]] ||
  fail "The uploaded backup is not protected by COMPLIANCE Object Lock retention."
[[ -n "$object_retain_until" ]] ||
  fail "The uploaded backup has no verified Object Lock expiry date."

if ! object_retention_epoch="$(date -u -d "$object_retain_until" +%s 2>/dev/null)"; then
  fail "The uploaded backup returned an invalid Object Lock expiry date."
fi
now_epoch="$(date -u +%s)"
[[ "$object_retention_epoch" -gt "$now_epoch" ]] ||
  fail "The uploaded backup Object Lock retention date is not in the future."

printf 'Encrypted database backup verified with COMPLIANCE Object Lock.\n'
printf 'Object key: %s\n' "$object_key"
printf 'Encrypted bytes: %s\n' "$expected_size"
printf 'Object Lock mode: %s\n' "$object_retention_mode"
printf 'Object retention until: %s\n' "$object_retain_until"

if [[ -n "$GITHUB_STEP_SUMMARY" ]]; then
  {
    printf '\n## Foodly encrypted database backup\n\n'
    printf -- '- Status: uploaded, size-verified, and protected by COMPLIANCE Object Lock\n'
    printf -- '- Created (UTC): %s\n' "$timestamp"
    printf -- '- Supabase project ref: %s\n' "$SUPABASE_PROJECT_REF"
    printf -- '- Object key: %s\n' "$object_key"
    printf -- '- Encrypted size: %s bytes\n' "$expected_size"
    printf -- '- Encryption: age client-side encryption\n'
    printf -- '- Bucket default retention: %s / %s\n' "$default_retention_mode" "$default_retention_label"
    printf -- '- Object Lock mode: %s\n' "$object_retention_mode"
    printf -- '- Object retention until: %s\n' "$object_retain_until"
    printf -- '- Scope: PostgreSQL role definitions, user-defined schema and its row data\n'
    printf -- '- Excluded by Supabase CLI: managed Auth/Storage schemas and extension-created schemas\n'
    printf -- '- Not covered: Auth users, Storage metadata/object bytes, project settings, and restore validation\n'
    printf -- '- Sensitivity: application data may include customer contact details and order records\n'
  } >> "$GITHUB_STEP_SUMMARY"
fi
