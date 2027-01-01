import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await b.newContext({ reducedMotion: "reduce" });
  const page = async () => {
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    p.on("dialog", (d) =>
      d.accept(d.type() === "prompt" ? "Edited project" : undefined),
    );
    await p.goto(process.env.SITE || "http://127.0.0.1:3123", {
      waitUntil: "networkidle",
      timeout: 60000,
    });
    return p;
  };
  const a = await page();
  const saved = (p) =>
    p.locator(".save-state").filter({ hasText: /Saved/ }).waitFor();
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const projects = (p) => p.locator(".project-strip button").first().click();
  const fill = (p, text) => p.locator("#message").fill(text);
  await fill(a, "First");
  await fill(a, "First draft");
  await saved(a);
  const c = await page();
  await projects(c);
  await click(c, "First draft");
  await fill(a, "Tab A");
  await saved(a);
  await fill(c, "Tab B");
  await click(c, "Save as copy");
  await saved(c);
  await projects(c);
  await c.getByText("Tab A", { exact: true }).first().waitFor();
  await c.getByText("Tab B", { exact: true }).first().waitFor();
  await c.locator(".project-actions summary").first().click();
  await click(c, "Rename");
  await c.getByText("Edited project", { exact: true }).first().waitFor();
  await click(c, "Archive");
  await c.getByLabel("Project filter").selectOption("Archived");
  await c.locator(".project-actions summary").first().click();
  await click(c, "Unarchive");
  await c.getByLabel("Project filter").selectOption("Active");
  await c.getByLabel("Search projects").fill("Edited");
  await c.locator(".project-actions summary").first().click();
  await click(c, "Delete");
  await c.getByLabel("Search projects").fill("");
  await c.getByText("Tab A", { exact: true }).first().waitFor();
  console.log("rapid save, two tabs, rename, archive, filters, delete passed");
  await c.locator("summary").filter({ hasText: "Settings & data" }).click();
  await click(c, "Clear project data");
  await c.reload({ waitUntil: "networkidle" });
  await projects(c);
  await c.getByText(/No matching drafts/).waitFor();
  await click(c, "Close");
  await c.evaluate(() => {
    const orig = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "projects")
        throw new DOMException("Test", "QuotaExceededError");
      return orig.apply(this, args);
    };
  });
  await fill(c, "Unsaved copy");
  await c
    .getByText(/Cannot save this draft/)
    .first()
    .waitFor();
  assert.equal(await c.locator("#message").inputValue(), "Unsaved copy");
  const download = c.waitForEvent("download");
  await click(c, "Export unsaved JSON");
  await download;
  console.log("clear, failure and JSON recovery passed");
} finally {
  await b.close();
}
