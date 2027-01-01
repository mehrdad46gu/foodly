import { appendFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

export const STAGING_VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

export const MANAGER_ROUTES = [
  "/dashboard",
  "/dashboard/menu",
  "/dashboard/tables",
  "/dashboard/orders",
  "/dashboard/inventory",
  "/dashboard/reports",
  "/dashboard/settings",
  "/dashboard/staff",
  "/dashboard/reviews",
  "/dashboard/announcements",
  "/dashboard/devices",
];

export const CASHIER_ROUTES = [
  "/dashboard",
  "/dashboard/menu",
  "/dashboard/tables",
  "/dashboard/orders",
  "/dashboard/inventory",
  "/dashboard/reports",
  "/dashboard/settings",
  "/dashboard/devices",
];

export const STATION_ROUTES = ["/dashboard", "/dashboard/station", "/dashboard/devices"];

export function decodeStorageState(encoded, label, baseUrl) {
  if (!encoded) return null;

  let state;
  try {
    state = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
  } catch {
    throw new Error(label + " storage state is not valid base64-encoded JSON.");
  }

  if (!state || !Array.isArray(state.cookies) || !Array.isArray(state.origins) || state.cookies.length === 0) {
    throw new Error(label + " storage state must contain at least one cookie and an origins array.");
  }

  const host = new URL(baseUrl).hostname.toLowerCase();
  for (const cookie of state.cookies) {
    const domain = String(cookie.domain ?? "").replace(/^\./, "").toLowerCase();
    if (!domain || !(host === domain || host.endsWith("." + domain))) {
      throw new Error(label + " storage state contains a cookie for a different host.");
    }
  }

  for (const origin of state.origins) {
    if (new URL(origin.origin).origin !== new URL(baseUrl).origin) {
      throw new Error(label + " storage state contains local storage for a different origin.");
    }
  }

  return state;
}

export function validateStagingConfig(env) {
  const baseUrl = String(env.FOODLY_STAGING_BASE_URL ?? "").trim();
  const menuPath = String(env.FOODLY_STAGING_PUBLIC_MENU_PATH ?? "").trim();

  if (!baseUrl || !menuPath) {
    throw new Error(
      "Required staging configuration is missing: HTTPS base URL and public menu path are required.",
    );
  }

  let parsedBase;
  try {
    parsedBase = new URL(baseUrl);
  } catch {
    throw new Error("FOODLY_STAGING_BASE_URL must be a valid absolute URL.");
  }

  if (parsedBase.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(parsedBase.hostname)) {
    throw new Error("Staging must use HTTPS. HTTP is allowed only for localhost tests.");
  }

  if (parsedBase.username || parsedBase.password || parsedBase.search || parsedBase.hash) {
    throw new Error("Staging base URL must not contain credentials, query parameters, or a fragment.");
  }

  if (!/^\/menu\/[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?(?:\/[a-f0-9]{48})?\/?$/.test(menuPath)) {
    throw new Error("FOODLY_STAGING_PUBLIC_MENU_PATH must be a public Foodly menu path.");
  }

  return {
    baseUrl: parsedBase.origin,
    menuPath,
    manager: decodeStorageState(env.FOODLY_STAGING_MANAGER_STORAGE_STATE_B64, "Manager", parsedBase.origin),
    cashier: decodeStorageState(env.FOODLY_STAGING_CASHIER_STORAGE_STATE_B64, "Cashier", parsedBase.origin),
    station: decodeStorageState(env.FOODLY_STAGING_STATION_STORAGE_STATE_B64, "Station", parsedBase.origin),
  };
}

export function evaluateResponsiveSnapshot(snapshot) {
  const violations = [];

  if (snapshot.documentWidth > snapshot.viewportWidth + 1) {
    violations.push(
      "horizontal overflow: document is " + snapshot.documentWidth +
      "px wide in a " + snapshot.viewportWidth + "px viewport",
    );
  }

  if (snapshot.documentWidth < 1 || snapshot.viewportWidth < 1) {
    violations.push("document or viewport has an invalid width");
  }

  if (snapshot.direction !== "rtl" || snapshot.language !== "fa") {
    violations.push("page must retain Persian RTL document metadata");
  }

  if (!snapshot.mainVisible) {
    violations.push("main content landmark is missing or not visible");
  }

  if (snapshot.headingCount < 1) {
    violations.push("page has no level-one heading");
  }

  if (snapshot.finalPath !== snapshot.expectedPath) {
    violations.push(
      "unexpected navigation: expected " + snapshot.expectedPath +
      " but landed on " + snapshot.finalPath,
    );
  }

  return violations;
}

async function checkPage(browser, baseUrl, route, viewport, storageState, label, failures) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
    storageState: storageState ?? undefined,
  });

  try {
    const page = await context.newPage();
    const pageErrors = [];
    const serverErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 500 && new URL(response.url()).origin === baseUrl) {
        serverErrors.push(response.status() + " " + new URL(response.url()).pathname);
      }
    });

    const response = await page.goto(new URL(route, baseUrl).toString(), {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });

    if (!response || response.status() !== 200) {
      failures.push(label + " " + route + " @ " + viewport.width +
        "px: expected HTTP 200, got " + (response?.status() ?? "no response"));
      return;
    }

    try {
      await page.locator("main").first().waitFor({ state: "visible", timeout: 20_000 });
    } catch {
      // The snapshot below records the missing landmark as a useful assertion failure.
    }

    await page.evaluate(async () => {
      if (document.fonts?.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolvePromise) => setTimeout(resolvePromise, 2500)),
        ]);
      }
      await new Promise((resolvePromise) => requestAnimationFrame(() => requestAnimationFrame(resolvePromise)));
    });

    const snapshot = await page.evaluate((expectedPath) => {
      const root = document.documentElement;
      const body = document.body;
      const main = document.querySelector("main");
      return {
        viewportWidth: root.clientWidth || window.innerWidth,
        documentWidth: Math.max(root.scrollWidth, body?.scrollWidth ?? 0),
        direction: root.getAttribute("dir") ?? getComputedStyle(root).direction,
        language: root.getAttribute("lang") ?? "",
        mainVisible: Boolean(main && main.getClientRects().length > 0),
        headingCount: document.querySelectorAll("h1").length,
        finalPath: window.location.pathname.replace(/\/$/, "") || "/",
        expectedPath: expectedPath.replace(/\/$/, "") || "/",
      };
    }, route);

    const violations = evaluateResponsiveSnapshot(snapshot);
    violations.push(...pageErrors.map((message) => "uncaught browser error: " + message));
    violations.push(...serverErrors.map((message) => "server returned " + message));

    const pageLabel = label + " " + route + " @ " + viewport.width + "×" + viewport.height;
    if (violations.length) {
      failures.push(...violations.map((violation) => pageLabel + ": " + violation));
      console.error("FAIL " + pageLabel);
      for (const violation of violations) console.error("  - " + violation);
    } else {
      console.log("PASS " + pageLabel + " | document " + snapshot.documentWidth + "px");
    }
  } catch (error) {
    failures.push(label + " " + route + " @ " + viewport.width +
      "px: " + (error instanceof Error ? error.message : String(error)));
  } finally {
    await context.close();
  }
}

