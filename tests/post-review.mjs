import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
const dir = "test-results/" + (process.env.BR_RUN || "post-review");
await mkdir(dir, { recursive: true });
const page = await browser.newPage({
  reducedMotion: "reduce",
  viewport: { width: 1366, height: 880 },
});
const button = (name) =>
  page.getByRole("button", { name, exact: true }).first();
const click = (name) => button(name).click();
const shot = (file) => page.screenshot({ path: dir + "/" + file + ".png" });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(20000);
try {
  await page.goto(process.env.SITE || "http://127.0.0.1:3123", {
    waitUntil: "networkidle",
  });
  await shot("request");
  await page
    .locator("#message")
    .fill("Build a website. Add a catalog. Launch ASAP.");
  await click("Analyse request");
  await page.locator(".reviewing").waitFor();
  await shot("review");
  await click("Open Questions");
  const question = "What is the exact go-live date for the catalog?";
  const questions = page.locator(".studio-body .box textarea");
  await questions.first().waitFor();
  const values = await questions.evaluateAll((list) =>
    list.map((x) => x.value),
  );
  const index = values.findIndex((q) => /launch date|delivery date/i.test(q));
  assert.ok(index >= 0, JSON.stringify(values));
  await questions.nth(index).fill(question);
  await click("Close");
  await page.locator(".summary").filter({ hasText: question }).first().click();
  await click("Edit");
  const editor = page.getByLabel("Question for the client");
  const actual = await editor.inputValue();
  await shot("editor");
  await click("Save for review");
  await click("View brief");
  await shot("brief");
  await click("Edit & export");
  const name = "বাংলা প্রকল্প";
  await page.getByLabel("Document title").fill(name);
  const wait = page.waitForEvent("download");
  await click("Download PDF");
  const pdf = await wait;
  await pdf.saveAs(dir + "/title.pdf");
  await click("Preview document");
  const preview = page.locator("article.print-document");
  const body = await preview.innerText();
  assert.ok(body.includes(name));
  for (const width of [1366, 360]) {
    await page.setViewportSize({ width, height: 880 });
    await preview.scrollIntoViewIfNeeded();
    await shot("export-" + width);
    assert.ok(
      await page
        .locator("dialog[open]")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
  }
  console.log({
    actual,
    exportedQuestion: body.includes(question),
    filename: pdf.suggestedFilename(),
  });
  assert.equal(actual, question);
  assert.ok(body.includes(question));
  assert.equal(pdf.suggestedFilename(), "Client-বাংলা-প্রকল্প.pdf");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
