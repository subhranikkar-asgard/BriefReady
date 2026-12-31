import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.env.SITE || "http://localhost:3123";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1360, 360, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.url().includes("/api/analyze"))
        errors.push("unexpected provider request");
    });
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const shot = async (name) => {
      await page.waitForTimeout(450);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflow",
      );
      if (process.env.SHOTS)
        await page.screenshot({
          path: "test-results/" + name + width + ".png",
          fullPage: true,
        });
    };
    await page.goto(url, { waitUntil: "networkidle" });
    await shot("home");
    await click("Try bakery example");
    await click("Analyse request");
    await click("Approve");
    await page.locator(".summary").filter({ hasText: "menu page" }).click();
    await click("Approve");
    await page
      .locator(".summary")
      .filter({ hasText: "online ordering" })
      .click();
    await shot("review");
    await click("Add reply");
    await page
      .getByLabel("Exact client reply")
      .fill("Menu only for launch. We’ll take orders by phone.");
    await page.locator("dialog select").selectOption("exclusion");
    await click("Preview change");
    await shot("preview");
    await click("Apply change");
    await shot("applied");
    await click("View brief");
    await click("Copy brief");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(copied, /Online ordering excluded at launch/);
    assert.match(copied, /Add a menu page/);
    assert.match(copied, /target launch date/);
    await shot("brief");
    page.on("dialog", (d) => d.accept());
    await click("Reset");
    await page.locator("#message").fill("Launch on 3 May. Launch on 8 May.");
    await click("Analyse request");
    await page.locator(".evidence").nth(1).click();
    assert.equal(await page.locator("mark").innerText(), "Launch on 8 May.");
    await shot("conflict");
    await click("Reset");
    await page.locator("#message").fill("Show our opening hours.");
    await click("Review manually");
    await click("Add item");
    await page.locator("dialog textarea").first().press("Control+a");
    await click("Use selection");
    await click("Save for review");
    await click("Approve");
    await click("View brief");
    assert.match(
      await page.locator(".output").first().innerText(),
      /opening hours/,
    );
    assert.deepEqual(errors, []);
    console.log("passed", width);
    await page.close();
  }
} finally {
  await browser.close();
}
