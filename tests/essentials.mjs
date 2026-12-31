import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  page.setDefaultTimeout(5000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("http://127.0.0.1:3123", { waitUntil: "networkidle" });
  await page
    .locator("#message")
    .fill(
      "Build a website. Launch on 15 February. We will send the photographs.",
    );
  await click("Analyse request");
  await page.locator(".summary").filter({ hasText: "photographs" }).click();
  await page.locator(".evidence").first().click();
  assert.equal(
    await page.locator("mark").innerText(),
    "We will send the photographs.",
  );
  await click("Return to decision");
  assert.ok(
    await page
      .locator(".selected .summary")
      .evaluate((el) => el === document.activeElement),
  );
  await click("Approve");
  await page.locator(".requirements summary").click();
  await page.getByLabel("Budget status").selectOption("To be decided later");
  await page
    .getByLabel("Additional requirements status")
    .selectOption("Not applicable");
  await page.locator(".summary").filter({ hasText: "Which year" }).click();
  await click("Add reply");
  await page.keyboard.press("Escape");
  assert.equal(
    await page.evaluate(() => document.activeElement.innerText.trim()),
    "Add reply",
  );
  await page.keyboard.press("Enter");
  await page.getByLabel("Exact client reply").fill("2027");
  await click("Preview change");
  await click("Apply change");
  await click("View brief");
  await click("Copy brief");
  const brief = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(brief, /Budget — To be decided later/);
  assert.match(brief, /Additional requirements — Not applicable/);
  assert.match(brief, /Launch on 15 February 2027/);
  await click("Copy questions");
  assert.doesNotMatch(
    await page.evaluate(() => navigator.clipboard.readText()),
    /budget|additional requirements|which year/i,
  );
  console.log(
    "Mobile evidence, focus, dispositions, year reply and copy passed",
  );
} finally {
  await browser.close();
}
