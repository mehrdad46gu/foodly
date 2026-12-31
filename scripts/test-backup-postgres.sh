#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

command -v age >/dev/null 2>&1 || {
  echo "age is required for the PostgreSQL backup integration test." >&2
  exit 1
}
command -v age-keygen >/dev/null 2>&1 || {
  echo "age-keygen is required for the PostgreSQL backup integration test." >&2
  exit 1
}
command -v jq >/dev/null 2>&1 || {
  echo "jq is required for the PostgreSQL backup integration test." >&2
  exit 1
}

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
test_dir="$(mktemp -d)"
trap 'rm -rf "$test_dir"' EXIT

mock_bin="$test_dir/mock-bin"
mock_s3="$test_dir/mock-s3"
mkdir -p "$mock_bin" "$mock_s3"

cat > "$mock_bin/supabase" <<'MOCK_SUPABASE'
#!/usr/bin/env bash
set -Eeuo pipefail

output_file=""
expect_file="0"
saw_remote="0"
role_only="0"
data_only="0"
use_copy="0"

printf 'RUN\n' >> "$MOCK_SUPABASE_RUNS"

for arg in "$@"; do
  printf '%s\n' "$arg" >> "$MOCK_SUPABASE_ARGS"

  if [[ "$expect_file" == "1" ]]; then
    output_file="$arg"
    expect_file="0"
  elif [[ "$arg" == "-f" ]]; then
    expect_file="1"
  fi

  if [[ "$arg" == --remote=postgresql://* ]]; then saw_remote="1"; fi
  if [[ "$arg" == "--role-only" ]]; then role_only="1"; fi
  if [[ "$arg" == "--data-only" ]]; then data_only="1"; fi
  if [[ "$arg" == "--use-copy" ]]; then use_copy="1"; fi
done

[[ "$saw_remote" == "1" ]] || {
  echo "Mock Supabase CLI did not receive a remote PostgreSQL URL." >&2
  exit 31
}
[[ -n "$output_file" ]] || {
  echo "Mock Supabase CLI did not receive an output file." >&2
  exit 32
}

if [[ "$role_only" == "1" ]]; then
  printf 'MOCK_ROLE_DEFINITION\n' > "$output_file"
elif [[ "$data_only" == "1" && "$use_copy" == "1" ]]; then
  printf 'MOCK_APPLICATION_ROW\n' > "$output_file"
else
  printf 'MOCK_APPLICATION_SCHEMA\n' > "$output_file"
fi

# This line models CLI target output and must not reach public Actions logs.
printf 'Target: mocked remote database\n' >&2
MOCK_SUPABASE
chmod 700 "$mock_bin/supabase"

cat > "$mock_bin/aws" <<'MOCK_AWS'
#!/usr/bin/env bash
set -Eeuo pipefail

if [[ "$1" == "s3api" && "$2" == "get-object-lock-configuration" ]]; then
  printf '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"%s","Days":30}}}\n' "${MOCK_BUCKET_LOCK_MODE:-COMPLIANCE}"
  exit 0
fi

if [[ "$1" == "s3api" && "$2" == "get-object-retention" ]]; then
  printf '{"Retention":{"Mode":"%s","RetainUntilDate":"2099-01-01T00:00:00Z"}}\n' "${MOCK_OBJECT_RETENTION_MODE:-COMPLIANCE}"
  exit 0
fi

if [[ "$1" == "s3" && "$2" == "cp" ]]; then
  source_file="$3"
  destination="$4"
  bucket="$(printf '%s' "$destination" | sed -E 's#^s3://([^/]+)/.*$#\1#')"
  object_key="$(printf '%s' "$destination" | sed -E 's#^s3://[^/]+/(.*)$#\1#')"
  target="$MOCK_S3_ROOT/$bucket/$object_key"

  [[ -s "$source_file" ]] || {
    echo "Mock S3 received an empty upload." >&2
    exit 41
  }

  mkdir -p "$(dirname "$target")"
  cp "$source_file" "$target"
  printf '%s\n' "$target" > "$MOCK_S3_OBJECT"
  exit 0
fi

if [[ "$1" == "s3api" && "$2" == "head-object" ]]; then
  bucket=""
  object_key=""
  while [[ "$#" -gt 0 ]]; do
    case "$1" in
      --bucket)
        bucket="$2"
        shift 2
        ;;
      --key)
        object_key="$2"
        shift 2
        ;;
      *)
        shift
        ;;
    esac
  done

  [[ -n "$bucket" && -n "$object_key" ]] || {
    echo "Mock S3 HEAD request is missing bucket or key." >&2
    exit 42
  }

  target="$MOCK_S3_ROOT/$bucket/$object_key"
  [[ -s "$target" ]] || {
    echo "Mock S3 object does not exist." >&2
    exit 43
  }

  stat -c '%s' "$target"
  exit 0
fi

echo "Unexpected AWS CLI invocation in backup integration test." >&2
exit 44
MOCK_AWS
chmod 700 "$mock_bin/aws"

age-keygen -o "$test_dir/age-identity.txt" >/dev/null 2>&1
recipient="$(age-keygen -y "$test_dir/age-identity.txt")"

export PATH="$mock_bin:$PATH"
export MOCK_SUPABASE_RUNS="$test_dir/supabase-runs.log"
export MOCK_SUPABASE_ARGS="$test_dir/supabase-args.log"
export MOCK_S3_ROOT="$mock_s3"
export MOCK_S3_OBJECT="$test_dir/uploaded-object.txt"
export MOCK_BUCKET_LOCK_MODE="COMPLIANCE"
export MOCK_OBJECT_RETENTION_MODE="COMPLIANCE"

