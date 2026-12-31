#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

command -v age >/dev/null 2>&1 || {
  echo "age is required for the encrypted archive test." >&2
  exit 1
}
command -v age-keygen >/dev/null 2>&1 || {
  echo "age-keygen is required for the encrypted archive test." >&2
  exit 1
}

test_dir="$(mktemp -d)"
trap 'rm -rf "$test_dir"' EXIT
mkdir -p "$test_dir/payload" "$test_dir/restored"

printf 'CREATE ROLE foodly_backup_fixture;\n' > "$test_dir/payload/roles.sql"
printf 'CREATE TABLE public.backup_fixture (id integer primary key);\n' > "$test_dir/payload/schema.sql"
printf 'COPY public.backup_fixture (id) FROM stdin;\n1\n\\.\n' > "$test_dir/payload/data.sql"

(
  cd "$test_dir/payload"
  sha256sum roles.sql schema.sql data.sql > SHA256SUMS
  printf '{"format_version":1,"encryption":"age","fixture":true}\n' > manifest.json
  tar -czf "$test_dir/plain.tar.gz" roles.sql schema.sql data.sql SHA256SUMS manifest.json
)

age-keygen -o "$test_dir/identity.txt" >/dev/null 2>&1
recipient="$(age-keygen -y "$test_dir/identity.txt")"

age --encrypt --recipient "$recipient" \
  --output "$test_dir/encrypted.tar.gz.age" "$test_dir/plain.tar.gz"

[[ -s "$test_dir/encrypted.tar.gz.age" ]]
if grep -aFq "CREATE ROLE foodly_backup_fixture" "$test_dir/encrypted.tar.gz.age"; then
  echo "Plaintext fixture unexpectedly appeared in the encrypted file." >&2
  exit 1
fi

age --decrypt --identity "$test_dir/identity.txt" \
  --output "$test_dir/decrypted.tar.gz" "$test_dir/encrypted.tar.gz.age"

cmp "$test_dir/plain.tar.gz" "$test_dir/decrypted.tar.gz"
tar -xzf "$test_dir/decrypted.tar.gz" -C "$test_dir/restored"
(
  cd "$test_dir/restored"
  sha256sum --check SHA256SUMS
  test -s roles.sql
  test -s schema.sql
  test -s data.sql
  test -s manifest.json
)

echo "Encrypted backup archive round-trip and checksum verification passed."
