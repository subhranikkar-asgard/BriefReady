import { chromium } from "playwright";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
const root = process.env.SITE || "http://127.0.0.1:3123";
const dir = "test-results/fight/";
await mkdir(dir, { recursive: true });
const page = await browser.newPage({
  reducedMotion: "reduce",
  viewport: { width: 390, height: 844 },
});
const errors = [],
  requests = [];
page.on("dialog", (d) => d.accept());
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (r) => {
  if (r.url().endsWith("api/analyze")) requests.push(r.url());
});
page.on("console", (m) => {
  if (m.type() === "error") console.log("console", m.text().slice(0, 160));
});
const btn = (name) => page.getByRole("button", { name, exact: true }).first();
const click = (name) => btn(name).click();
const input = page.locator("#message"),
  preview = page.getByLabel("Review text");
const load = (name, buffer) =>
  page
    .locator('input[type="file"][accept*="docx"]')
    .setInputFiles({
      name,
      buffer: Buffer.from(buffer),
      mimeType: "application/octet-stream",
    });
const shot = (name) => page.screenshot({ path: dir + name + ".png" });
page.setDefaultTimeout(22000);
try {
  await page.goto(root, { waitUntil: "networkidle" });
  await input.fill("Preserve me.");
  await page.evaluate(() => {
    window.SpeechRecognition = window.webkitSpeechRecognition = undefined;
  });
  await click("Voice input");
  await click("Start recording");
  await page.getByText(/unavailable in this browser/).waitFor();
  await click("Cancel");
  await page.evaluate(() => {
    window.SpeechRecognition = class {
      start() {
        this.onerror({ error: "not-allowed" });
      }
      abort() {}
    };
  });
  await click("Voice input");
  await click("Start recording");
  await page.getByText(/Microphone access denied/).waitFor();
  await click("Cancel");
  assert.equal(await input.inputValue(), "Preserve me.");
  await page.evaluate(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({ results: [[{ transcript: "Add a cart." }]] });
      }
      stop() {
        this.onend();
      }
      abort() {}
    };
  });
  await click("Voice input");
  assert.equal(await preview.inputValue(), "");
  await click("Start recording");
  await page.getByText("Recording…", { exact: true }).waitFor();
  await click("Cancel");
  assert.equal(await input.inputValue(), "Preserve me.");
  await click("Voice input");
  await click("Start recording");
  await click("Stop recording");
  assert.equal(await preview.inputValue(), "Add a cart.");
  await preview.fill("Add a menu.");
  await click("Add to request");
  assert.equal(await input.inputValue(), "Preserve me.\nAdd a menu.");
  console.log(
    "Simulated speech, stop, cancel, edit, permission denial and unsupported passed",
  );
  for (const [name, buf] of [
    ["bad.pdf", "not PDF"],
    ["bad.docx", "PKbad"],
    ["bad.txt", Buffer.from([255, 254])],
    ["large.txt", Buffer.alloc(5 * 1024 * 1024 + 1)],
    ["oops.exe", "no"],
  ]) {
    await load(name, buf);
    await page.locator("dialog[open] [role=alert]").waitFor();
    await click("Cancel");
  }
  const doc = await browser.newPage();
  await doc.setContent("<p></p>");
  await load("scan.pdf", await doc.pdf());
  await page.getByText(/No readable text/).waitFor();
  await click("Cancel");
  await doc.setContent(
    "<p>Create a shop.</p><p style='break-before:page'>Include a contact form.</p>",
  );
  await load("source.pdf", await doc.pdf());
  await preview.waitFor();
  assert.match(
    await preview.inputValue(),
    /Create a shop\.\nInclude a contact form\./,
  );
  await page.getByText(/Source references/).click();
  await page.getByText("Page 2", { exact: true }).waitFor();
  await shot("import");
  await click("Cancel");
  assert.equal(await input.inputValue(), "Preserve me.\nAdd a menu.");
  await input.fill("");
  await load("source.pdf", await doc.pdf());
  await click("Add to request");
  await load(
    "notes.docx",
    zipSync({
      "[Content_Types].xml": strToU8(
        '<Types><Override ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      ),
      "word/document.xml": strToU8(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Add a gallery.</w:t></w:r></w:p></w:body></w:document>',
      ),
    }),
  );
  await preview.waitFor();
  assert.equal(await preview.inputValue(), "Add a gallery.");
  await click("Add to request");
  await load("notes.txt", "Budget is ₹40,000.\nNo booking system.");
  await click("Add to request");
  assert.equal(requests.length, 0);
  await click("Analyse request");
  for (const [phrase, ref] of [
    ["contact form", "Page 2"],
    ["gallery", "Paragraph 1"],
    ["booking system", "Line 2"],
  ]) {
    await page.locator(".summary").filter({ hasText: phrase }).first().click();
    assert.match(
      await page.locator(".selected .evidence").first().innerText(),
      new RegExp(ref),
    );
  }
  console.log(
    "Text PDF, DOCX, transcript, references, scan and malformed import checks passed",
  );
  for (const [lang, text, word] of [
    [
      "bn",
      "একটি ওয়েবসাইট তৈরি করুন। অনলাইন পেমেন্ট নয়। বাজেট ₹40,000। লঞ্চ 12 মে 2027।",
      "সম্মত কাজ",
    ],
    [
      "hi",
      "एक वेबसाइट बनाएं। ऑनलाइन भुगतान नहीं। बजट ₹40,000। लॉन्च 12 मई 2027।",
      "स्वीकृत कार्य",
    ],
    [
      "en",
      "Build a website. No online payments. Budget is ₹40,000. Launch 12 May 2027.",
      "Agreed work",
    ],
    [
      "bn",
      "Build a website. ऑनलाइन भुगतान नहीं। বাজেট ₹40,000। Launch 12 May 2027.",
      "সম্মত কাজ",
    ],
  ]) {
    await click("Reset");
    await input.fill(text);
    await page.getByLabel("Output language").selectOption(lang);
    await click("Analyse request");
    await click("Manage scope");
    await click("Requirements");
    await click("Approve visible");
    await click("Close");
    await click("View brief");
    const brief = await page.locator(".document-body").innerText();
    console.log(lang, brief);
    assert.ok(
      brief.includes(word) &&
        brief.includes("₹40,000") &&
        brief.includes("2027"),
    );
    assert.ok(/নয়|नहीं|No online payments/.test(brief));
    assert.doesNotMatch(brief, /launch date|বাজেট কত|बजट कितना/);
    await shot("lang-" + lang);
    await click("Edit & export");
    const download = page.waitForEvent("download", { timeout: 55000 });
    await click("Download PDF");
    await (
      await download
    ).saveAs(
      dir +
        (text.includes("website") && lang === "bn" ? "mixed" : lang) +
        ".pdf",
    );
    await click("Close");
  }
  assert.deepEqual(errors, []);
  assert.equal(requests.length, 0);
  console.log("Language and PDF downloads passed");
} catch (e) {
  await shot("input-failure");
  console.log((await page.locator("body").innerText()).slice(-680), errors);
  throw e;
} finally {
  await browser.close();
}