export SUPABASE_DB_URL="postgresql://foodly_test:encoded-test-password@pooler.example.invalid:5432/postgres"
export SUPABASE_PROJECT_REF="abcdefghijklmnopqrst"
export BACKUP_AGE_RECIPIENT="$recipient"
export BACKUP_S3_ENDPOINT="https://s3.example.invalid"
export BACKUP_S3_REGION="auto"
export BACKUP_S3_BUCKET="foodly-test-backups"
export BACKUP_S3_ACCESS_KEY_ID="test-access-key"
export BACKUP_S3_SECRET_ACCESS_KEY="test-secret-key"

export GITHUB_SHA="0123456789abcdef0123456789abcdef01234567"
export GITHUB_RUN_ID="123456"
export GITHUB_RUN_ATTEMPT="1"
export GITHUB_REPOSITORY="mehrdad46gu/foodly"
export GITHUB_STEP_SUMMARY="$test_dir/step-summary.md"

cd "$test_dir"
bash "$repo_root/scripts/backup-postgres.sh" > "$test_dir/script.stdout" 2> "$test_dir/script.stderr"

if grep -Fq "Target: mocked remote database" "$test_dir/script.stdout" "$test_dir/script.stderr"; then
  echo "Supabase CLI target output leaked into the public job log." >&2
  exit 50
fi
if grep -Fq "$SUPABASE_DB_URL" "$test_dir/script.stdout" "$test_dir/script.stderr"; then
  echo "The database connection URI leaked into the public job log." >&2
  exit 50
fi

grep -Fqx -- "--role-only" "$MOCK_SUPABASE_ARGS"
grep -Fqx -- "--data-only" "$MOCK_SUPABASE_ARGS"
grep -Fqx -- "--use-copy" "$MOCK_SUPABASE_ARGS"

run_count="$(wc -l < "$MOCK_SUPABASE_RUNS")"
if [[ "$run_count" != "3" ]]; then
  echo "Expected exactly three Supabase CLI dump operations." >&2
  exit 51
fi

uploaded_object="$(cat "$MOCK_S3_OBJECT")"
if [[ ! -s "$uploaded_object" ]]; then
  echo "Encrypted object was not stored in the mock S3 destination." >&2
  exit 52
fi

if grep -aFq "MOCK_APPLICATION_ROW" "$uploaded_object"; then
  echo "Plaintext SQL data was found in the uploaded object." >&2
  exit 53
fi

age --decrypt \
  --identity "$test_dir/age-identity.txt" \
  --output "$test_dir/decrypted-archive.tar.gz" \
  "$uploaded_object"

mkdir "$test_dir/restored"
tar -xzf "$test_dir/decrypted-archive.tar.gz" -C "$test_dir/restored"

(
  cd "$test_dir/restored"
  sha256sum --check SHA256SUMS
  grep -Fq "MOCK_ROLE_DEFINITION" roles.sql
  grep -Fq "MOCK_APPLICATION_SCHEMA" schema.sql
  grep -Fq "MOCK_APPLICATION_ROW" data.sql
  grep -Fq "Supabase CLI excludes managed auth and storage schemas" manifest.json
  grep -Fq '"bucket_object_lock_mode": "COMPLIANCE"' manifest.json
  grep -Fq '"bucket_default_retention": "30 days"' manifest.json
)

grep -Fq "uploaded, size-verified, and protected by COMPLIANCE Object Lock" "$GITHUB_STEP_SUMMARY"
grep -Fq "Bucket default retention: COMPLIANCE / 30 days" "$GITHUB_STEP_SUMMARY"
grep -Fq "Object Lock mode: COMPLIANCE" "$GITHUB_STEP_SUMMARY"
grep -Fq "managed Auth/Storage schemas" "$GITHUB_STEP_SUMMARY"

# A bucket in GOVERNANCE mode must fail before any plaintext export is created.
export MOCK_BUCKET_LOCK_MODE="GOVERNANCE"
if bash "$repo_root/scripts/backup-postgres.sh" > "$test_dir/governance-bucket.stdout" 2> "$test_dir/governance-bucket.stderr"; then
  echo "Backup unexpectedly accepted a GOVERNANCE-only bucket policy." >&2
  exit 54
fi
grep -Fq "COMPLIANCE mode" "$test_dir/governance-bucket.stderr"
[[ "$(wc -l < "$MOCK_SUPABASE_RUNS")" == "3" ]] || {
  echo "Database export started before bucket retention preflight completed." >&2
  exit 55
}

# A mismatched per-object retention response must not be reported as a good backup.
export MOCK_BUCKET_LOCK_MODE="COMPLIANCE"
export MOCK_OBJECT_RETENTION_MODE="GOVERNANCE"
sleep 1
if bash "$repo_root/scripts/backup-postgres.sh" > "$test_dir/governance-object.stdout" 2> "$test_dir/governance-object.stderr"; then
  echo "Backup unexpectedly accepted a GOVERNANCE-locked object." >&2
  exit 56
fi
grep -Fq "not protected by COMPLIANCE Object Lock" "$test_dir/governance-object.stderr"
[[ "$(wc -l < "$MOCK_SUPABASE_RUNS")" == "6" ]] || {
  echo "Expected the second synthetic backup attempt to perform exactly three dumps." >&2
  exit 57
}

echo "Mocked PostgreSQL export, age encryption, S3 upload, HEAD/retention verification, decrypt/checksum round-trip, and fail-closed Object Lock checks passed."