async function runStagingChecks() {
  const config = validateStagingConfig(process.env);
  const modulePath = process.env.PLAYWRIGHT_MODULE_PATH;
  if (!modulePath) {
    throw new Error("PLAYWRIGHT_MODULE_PATH must point to the isolated Playwright installation.");
  }

  const { chromium } = await import(pathToFileURL(resolve(modulePath)).href);
  const browser = await chromium.launch({ headless: true });
  const failures = [];

  try {
    const suites = [
      { label: "Public menu", routes: [config.menuPath], state: null },
    ];
    const skippedSuites = [];

    for (const roleSuite of [
      { label: "Manager", routes: MANAGER_ROUTES, state: config.manager },
      { label: "Cashier", routes: CASHIER_ROUTES, state: config.cashier },
      { label: "Station", routes: STATION_ROUTES, state: config.station },
    ]) {
      if (roleSuite.state) suites.push(roleSuite);
      else skippedSuites.push(roleSuite.label);
    }

    for (const suite of suites) {
      for (const route of suite.routes) {
        for (const viewport of STAGING_VIEWPORTS) {
          await checkPage(
            browser,
            config.baseUrl,
            route,
            viewport,
            suite.state,
            suite.label,
            failures,
          );
        }
      }
    }
  } finally {
    await browser.close();
  }

  if (failures.length) {
    throw new Error("Staging responsive checks failed:\n- " + failures.join("\n- "));
  }

  const checkedRouteCount = suites.reduce((total, suite) => total + suite.routes.length, 0);
  const viewportCount = STAGING_VIEWPORTS.length;
  const passedChecks = checkedRouteCount * viewportCount;
  console.log(
    "Configured staging checks passed: " + checkedRouteCount +
    " routes × " + viewportCount + " widths = " + passedChecks + " page checks.",
  );
  if (skippedSuites.length) {
    console.log("Authenticated suites skipped (no session supplied): " + skippedSuites.join(", "));
  }
  console.log("Checks were read-only: no forms were submitted and no order, menu, table, or staff data was changed.");

  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    const summary = [
      "## Foodly Staging responsive checks",
      "",
      "- Configured routes: " + checkedRouteCount,
      "- Viewports per route: " + STAGING_VIEWPORTS.map((item) => item.width + "px").join(", "),
      "- Page checks passed: " + passedChecks,
      "- Mode: read-only; no application data was changed.",
      "- Authenticated suites passed: " +
        suites.filter((suite) => suite.state).map((suite) => suite.label).join(", "),
      "- Authenticated suites skipped: " + (skippedSuites.join(", ") || "none"),
      "",
    ].join("\n");
    await appendFile(summaryPath, summary, "utf8");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runStagingChecks().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
