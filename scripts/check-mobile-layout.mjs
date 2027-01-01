import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

export const MOBILE_ROUTES = ["/", "/digital-menu", "/login"];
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


async function checkDigitalMenuInteractions(browser, baseUrl, failures) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });

  try {
    const page = await context.newPage();
    const errors = [];
    const orderApiRequests = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/orders") orderApiRequests.push(request.url());
    });

    const response = await page.goto(new URL("/digital-menu", baseUrl).toString(), {
      waitUntil: "networkidle",
      timeout: 45_000,
    });
    if (!response || response.status() !== 200) {
      failures.push("Digital menu interactions: expected HTTP 200.");
      return;
    }

    try {
      await page.getByRole("button", { name: "بازکردن فهرست" }).click();
      const mobileNavigation = page.getByRole("navigation", { name: "ناوبری موبایل" });
      await mobileNavigation.getByRole("link", { name: "امکانات", exact: true }).click();
      await page.waitForURL("**/features");
      await page.goto(new URL("/digital-menu", baseUrl).toString(), { waitUntil: "networkidle" });

      const categoryNavigation = page.getByRole("navigation", { name: "دسته‌بندی منو" });
      await categoryNavigation.getByRole("link", { name: "دسر", exact: true }).click();
      const unavailableItem = page.locator("article").filter({
        has: page.getByRole("heading", { name: "چیزکیک توت‌فرنگی", exact: true }),
      });
      await unavailableItem.getByText("ناموجود", { exact: true }).waitFor({ state: "visible" });
      if (await unavailableItem.getByRole("button", { name: "افزودن به سبد" }).count()) {
        failures.push("Digital menu interactions: unavailable item must not expose an add-to-cart button.");
      }

      await categoryNavigation.getByRole("link", { name: "قهوه گرم", exact: true }).click();
      await page.getByRole("heading", { name: "کاپوچینو", exact: true }).waitFor({ state: "visible" });

      const availableItem = page.locator("article").filter({
        has: page.getByRole("heading", { name: "لاته کاراملی", exact: true }),
      });
      await availableItem.getByRole("button", { name: "افزودن به سبد", exact: true }).click();

      await page.getByRole("button", { name: /مشاهده سبد خرید/ }).click();
      const cartDialog = page.getByRole("dialog", { name: "تکمیل سفارش" });
      const itemNote = cartDialog.getByPlaceholder("مثلاً بدون پیاز یا با سس جداگانه");
      await itemNote.fill("بدون شکر");
      await cartDialog.getByRole("button", { name: "+", exact: true }).click();
      await cartDialog.getByText("2", { exact: true }).waitFor({ state: "visible" });

      await cartDialog.getByRole("button", { name: "نمایش تأیید سفارش نمونه" }).click();
      await cartDialog.getByRole("status").getByText(/تأیید نمایشی انجام شد/).waitFor({ state: "visible" });
      if (orderApiRequests.length) {
        failures.push("Digital menu preview: sample confirmation must not call the real order API.");
      }

      if (errors.length) failures.push(...errors.map((error) => "Digital menu browser error: " + error));
      else console.log("PASS digital menu interactions | mobile navigation, category links, unavailable item, cart quantity, item note and local-only preview confirmation");
    } catch (error) {
      failures.push("Digital menu interaction assertion failed: " + (error instanceof Error ? error.message : String(error)));
    }
  } finally {
    await context.close();
  }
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
    await checkDigitalMenuInteractions(browser, baseUrl, failures);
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
