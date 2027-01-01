import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [fixture, ciWorkflow, config, render, deployWorkflow, pathQuery] = await Promise.all([
  readFile(new URL("../supabase/seed/staging.sql", import.meta.url), "utf8"),
  readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8"),
  readFile(new URL("../supabase/config.toml", import.meta.url), "utf8"),
  readFile(new URL("../render.yaml", import.meta.url), "utf8"),
  readFile(new URL("../.github/workflows/staging-database-setup.yml", import.meta.url), "utf8"),
  readFile(new URL("../supabase/seed/staging-path.sql", import.meta.url), "utf8"),
]);

test("Staging SQL uses only the synthetic Auth identity and synthetic restaurant slug", () => {
  assert.match(fixture, /foodly-staging-owner@example\.com/);
  assert.match(fixture, /foodly-staging-cafe/);
  assert.match(fixture, /STG-01/);
});

test("Staging fixture does not set phone verification, trusted devices, or sessions", () => {
  assert.doesNotMatch(fixture, /set\s+phone_verified_at\s*=/i);
  assert.doesNotMatch(fixture, /phone_confirmed_at\s*=/i);
  assert.doesNotMatch(fixture, /insert\s+into\s+public\.trusted_devices/i);
  assert.doesNotMatch(fixture, /insert\s+into\s+public\.device_sessions/i);
});

test("Staging fixture is not enabled as an automatic Supabase seed", () => {
  assert.match(config, /\[db\.seed\][\s\S]*?enabled\s*=\s*false/);
});

test("CI executes the staging fixture only against the isolated local database", () => {
  assert.match(ciWorkflow, /supabase db query --file supabase\/seed\/staging-test-owner\.sql/);
  assert.match(ciWorkflow, /supabase db query --file supabase\/seed\/staging\.sql/);
  assert.match(ciWorkflow, /supabase db query --file supabase\/seed\/staging-assert\.sql/);
  assert.match(ciWorkflow, /supabase db query --file supabase\/seed\/staging-path\.sql/);
});

test("Staging fixture, assertion and path query are single-statement files", () => {
  assert.match(fixture.trimEnd(), /\$foodly_staging_fixture\$;$/);
  assert.match(pathQuery.trim(), /^select[\s\S]*;$/i);
  assert.doesNotMatch(fixture, /\nselect\s+['"]\/menu\//i);
  assert.doesNotMatch(pathQuery, /\b(insert|update|delete|do)\b/i);
});

test("Render Blueprint deploys a free Frankfurt service from the staging branch", () => {
  assert.match(render, /name: foodly-staging/);
  assert.match(render, /plan: free/);
  assert.match(render, /region: frankfurt/);
  assert.match(render, /branch: staging/);
  assert.match(render, /healthCheckPath: \/api\/health/);
});

test("hosted migration workflow has an explicit non-production ref guard and dry run", () => {
  assert.match(deployWorkflow, /GITHUB_REF_NAME.*staging/s);
  assert.match(deployWorkflow, /FOODLY_STAGING_PROJECT_REF/);
  assert.match(deployWorkflow, /FOODLY_PRODUCTION_PROJECT_REF/);
  assert.match(deployWorkflow, /FOODLY_STAGING_PROJECT_REF.*FOODLY_PRODUCTION_PROJECT_REF/s);
  assert.match(deployWorkflow, /--dry-run/);
  assert.match(deployWorkflow, /--remote=/);
  assert.match(deployWorkflow, /--yes/);
});
