import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

export const MOBILE_ROUTES = ["/", "/login"];
export const MOBILE_VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

export const RESOURCE_BUDGETS = Object.freeze({
  total: 1_800_000,
  document: 350_000,
  script: 900_000,
  stylesheet: 350_000,
  image: 500_000,
  font: 250_000,
  requests: 60,
});

function resourceBytes(resource) {
  const transferred = Number(resource.transferSize ?? 0);
  const encoded = Number(resource.encodedBodySize ?? 0);
  return Math.max(0, transferred > 0 ? transferred : encoded);
}

export function classifyResource(resource) {
  let pathname = "";
  try {
    pathname = new URL(resource.url).pathname.toLowerCase();
  } catch {
    pathname = String(resource.url ?? "").toLowerCase();
  }

  const initiator = String(resource.initiatorType ?? "").toLowerCase();

  if (/\.(woff2?|ttf|otf)(?:$|[?#])/i.test(pathname) || initiator === "font") {
    return "font";
  }
  if (
    /\.(css)(?:$|[?#])/i.test(pathname) ||
    pathname.includes("/_next/static/css/") ||
    initiator === "css"
  ) {
    return "stylesheet";
  }
  if (
    pathname.includes("/_next/image") ||
    /\.(avif|gif|jpe?g|png|svg|webp|ico)(?:$|[?#])/i.test(pathname) ||
    initiator === "img"
  ) {
    return "image";
  }
  if (
    /\.(m?js|cjs)(?:$|[?#])/i.test(pathname) ||
    pathname.includes("/_next/static/chunks/") ||
    initiator === "script"
  ) {
    return "script";
  }
  return "other";
}

export function summarizeResources(snapshot) {
  const categories = {
    script: 0,
    stylesheet: 0,
    image: 0,
    font: 0,
    other: 0,
  };

  for (const resource of snapshot.resources ?? []) {
    const category = classifyResource(resource);
    categories[category] += resourceBytes(resource);
  }

  const documentBytes = resourceBytes({
    transferSize: snapshot.documentTransferSize,
    encodedBodySize: snapshot.documentEncodedBodySize,
  });
  const resourceBytesTotal = Object.values(categories).reduce((sum, size) => sum + size, 0);

  return {
    documentBytes,
    ...categories,
    totalBytes: documentBytes + resourceBytesTotal,
    requests: (snapshot.resources?.length ?? 0) + 1,
  };
}

export function evaluateMobileSnapshot(snapshot, budgets = RESOURCE_BUDGETS) {
  const summary = summarizeResources(snapshot);
  const violations = [];

  if (snapshot.documentWidth > snapshot.viewportWidth + 1) {
    violations.push(
      `horizontal overflow: document is ${snapshot.documentWidth}px wide in a ${snapshot.viewportWidth}px viewport`,
    );
  }

  const viewportMeta = String(snapshot.viewportMeta ?? "").toLowerCase();
  if (!/width\s*=\s*device-width/.test(viewportMeta) || !/initial-scale\s*=\s*1(?:\.0+)?/.test(viewportMeta)) {
    violations.push("missing or incorrect mobile viewport metadata");
  }

  const summaryKeys = {
    total: "totalBytes",
    document: "documentBytes",
    script: "script",
    stylesheet: "stylesheet",
    image: "image",
    font: "font",
    requests: "requests",
  };

  for (const [metric, limit] of Object.entries(budgets)) {
    const summaryKey = summaryKeys[metric];
    const actual = summaryKey ? summary[summaryKey] : undefined;
    if (typeof actual === "number" && actual > limit) {
      const shown = metric === "requests" ? actual : `${(actual / 1024).toFixed(1)} KiB`;
      const allowed = metric === "requests" ? limit : `${(limit / 1024).toFixed(1)} KiB`;
      violations.push(`${metric} budget exceeded: ${shown} (limit ${allowed})`);
    }
  }

  return { summary, violations };
}

function formatKiB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

async function runBrowserChecks() {
  const baseUrl = process.env.MOBILE_TEST_BASE_URL ?? "http://127.0.0.1:3000";
  const modulePath = process.env.PLAYWRIGHT_MODULE_PATH;

  if (!modulePath) {
    throw new Error("PLAYWRIGHT_MODULE_PATH must point to the isolated Playwright index.mjs installed by CI.");
  }

  const { chromium } = await import(pathToFileURL(resolve(modulePath)).href);
  const browser = await chromium.launch({ headless: true });
  const failures = [];

  try {
    for (const route of MOBILE_ROUTES) {
      for (const viewport of MOBILE_VIEWPORTS) {
        const context = await browser.newContext({
          viewport,
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
          reducedMotion: "reduce",
        });

        try {
          const page = await context.newPage();
          const pageErrors = [];
          page.on("pageerror", (error) => pageErrors.push(error.message));

          const targetUrl = new URL(route, baseUrl).toString();
          const response = await page.goto(targetUrl, {
            waitUntil: "networkidle",
            timeout: 45_000,
          });

          if (!response || response.status() !== 200) {
            failures.push(`${route} at ${viewport.width}px: expected HTTP 200, got ${response?.status() ?? "no response"}`);
          }

          await page.evaluate(async () => {
            if (document.fonts?.ready) await document.fonts.ready;
            return true;
          });

          const snapshot = await page.evaluate(() => {
            const root = document.documentElement;
            const body = document.body;
            const navigation = performance.getEntriesByType("navigation")[0];
            const origin = location.origin;
            const resources = performance.getEntriesByType("resource")
              .filter((entry) => {
                try {
                  return new URL(entry.name).origin === origin;
                } catch {
                  return false;
                }
              })
              .map((entry) => ({
                url: entry.name,
                initiatorType: entry.initiatorType,
                transferSize: entry.transferSize,
                encodedBodySize: entry.encodedBodySize,
              }));

            return {
              viewportWidth: root.clientWidth || window.innerWidth,
              documentWidth: Math.max(root.scrollWidth, body?.scrollWidth ?? 0),
              viewportMeta: document.querySelector('meta[name="viewport"]')?.content ?? null,
              documentTransferSize: navigation?.transferSize ?? 0,
              documentEncodedBodySize: navigation?.encodedBodySize ?? 0,
              resources,
            };
          });

          const { summary, violations } = evaluateMobileSnapshot(snapshot);
          for (const message of pageErrors) {
            violations.push(`uncaught browser error: ${message}`);
          }

          const label = `${route} @ ${viewport.width}×${viewport.height}`;
          if (violations.length > 0) {
            failures.push(...violations.map((violation) => `${label}: ${violation}`));
            console.error(`FAIL ${label}`);
            for (const violation of violations) console.error(`  - ${violation}`);
          } else {
            console.log(
              `PASS ${label} | total ${formatKiB(summary.totalBytes)} | JS ${formatKiB(summary.script)} | CSS ${formatKiB(summary.stylesheet)} | images ${formatKiB(summary.image)} | fonts ${formatKiB(summary.font)} | ${summary.requests} requests`,
            );
          }
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }

  if (failures.length > 0) {
    throw new Error(`Mobile layout/resource checks failed:\n- ${failures.join("\n- ")}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runBrowserChecks().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
