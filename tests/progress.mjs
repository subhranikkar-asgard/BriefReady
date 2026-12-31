import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3124"],
  { env: { ...process.env, GEMINI_API_KEY: "mock-only" } },
);
try {
  await new Promise((resolve, reject) => {
    server.stdout.on("data", (chunk) => {
      if (chunk.toString().includes("Ready")) resolve();
    });
    server.on("exit", () => reject(Error("Test server unavailable")));
  });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    await page.route("**/api/analyze", async (route) => {
      await new Promise((r) => setTimeout(r, 1700));
      await route.abort().catch(() => {});
    });
    await page.goto("http://127.0.0.1:3124", {
      waitUntil: "networkidle",
      timeout: 60000,
    });
    await page.locator("#message").fill("Show menus.");
    await page.getByRole("button", { name: "Analyse request" }).click();
    await page.locator(".project-label .skeleton").waitFor();
    await page.getByRole("button", { name: "Cancel analysis" }).click();
    assert.equal(await page.locator("#message").inputValue(), "Show menus.");
    assert.equal(await page.locator(".project-label .skeleton").count(), 0);
    console.log("Cancellation retained input and dismissed busy state");
  } finally {
    await browser.close();
  }
} finally {
  server.kill();
}
