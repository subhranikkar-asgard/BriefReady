import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";

const engine = process.argv[2] || "chromium";
const browser = await { chromium, firefox, webkit }[engine].launch(
  engine === "chromium" && process.env.CHROME_CHANNEL
    ? { channel: process.env.CHROME_CHANNEL }
    : {},
);
console.log(engine, browser.version());
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (/content security policy/i.test(m.text()))
      errors.push(m.text().slice(0, 150));
  });
  page.on("dialog", (d) => d.accept());
  page.setDefaultTimeout(30000);
  const click = (name) => page.getByRole("button", { name, exact: true }).tap();
  const scan = async (stage) => {
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      stage,
    );
    if (engine !== "chromium") return;
    await page.addScriptTag({
      path: createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
    });
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
          },
        })
      ).violations.map((v) => [v.id, v.nodes.length, v.nodes[0].target]),
    );
    assert.deepEqual(violations, [], stage + " accessibility scan");
  };
  await page.goto(process.env.SITE || "http://127.0.0.1:3123", {
    waitUntil: "networkidle",
  });
  if (await page.locator(".switch-mode").count())
    await page.locator(".switch-mode").click();
  await scan("request");
  await click("More examples");
  await click("Try restaurant tutorial");
  const saved = () =>
    page.locator(".save-state").filter({ hasText: /Saved/ }).waitFor();
  await saved();
  await click("Analyse request");
  await page
    .locator(".summary")
    .filter({ hasText: /prepaid online deposit/ })
    .first()
    .tap();
  await scan("review");
  await click("Add reply");
  await page.keyboard.press("Escape");
  await page.locator("dialog[open]").waitFor({ state: "hidden" });
  assert.equal(
    await page.evaluate(() => document.activeElement.innerText.trim()),
    "Add reply",
  );
  await click("Add reply");
  await scan("dialog");
  await page
    .getByLabel("Exact client reply")
    .fill("Take deposits at the restaurant. No online payments.");
  await click("Preview change");
  await click("Apply change");
  await page
    .locator(".summary")
    .filter({ hasText: /Budget under/ })
    .first()
    .tap();
  await click("Approve");
  await saved();
  if (process.env.ROLLBACK_SITE) {
    const previous = new URL(process.env.ROLLBACK_SITE);
    assert.equal(previous.hostname, "127.0.0.1");
    // Keep IndexedDB on the same origin while swapping the served build.
    await page.route("http://127.0.0.1:3123/**", (route) => {
      const url = new URL(route.request().url());
      url.host = previous.host;
      return route.continue({ url: url.href });
    });
  }
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".project-strip button").first().tap();
  await page
    .locator(".box .link-action")
    .filter({ hasText: /Sample · Restaurant/ })
    .first()
    .tap();
  await click("View brief");
  await scan("brief");
  const body = await page.locator(".document-body").innerText();
  assert.match(body, /₹40,000/);
  assert.match(body, /No online payments/);
  assert.match(body, /launch date/i);
  const download = page.waitForEvent("download");
  await click(
    process.env.ROLLBACK_SITE
      ? "Download Markdown"
      : "Download compact Markdown",
  );
  const markdown = await readFile(await (await download).path(), "utf8");
  assert.match(markdown, /No online payments/);
  assert.match(markdown, /₹40,000/);
  if (!process.env.ROLLBACK_SITE) {
    await click("Edit & export");
    await page.getByLabel("Document title").waitFor();
    assert.equal(
      await page.locator("iframe,article.print-document").count(),
      0,
    );
    const file = page.waitForEvent("download", { timeout: 55000 });
    await click("Download PDF");
    assert.equal(
      (await readFile(await (await file).path())).subarray(0, 5).toString(),
      "%PDF-",
    );
    await click("Preview document");
    assert.match(
      await page.locator("article.print-document").innerText(),
      /No online payments/,
    );
    await scan("export");
    assert.ok(
      await page
        .locator(".export-center")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    );
    await click("Close preview");
    assert.equal(
      await page.locator("iframe,article.print-document").count(),
      0,
    );
    await click("Close");
  }
  if (engine === "chromium" && !process.env.SITE?.startsWith("https:")) {
    await page.evaluate(() =>
      sessionStorage.setItem("briefready.tab.v1", "broken"),
    );
    await page.reload({ waitUntil: "networkidle" });
    await click("Restore saved review");
    await page
      .getByText(/could not be verified/)
      .first()
      .waitFor();
    await click("Discard");
    await page.locator(".project-strip button").first().tap();
    await page
      .locator(".box .link-action")
      .filter({ hasText: /Sample · Restaurant/ })
      .first()
      .tap();
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException("Full", "QuotaExceededError");
      };
    });
    if (!process.env.ROLLBACK_SITE) {
      await page.locator(".project-strip button").first().click();
      await page.getByText("Settings & data", { exact: true }).click();
    }
    await click("Save in tab");
    if (!process.env.ROLLBACK_SITE) await click("Close");
    await page
      .getByText(/Tab storage is unavailable/)
      .first()
      .waitFor();
    await click("View brief");
    assert.match(await page.locator(".document-body").innerText(), /₹40,000/);
  }
  assert.deepEqual(errors, []);
  console.log("Restaurant recovery and export passed");
} finally {
  await browser.close();
}
