import test from "node:test";
import assert from "node:assert/strict";
import {
  CASHIER_ROUTES,
  MANAGER_ROUTES,
  STATION_ROUTES,
  STAGING_VIEWPORTS,
  decodeStorageState,
  evaluateResponsiveSnapshot,
  validateStagingConfig,
} from "./check-staging-responsive.mjs";

const validState = Buffer.from(JSON.stringify({
  cookies: [{ name: "foodly-test-session", value: "synthetic-only", domain: "staging.foodly.test", path: "/" }],
  origins: [],
})).toString("base64");
const validEnv = {
  FOODLY_STAGING_BASE_URL: "https://staging.foodly.test",
  FOODLY_STAGING_PUBLIC_MENU_PATH: "/menu/test-cafe",
  FOODLY_STAGING_MANAGER_STORAGE_STATE_B64: validState,
};

test("covers the planned operational roles and five mobile widths", () => {
  assert.equal(STAGING_VIEWPORTS.length, 5);
  assert.ok(MANAGER_ROUTES.includes("/dashboard/orders"));
  assert.ok(MANAGER_ROUTES.includes("/dashboard/reports"));
  assert.ok(CASHIER_ROUTES.includes("/dashboard/menu"));
  assert.ok(!CASHIER_ROUTES.includes("/dashboard/staff"));
  assert.ok(STATION_ROUTES.includes("/dashboard/station"));
});

test("accepts a valid HTTPS staging configuration", () => {
  const config = validateStagingConfig(validEnv);
  assert.equal(config.baseUrl, "https://staging.foodly.test");
  assert.equal(config.menuPath, "/menu/test-cafe");
  assert.ok(config.manager);
  assert.equal(config.cashier, null);
  assert.equal(config.station, null);
});

test("allows public-menu-only checks while authenticated OTP is intentionally unavailable", () => {
  const { manager, cashier, station, menuPath } = validateStagingConfig({
    FOODLY_STAGING_BASE_URL: validEnv.FOODLY_STAGING_BASE_URL,
    FOODLY_STAGING_PUBLIC_MENU_PATH: validEnv.FOODLY_STAGING_PUBLIC_MENU_PATH,
  });
  assert.equal(menuPath, "/menu/test-cafe");
  assert.equal(manager, null);
  assert.equal(cashier, null);
  assert.equal(station, null);
});

test("keeps authenticated role checks opt-in when valid staging sessions are supplied", () => {
  const config = validateStagingConfig(validEnv);
  assert.ok(config.manager);
  assert.equal(config.cashier, null);
  assert.equal(config.station, null);
});

test("rejects malformed optional authenticated staging sessions", () => {
  assert.throws(
    () => validateStagingConfig({
      ...validEnv,
      FOODLY_STAGING_MANAGER_STORAGE_STATE_B64: "not-valid-json",
    }),
    /not valid base64-encoded JSON/,
  );
});

test("rejects a public menu path outside the supported route shape", () => {
  assert.throws(
    () => validateStagingConfig({ ...validEnv, FOODLY_STAGING_PUBLIC_MENU_PATH: "/dashboard" }),
    /public Foodly menu path/,
  );
});

test("rejects non-HTTPS staging origins", () => {
  assert.throws(
    () => validateStagingConfig({ ...validEnv, FOODLY_STAGING_BASE_URL: "http://staging.foodly.test" }),
    /must use HTTPS/,
  );
});

test("rejects storage state cookies from another host", () => {
  const foreign = Buffer.from(JSON.stringify({
    cookies: [{ name: "sb-session", value: "not-a-real-secret", domain: "other.test", path: "/" }],
    origins: [],
  })).toString("base64");
  assert.throws(() => decodeStorageState(foreign, "Manager", "https://staging.foodly.test"), /different host/);
});

test("accepts a valid Persian RTL page with no horizontal overflow", () => {
  assert.deepEqual(evaluateResponsiveSnapshot({
    viewportWidth: 375,
    documentWidth: 375,
    direction: "rtl",
    language: "fa",
    mainVisible: true,
    headingCount: 1,
    finalPath: "/dashboard/orders",
    expectedPath: "/dashboard/orders",
  }), []);
});

test("rejects horizontal overflow and incorrect document language", () => {
  const violations = evaluateResponsiveSnapshot({
    viewportWidth: 320,
    documentWidth: 390,
    direction: "ltr",
    language: "en",
    mainVisible: true,
    headingCount: 1,
    finalPath: "/dashboard",
    expectedPath: "/dashboard",
  });
  assert.match(violations.join(" "), /horizontal overflow/);
  assert.match(violations.join(" "), /Persian RTL/);
});

test("rejects an unauthenticated redirect to login", () => {
  const violations = evaluateResponsiveSnapshot({
    viewportWidth: 390,
    documentWidth: 390,
    direction: "rtl",
    language: "fa",
    mainVisible: true,
    headingCount: 1,
    finalPath: "/login",
    expectedPath: "/dashboard",
  });
  assert.match(violations.join(" "), /unexpected navigation/);
});
