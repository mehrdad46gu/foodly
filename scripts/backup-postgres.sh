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

WORK_DIR="$(mktemp -d "$PWD/.foodly-backup.XXXXXX")"
cleanup() {
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT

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
run_dump "data" "$WORK_DIR/data.sql" \
  --use-copy --data-only \
  -x "storage.buckets_vectors" \
  -x "storage.vector_indexes" \
  -x "storage.buckets_analytics"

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
  "coverage": "Custom role definitions and user-defined schema; data.sql also includes rows from Supabase auth and storage schemas. It does not include managed auth/storage schema definitions, custom policies/triggers on those schemas, Storage object bytes, Vault secrets, or project settings.",
  "sensitive_data": "data.sql can contain auth.users password hashes, MFA factor secrets, and active refresh tokens; treat the archive as highly sensitive production credential material."
}
EOF

tar -czf "$archive_path" -C "$WORK_DIR" \
  roles.sql schema.sql data.sql SHA256SUMS manifest.json ||
  fail "Could not package the database exports."

export AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID"
export AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY"
export AWS_DEFAULT_REGION="$BACKUP_S3_REGION"
export AWS_EC2_METADATA_DISABLED=true
export AWS_PAGER=""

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

printf 'Encrypted database backup verified.\n'
printf 'Object key: %s\n' "$object_key"
printf 'Encrypted bytes: %s\n' "$expected_size"

if [[ -n "$GITHUB_STEP_SUMMARY" ]]; then
  {
    printf '\n## Foodly encrypted database backup\n\n'
    printf -- '- Status: uploaded and size-verified\n'
    printf -- '- Created (UTC): %s\n' "$timestamp"
    printf -- '- Supabase project ref: %s\n' "$SUPABASE_PROJECT_REF"
    printf -- '- Object key: %s\n' "$object_key"
    printf -- '- Encrypted size: %s bytes\n' "$expected_size"
    printf -- '- Encryption: age client-side encryption\n'
    printf -- '- Scope: roles, user-defined schema, and row data including Auth/Storage metadata\n'
    printf -- '- Not covered: managed Auth/Storage schema definitions, custom policies/triggers, Storage object bytes, project settings, and restore validation\n'
    printf -- '- Sensitivity: data.sql may contain Auth password hashes, MFA factor secrets, and refresh tokens\n'
  } >> "$GITHUB_STEP_SUMMARY"
fi
