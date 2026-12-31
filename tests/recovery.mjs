import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
  });
  page.on("dialog", (d) => d.accept());
  page.setDefaultTimeout(6000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  let calls = 0;
  await page.route("**/api/analyze", async (route) => {
    const id = ++calls;
    if (id === 1) await new Promise((r) => setTimeout(r, 1300));
    await route
      .fulfill({
        status: id === 1 ? 200 : 429,
        json: id === 1 ? { items: [] } : { error: { code: "rate_limit" } },
      })
      .catch(() => {});
  });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw Error("Denied in test");
        },
      },
    }),
  );
  await page.goto(process.env.SITE, { waitUntil: "networkidle" });
  await click("Try bakery example");
  await click("Analyse request");
  await click("Reset");
  const input = page.locator("#message");
  await input.fill("Show the winter menu.");
  await page.waitForTimeout(1600);
  assert.equal(await input.inputValue(), "Show the winter menu.");
  await click("Analyse request");
  await page.getByText(/Gemini request limit/).waitFor();
  assert.equal(await input.inputValue(), "Show the winter menu.");
  await click("Review manually");
  await click("Add item");
  await page.locator("dialog textarea").first().press("Control+a");
  await click("Use selection");
  await click("Save for review");
  await click("Approve");
  await click("Add reply");
  await page.getByLabel("Exact client reply").fill("No winter menu at launch.");
  await page.locator("dialog select").selectOption("exclusion");
  await click("Preview change");
  await click("Cancel");
  await page.waitForTimeout(150);
  assert.equal(
    (await page.evaluate(() => document.activeElement.innerText)).trim(),
    "Add reply",
  );
  await click("View brief");
  await click("Copy brief");
  assert.match(
    await page.getByLabel("Copy manually").inputValue(),
    /Show the winter menu/,
  );
  assert.equal(calls, 2);
  await click("Reset");
  await input.fill("Show opening hours.");
  await click("Review manually");
  assert.equal(calls, 2);
  console.log(
    "Simulated recovery, manual, focus and clipboard passed",
    new Date().toISOString(),
  );
} finally {
  await browser.close();
}
