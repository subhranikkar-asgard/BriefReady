// Test the suggestions UI with intercepted responses only. No provider calls.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3139"],
  { env: { ...process.env, GEMINI_API_KEY: "test-only" } },
);
const ready = new Promise((resolve, reject) => {
  server.stdout.on("data", (chunk) => {
    if (String(chunk).includes("Ready")) resolve();
  });
  server.on("exit", () => reject(Error("Test server stopped")));
});
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
try {
  await ready;
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.on("dialog", (dialog) => dialog.accept());
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const calls = [];
  await page.route("**/api/analyze", (route) => {
    const data = route.request().postDataJSON();
    calls.push(data);
    if (calls.length === 1)
      return route.fulfill({
        status: 429,
        json: { error: { code: "rate_limit" } },
      });
    return route.fulfill({
      json: {
        source: "Gemini",
        suggestions:
          data.purpose === "steps"
            ? ["Draft the layout", "Check the menu", "Review contrast"]
            : ["1. Start with the first available deliverable."],
      },
    });
  });
  await page.goto("http://127.0.0.1:3139", { waitUntil: "networkidle" });
  await page.locator(".switch-mode").click();
  await page.locator("#message").fill("Build a website. Add a catalog. I will send the photos.");
  await click("Analyse request");
  await click("Open Requirements");
  await page.getByPlaceholder("Internal only").first().fill("PRIVATE-X");
  await click("Approve visible");
  await click("Close");
  await click("View brief");
  await click("Open task workspace");
  await click("Ask Gemini what’s next");
  await page.getByText(/Gemini is busy/).waitFor();
  await click("Ask Gemini what’s next");
  await page.getByText("Start with the first available deliverable.").waitFor();
  await page.locator(".tk-next .tk-name").click();
  await click("Suggest subtasks");
  await click("Add");
  await click("Dismiss");
  await page
    .locator(".tk")
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await page.getByLabel("New subtask").fill("Test contrast");
  await click("Add step");
  assert.equal(calls.length, 3);
  assert.doesNotMatch(JSON.stringify(calls), /PRIVATE-X/);
  const body = await page.locator(".tk").innerText();
  assert.match(body, /Draft the layout/);
  assert.match(body, /Test contrast/);
  assert.doesNotMatch(body, /Check the menu/);
  console.log(
    "Simulated planner UI: rate limit, recommendation, selective acceptance, dismissal, editing and privacy passed",
  );
} finally {
  server.kill();
  await browser.close();
}
