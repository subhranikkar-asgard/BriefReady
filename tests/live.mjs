import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const url = process.env.SITE || "http://localhost:3123";
  await page.goto(url, { waitUntil: "networkidle" });
  assert.match(
    await page.locator(".mode").innerText(),
    /Gemini/,
    "Gemini key is not configured on this deployment",
  );
  const token = "Orchid-" + Date.now();
  const text =
    "Build a landing page for " +
    token +
    ". I will send the illustrations. Maybe add online reservations later.";
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/analyze")) calls++;
  });
  await page.locator("#message").fill(text);
  const result = page.waitForResponse((r) => r.url().endsWith("/api/analyze"));
  await page.getByRole("button", { name: "Analyse request" }).click();
  const response = await result;
  const data = await response.json();
  assert.equal(response.status(), 200, data.error?.code);
  assert.ok(data.items.every((i) => i.status === "pending"));
  assert.ok(
    data.items.some((i) =>
      i.evidence.some(
        (e) =>
          e.quote.includes(token) && text.slice(e.start, e.end) === e.quote,
      ),
    ),
  );
  await page.locator(".selected").waitFor();
  assert.equal(calls, 1);
  console.log(
    "Verified one Gemini request with fresh evidence and",
    data.items.length,
    "pending items",
  );
} finally {
  await browser.close();
}
