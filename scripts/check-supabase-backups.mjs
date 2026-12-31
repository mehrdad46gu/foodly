import { appendFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const DEFAULT_MAX_AGE_HOURS = 36;
const API_BASE_URL = "https://api.supabase.com/v1/projects/";

function requireProjectRef(value) {
  if (typeof value !== "string" || !/^[a-z0-9]{20}$/i.test(value)) {
    throw new Error("SUPABASE_PROJECT_REF must be the 20-character project reference from Supabase.");
  }
  return value;
}

export function evaluateBackupStatus(payload, options = {}) {
  const nowMs = options.nowMs ?? Date.now();
  const maxAgeHours = options.maxAgeHours ?? DEFAULT_MAX_AGE_HOURS;

  if (!Number.isFinite(nowMs)) {
    throw new Error("The monitoring clock is invalid.");
  }
  if (!Number.isFinite(maxAgeHours) || maxAgeHours < 1 || maxAgeHours > 720) {
    throw new Error("Maximum backup age must be between 1 and 720 hours.");
  }
  if (
    !payload ||
    typeof payload.region !== "string" ||
    payload.region.trim().length === 0 ||
    typeof payload.walg_enabled !== "boolean" ||
    typeof payload.pitr_enabled !== "boolean" ||
    !Array.isArray(payload.backups)
  ) {
    throw new Error("Supabase returned an incomplete backup status response.");
  }

  // Physical date metadata is not used to calculate freshness. The backup
  // records below are authoritative for that check. Keep monitoring useful
  // when the API omits or cannot populate these supplementary fields.
  const physicalBackupData = payload.physical_backup_data;
  const physicalBackupMetadataAvailable = Boolean(
    physicalBackupData &&
    typeof physicalBackupData === "object" &&
    !Array.isArray(physicalBackupData) &&
    Number.isSafeInteger(physicalBackupData.earliest_physical_backup_date_unix) &&
    Number.isSafeInteger(physicalBackupData.latest_physical_backup_date_unix)
  );

  const allowedStatuses = new Set([
    "COMPLETED",
    "FAILED",
    "PENDING",
    "REMOVED",
    "ARCHIVED",
    "CANCELLED",
  ]);

  for (const [index, item] of payload.backups.entries()) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("Supabase returned an invalid backup record at index " + index + ".");
    }
    if (!Number.isSafeInteger(item.id)) {
      throw new Error("Supabase returned an invalid backup ID at index " + index + ".");
    }
    if (typeof item.status !== "string" || !allowedStatuses.has(item.status)) {
      throw new Error("Supabase returned an unknown backup status at index " + index + ".");
    }
    if (typeof item.is_physical_backup !== "boolean") {
      throw new Error("Supabase returned an invalid backup type at index " + index + ".");
    }
    if (
      typeof item.inserted_at !== "string" ||
      !/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-]\\d{2}:\\d{2})$/.test(item.inserted_at) ||
      !Number.isFinite(Date.parse(item.inserted_at))
    ) {
      throw new Error("Supabase returned an invalid inserted_at timestamp at index " + index + ".");
    }
  }

  const completed = payload.backups
    .filter((item) => item.status === "COMPLETED")
    .map((item) => ({
      insertedAt: item.inserted_at,
      timestamp: Date.parse(item.inserted_at),
      isPhysical: item.is_physical_backup,
    }));

  if (completed.length === 0) {
    throw new Error(
      "No completed database backup was returned by Supabase. Verify the plan and the Dashboard backup list. " +
      "The Free plan does not include automatic daily backups; Free projects need a separate export and off-site backup process."
    );
  }

  const latest = completed.reduce((current, candidate) =>
    candidate.timestamp > current.timestamp ? candidate : current
  );
  const ageMs = nowMs - latest.timestamp;

  if (ageMs < -5 * 60 * 1000) {
    throw new Error("Supabase reported a completed backup timestamp more than five minutes in the future.");
  }

  const maxAgeMs = maxAgeHours * 60 * 60 * 1000;
  if (ageMs > maxAgeMs) {
    const ageHours = (ageMs / (60 * 60 * 1000)).toFixed(1);
    throw new Error(
      "The latest completed database backup is " + ageHours +
      " hours old; the configured limit is " + maxAgeHours + " hours."
    );
  }

  const failedCount = payload.backups.filter((item) => item?.status === "FAILED").length;
  return {
    region: payload.region,
    latestBackupAt: new Date(latest.timestamp).toISOString(),
    ageHours: Math.max(0, ageMs / (60 * 60 * 1000)),
    isPhysicalBackup: latest.isPhysical,
    completedBackupCount: completed.length,
    failedBackupCount: failedCount,
    pitrEnabled: payload.pitr_enabled,
    walGEnabled: payload.walg_enabled,
    physicalBackupMetadataAvailable,
    maxAgeHours,
  };
}

export async function fetchBackupStatus(options = {}) {
  const accessToken = options.accessToken;
  const projectRef = requireProjectRef(options.projectRef);
  const fetchImpl = options.fetchImpl ?? fetch;
  const maxAgeHours = options.maxAgeHours ?? DEFAULT_MAX_AGE_HOURS;
  const nowMs = options.nowMs ?? Date.now();

  if (typeof accessToken !== "string" || accessToken.length < 20) {
    throw new Error("SUPABASE_ACCESS_TOKEN is missing or invalid.");
  }

  let response;
  try {
    response = await fetchImpl(API_BASE_URL + encodeURIComponent(projectRef) + "/database/backups", {
      method: "GET",
      headers: {
        Authorization: "Bearer " + accessToken,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Could not reach the Supabase Management API.");
  }

  if (!response.ok) {
    throw new Error(
      "Supabase Management API returned HTTP " + response.status +
      ". Verify the token and its backups_read permission."
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Supabase Management API did not return valid JSON.");
  }

  return evaluateBackupStatus(payload, { nowMs, maxAgeHours });
}

function formatSummary(report) {
  const age = report.ageHours.toFixed(1);
  return [
    "Supabase database backup check: PASS",
    "Region: " + report.region,
    "Latest completed backup: " + report.latestBackupAt,
    "Backup age: " + age + " hours (limit " + report.maxAgeHours + ")",
    "Backup type: " + (report.isPhysicalBackup ? "physical" : "logical"),
    "Completed records returned: " + report.completedBackupCount,
    "Failed records returned: " + report.failedBackupCount,
    "PITR enabled: " + report.pitrEnabled,
    "WAL-G enabled: " + report.walGEnabled,
    "Physical backup date metadata available: " + report.physicalBackupMetadataAvailable,
    "",
    "This check validates provider-reported backup metadata only. It does not perform or prove a restore."
  ].join("\\n");
}

async function main() {
  const maxAgeHours = process.env.SUPABASE_BACKUP_MAX_AGE_HOURS
    ? Number(process.env.SUPABASE_BACKUP_MAX_AGE_HOURS)
    : DEFAULT_MAX_AGE_HOURS;

  const report = await fetchBackupStatus({
    accessToken: process.env.SUPABASE_ACCESS_TOKEN,
    projectRef: process.env.SUPABASE_PROJECT_REF,
    maxAgeHours,
  });
  const summary = formatSummary(report);
  console.log(summary);

  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, summary + "\\n", "utf8");
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch((error) => {
    console.error("Supabase backup health check failed: " + error.message);
    process.exitCode = 1;
  });
}
