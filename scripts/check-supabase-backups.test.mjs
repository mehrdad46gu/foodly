import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_MAX_AGE_HOURS,
  evaluateBackupStatus,
  fetchBackupStatus,
} from "./check-supabase-backups.mjs";

const nowMs = Date.parse("2026-12-31T12:00:00.000Z");

function payload(backups, overrides = {}) {
  return {
    region: "eu-central-1",
    walg_enabled: true,
    pitr_enabled: false,
    backups,
    physical_backup_data: {
      earliest_physical_backup_date_unix: 0,
      latest_physical_backup_date_unix: 0,
    },
    ...overrides,
  };
}

function backup(hoursAgo, status = "COMPLETED", physical = true) {
  return {
    id: Math.floor(hoursAgo + 100),
    status,
    is_physical_backup: physical,
    inserted_at: new Date(nowMs - hoursAgo * 60 * 60 * 1000).toISOString(),
  };
}

test("accepts a recent completed backup and reports PITR state", () => {
  const result = evaluateBackupStatus(
    payload([backup(4)], { pitr_enabled: true }),
    { nowMs }
  );

  assert.equal(result.latestBackupAt, new Date(nowMs - 4 * 60 * 60 * 1000).toISOString());
  assert.equal(result.ageHours, 4);
  assert.equal(result.pitrEnabled, true);
  assert.equal(result.isPhysicalBackup, true);
  assert.equal(result.physicalBackupMetadataAvailable, true);
  assert.equal(result.maxAgeHours, DEFAULT_MAX_AGE_HOURS);
});

test("selects the newest completed backup and ignores failed records", () => {
  const result = evaluateBackupStatus(
    payload([backup(20), backup(2, "FAILED"), backup(8, "COMPLETED", false)]),
    { nowMs }
  );

  assert.equal(result.ageHours, 8);
  assert.equal(result.failedBackupCount, 1);
  assert.equal(result.isPhysicalBackup, false);
});

test("fails when there is no completed backup and explains the Free-plan limitation", () => {
  assert.throws(
    () => evaluateBackupStatus(payload([backup(1, "FAILED")]), { nowMs }),
    /No completed database backup[\s\S]*Free plan does not include automatic daily backups/
  );
});

test("fails when the latest completed backup exceeds the age limit", () => {
  assert.throws(
    () => evaluateBackupStatus(payload([backup(37)]), { nowMs }),
    /hours old/
  );
});

test("fails on a timestamp far in the future", () => {
  const future = {
    ...backup(0),
    inserted_at: new Date(nowMs + 6 * 60 * 1000).toISOString(),
  };
  assert.throws(
    () => evaluateBackupStatus(payload([future]), { nowMs }),
    /future/
  );
});

test("fails closed when a completed backup has an invalid timestamp", () => {
  const malformed = { ...backup(1), inserted_at: "not-a-timestamp" };
  assert.throws(
    () => evaluateBackupStatus(payload([backup(30), malformed]), { nowMs }),
    /invalid inserted_at timestamp/
  );
});

test("rejects unknown backup statuses", () => {
  assert.throws(
    () => evaluateBackupStatus(payload([backup(1, "UNKNOWN")]), { nowMs }),
    /unknown backup status/
  );
});

test("accepts a valid recent backup when physical date metadata is omitted", () => {
  const result = evaluateBackupStatus(
    payload([backup(5)], { physical_backup_data: undefined }),
    { nowMs }
  );

  assert.equal(result.ageHours, 5);
  assert.equal(result.physicalBackupMetadataAvailable, false);
});

test("accepts a valid recent backup when physical date metadata is null or incomplete", () => {
  for (const physicalBackupData of [
    null,
    {},
    { earliest_physical_backup_date_unix: 0 },
    {
      earliest_physical_backup_date_unix: null,
      latest_physical_backup_date_unix: null,
    },
  ]) {
    const result = evaluateBackupStatus(
      payload([backup(6)], { physical_backup_data: physicalBackupData }),
      { nowMs }
    );
    assert.equal(result.ageHours, 6);
    assert.equal(result.physicalBackupMetadataAvailable, false);
  }
});

test("fails closed on malformed API response and invalid policy values", () => {
  assert.throws(() => evaluateBackupStatus({ backups: [] }, { nowMs }), /incomplete/);
  assert.throws(() => evaluateBackupStatus(payload([backup(1)]), { nowMs, maxAgeHours: 0 }), /between 1 and 720/);
});

test("requests the official endpoint with a read-only bearer token", async () => {
  let requestedUrl = "";
  let requestedHeaders = {};
  const result = await fetchBackupStatus({
    accessToken: "test-token-that-is-long-enough",
    projectRef: "abcdefghijklmnopqrst",
    nowMs,
    fetchImpl: async (url, init) => {
      requestedUrl = url;
      requestedHeaders = init.headers;
      return {
        ok: true,
        status: 200,
        json: async () => payload([backup(3)]),
      };
    },
  });

  assert.equal(
    requestedUrl,
    "https://api.supabase.com/v1/projects/abcdefghijklmnopqrst/database/backups"
  );
  assert.equal(requestedHeaders.Authorization, "Bearer test-token-that-is-long-enough");
  assert.equal(result.ageHours, 3);
});

test("does not expose response bodies when the Management API rejects access", async () => {
  await assert.rejects(
    fetchBackupStatus({
      accessToken: "test-token-that-is-long-enough",
      projectRef: "abcdefghijklmnopqrst",
      fetchImpl: async () => ({
        ok: false,
        status: 403,
        json: async () => ({ secret: "must-not-be-logged" }),
      }),
    }),
    (error) => {
      assert.match(error.message, /HTTP 403/);
      assert.doesNotMatch(error.message, /must-not-be-logged/);
      return true;
    }
  );
});

test("rejects malformed project references before making a request", async () => {
  let called = false;
  await assert.rejects(
    fetchBackupStatus({
      accessToken: "test-token-that-is-long-enough",
      projectRef: "bad/ref",
      fetchImpl: async () => {
        called = true;
        throw new Error("should not run");
      },
    }),
    /20-character project reference/
  );
  assert.equal(called, false);
});
