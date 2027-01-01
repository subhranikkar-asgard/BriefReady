import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1360, height: 970 },
    deviceScaleFactor: 0.78,
    permissions: ["clipboard-write", "clipboard-read"],
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => p.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const select = (phrase) =>
    p.locator(".summary").filter({ hasText: phrase }).first().click();
  const shot = async (name) => {
    if (process.env.SHOTS)
      await p.screenshot({
        path: "test-results/context-" + name + ".png",
        fullPage: true,
      });
  };
  const run = async (word, expected) => {
    await click("Add reply");
    await p.getByLabel("Exact client reply").fill(word);
    assert.equal(
      await p.getByLabel("Decision for the brief").inputValue(),
      expected,
    );
    await click("Preview change");
    assert.equal(await p.locator(".decision-result").innerText(), expected);
    await click("Apply change");
  };
  p.setDefaultTimeout(12000);
  await p.goto(process.env.SITE || "http://localhost:3123", {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  await click("More examples");
  await p.getByRole("button", { name: /School portal/ }).click();
  await click("Analyse request");
  await run("8 May", "Launch on 8 May.");
  for (const phrase of [
    "Build a school portal",
    "Display the term dates",
    "The school office",
  ]) {
    await select(phrase);
    await click("Approve");
  }
  await select("Who gives final approval?");
  const decision = "The client’s director gives final approval.";
  await run("my director", decision);
  await click("View brief");
  await p.waitForTimeout(1350);
  await shot("desktop");
  const doc = p.locator(".document-body");
  const copy = async () =>
    (await p.evaluate(() => navigator.clipboard.readText())).replaceAll(
      "\r\n",
      "\n",
    );
  const text = await doc.innerText();
  assert.ok(text.includes(decision));
  assert.doesNotMatch(text, /Who gives final approval|• my director/i);
  assert.doesNotMatch(await p.locator(".task-lines").innerText(), /director/);
  assert.equal(
    await p.locator(".answer-pair blockquote").innerText(),
    "my director",
  );
  assert.match(text, /project budget or budget range for the portal/i);
  assert.match(text, /additional requirements or features for the portal/i);
  assert.equal(await p.locator(".brief-ring b").innerText(), "8");
  assert.equal(await p.locator(".chart-key button").count(), 5);
  await click("Copy brief");
  assert.equal(await copy(), text);
  await click("Next answer");
  assert.equal(await p.locator(".answer-pair blockquote").innerText(), "8 May");
  await click("Show client answer for " + decision);
  assert.equal(
    await p.locator(".answer-pair blockquote").innerText(),
    "my director",
  );
  await p
    .locator(".chart-key button")
    .filter({ hasText: "Final approval" })
    .click();
  assert.equal(
    await p.evaluate(() => document.activeElement.innerText),
    "Final approval",
  );
  await click("Email");
  await click("Copy email");
  assert.equal(await copy(), await doc.innerText());
  assert.ok((await copy()).includes(decision));
  const downloaded = p.waitForEvent("download");
  await click("Download compact Markdown");
  const file = await downloaded;
  assert.ok((await readFile(await file.path(), "utf8")).includes(decision));
  await click("Client brief");
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await p
      .locator(".ring-sweep")
      .evaluate((e) => getComputedStyle(e).animationName),
    "none",
  );
  for (const width of [1024, 820, 390, 360, 320]) {
    await p.setViewportSize({ width, height: 810 });
    await p.evaluate(() => window.scrollTo(0, 0));
    if (width === 390 || width === 820) await shot("width" + width);
    assert.ok(
      await p.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll(
            ".overview,.paper,.chart-layout,.answer-pair",
          ),
        ].every((e) => e.scrollWidth <= e.clientWidth + 1),
      ),
      width + "px overflow",
    );
  }
  await p
    .getByRole("button", { name: /Review question Should we include fee/ })
    .click();
  assert.match(
    await p.locator(".selected .summary").innerText(),
    /fee collection/,
  );
  assert.deepEqual(errors, []);
  console.log(
    "School approval, chart, linked replies, all copy formats, reduced motion and narrow screens passed",
  );
} finally {
  await browser.close();
}
