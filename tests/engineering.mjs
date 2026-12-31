import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";

const engine = process.argv[2] || "chromium";
const browser = await { chromium, firefox, webkit }[engine].launch();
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
  await page.locator(".project-strip button").first().tap();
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
  await click("Download Markdown");
  const markdown = await readFile(await (await download).path(), "utf8");
  assert.match(markdown, /No online payments/);
  assert.match(markdown, /₹40,000/);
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
    await click("Save in tab");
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
