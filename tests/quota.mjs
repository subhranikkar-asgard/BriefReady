import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3124"],
  { env: { ...process.env, GEMINI_API_KEY: "mock-only" } },
);
const serverReady = new Promise((resolve, reject) => {
  server.stdout.on("data", (chunk) => {
    if (chunk.toString().includes("Ready")) resolve();
  });
  server.on("exit", () => reject(Error("Test server exited")));
});
const browser = await chromium.launch(
  process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {},
);
try {
  await serverReady;
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  let calls = 0;
  await page.route("**/api/analyze", async (route) => {
    calls++;
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.fulfill({
      status: 429,
      headers: calls === 1 ? { "Retry-After": "45" } : {},
      json: { error: { code: "rate_limit" } },
    });
  });
  await page.goto("http://127.0.0.1:3124", { waitUntil: "networkidle" });
  await page.locator("#message").fill("Build a shop.");
  const submit = page.getByRole("button", { name: "Analyse request" });
  await submit.evaluate((el) => {
    el.click();
    el.click();
  });
  await page.keyboard.press("Enter");
  await page.getByText(/45 seconds/).waitFor();
  assert.equal(calls, 1);
  await page.getByRole("button", { name: "Retry" }).click();
  await page.getByText(/Try again later/).waitFor();
  assert.equal(calls, 2);
  await page.getByText("Use local rules instead").click();
  await page.locator(".requirements").waitFor();
  assert.equal(calls, 2);
  const failed = await browser.newPage();
  const originalText = "Build a florist website.";
  await failed.goto("http://127.0.0.1:3124", { waitUntil: "networkidle" });
  await failed.locator("#message").fill(originalText);
  let invalid = 0;
  await failed.route("**/api/analyze", (route) =>
    ++invalid === 1
      ? route.fulfill({ status: 504, json: { error: { code: "timeout" } } })
      : route.fulfill({
          status: 200,
          contentType: "application/json",
          body: "{",
        }),
  );
  await failed.getByRole("button", { name: "Analyse request" }).click();
  await failed.getByText(/Analysis timed out/).waitFor();
  await failed.getByRole("button", { name: "Retry" }).click();
  await failed.getByText(/Could not verify the response/).waitFor();
  assert.equal(await failed.locator("#message").inputValue(), originalText);
  assert.equal(await failed.locator(".reviewing").count(), 0);
  await failed.getByRole("button", { name: "Review manually" }).click();
  await failed
    .locator(".next-decision")
    .filter({ hasText: /Manual/ })
    .waitFor();
  console.log(
    "Simulated timeout, malformed JSON, retry and manual recovery passed",
  );
  // A transport that ignores cancellation must not replace a newer review.
  const stale = await browser.newPage();
  stale.setDefaultTimeout(6000);
  stale.on("dialog", (d) => d.accept());
  await stale.addInitScript(() => {
    const original = window.fetch;
    window.fetch = async (url, opts) => {
      if (url !== "/api/analyze") return original(url, opts);
      const text = JSON.parse(opts.body).text;
      const answer = () =>
        Response.json({
          source: "Gemini",
          items: [
            {
              id: crypto.randomUUID(),
              revision: 0,
              status: "pending",
              kind: "work",
              statement: text,
              topic: "Website",
              question: null,
              priority: "scope",
              flags: [],
              quotes: [text],
              evidence: [
                {
                  sourceId: "original",
                  start: 0,
                  end: text.length,
                  quote: text,
                },
              ],
            },
          ],
        });
      if (text === "Build a map.")
        return new Promise((resolve) => {
          window.finishFirst = () => resolve(answer());
        });
      if (!navigator.onLine) throw new TypeError("offline");
      return answer();
    };
  });
  await stale.goto("http://127.0.0.1:3124", { waitUntil: "networkidle" });
  const press = (name) =>
    stale.getByRole("button", { name, exact: true }).press("Enter");
  const message = stale.locator("#message");
  await message.fill("Build a map.");
  await press("Analyse request");
  await stale.waitForFunction(() => !!window.finishFirst);
  await press("Cancel analysis");
  await message.fill("Build a museum website.");
  await stale.context().setOffline(true);
  await press("Analyse request");
  await stale.getByText(/Analysis unavailable/).waitFor();
  assert.equal(await message.inputValue(), "Build a museum website.");
  await stale.context().setOffline(false);
  await press("Retry");
  await press("Edit");
  await stale.getByLabel("Statement").fill("Build a museum website");
  await press("Save for review");
  await stale.evaluate(async () => {
    window.finishFirst();
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
  });
  assert.equal(
    await stale
      .locator(".summary")
      .filter({ hasText: /museum website/ })
      .count(),
    1,
  );
  assert.doesNotMatch(await stale.locator("main").innerText(), /Build a map/);
  await press("View brief");
  await stale.locator(".document-body").waitFor();
  console.log(
    "Cancelled late response, offline retry, keyboard edit and brief passed",
  );
  console.log(
    "Duplicate guard, 429 with and without delay, retry and local fallback passed",
  );
} finally {
  server.kill();
  await browser.close();
}
