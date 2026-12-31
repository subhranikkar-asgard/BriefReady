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
const browser = await chromium.launch({ channel: "chrome" });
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
  console.log(
    "Duplicate guard, 429 with and without delay, retry and local fallback passed",
  );
} finally {
  server.kill();
  await browser.close();
}
