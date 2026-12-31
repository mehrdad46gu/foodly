import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyResource,
  evaluateMobileSnapshot,
  summarizeResources,
} from "./check-mobile-layout.mjs";

test("classifies same-origin Next.js assets by resource type", () => {
  assert.equal(classifyResource({ url: "https://foodly.test/_next/static/chunks/app.js", initiatorType: "script" }), "script");
  assert.equal(classifyResource({ url: "https://foodly.test/_next/static/css/app.css", initiatorType: "link" }), "stylesheet");
  assert.equal(classifyResource({ url: "https://foodly.test/fonts/iran.woff2", initiatorType: "css" }), "font");
  assert.equal(classifyResource({ url: "https://foodly.test/_next/image?url=%2Fcover.png", initiatorType: "img" }), "image");
});

test("uses transferred bytes and falls back to encoded bytes when transfer size is unavailable", () => {
  const summary = summarizeResources({
    documentTransferSize: 1_200,
    documentEncodedBodySize: 900,
    resources: [
      { url: "https://foodly.test/app.js", initiatorType: "script", transferSize: 0, encodedBodySize: 500 },
      { url: "https://foodly.test/site.css", initiatorType: "link", transferSize: 700, encodedBodySize: 600 },
    ],
  });

  assert.equal(summary.documentBytes, 1_200);
  assert.equal(summary.script, 500);
  assert.equal(summary.stylesheet, 700);
  assert.equal(summary.totalBytes, 2_400);
  assert.equal(summary.requests, 3);
});

test("accepts a mobile page that fits the viewport and stays within budgets", () => {
  const result = evaluateMobileSnapshot({
    viewportWidth: 360,
    documentWidth: 360,
    viewportMeta: "width=device-width, initial-scale=1",
    documentTransferSize: 8_000,
    resources: [
      { url: "https://foodly.test/app.js", initiatorType: "script", transferSize: 80_000 },
      { url: "https://foodly.test/app.css", initiatorType: "link", transferSize: 12_000 },
    ],
  });

  assert.deepEqual(result.violations, []);
});

test("rejects horizontal document overflow", () => {
  const result = evaluateMobileSnapshot({
    viewportWidth: 320,
    documentWidth: 361,
    viewportMeta: "width=device-width, initial-scale=1",
    resources: [],
  });

  assert.match(result.violations.join(" "), /horizontal overflow/);
});

test("rejects missing mobile viewport metadata", () => {
  const result = evaluateMobileSnapshot({
    viewportWidth: 390,
    documentWidth: 390,
    viewportMeta: null,
    resources: [],
  });

  assert.match(result.violations.join(" "), /viewport metadata/);
});

test("rejects a page that exceeds the JavaScript transfer budget", () => {
  const result = evaluateMobileSnapshot({
    viewportWidth: 390,
    documentWidth: 390,
    viewportMeta: "width=device-width, initial-scale=1",
    resources: [
      { url: "https://foodly.test/app.js", initiatorType: "script", transferSize: 950_000 },
    ],
  });

  assert.match(result.violations.join(" "), /script budget exceeded/);
});
