import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({
      viewport: { width, height: 800 },
      permissions: ["clipboard-read", "clipboard-write"],
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    page.on("request", (req) => {
      if (req.url().endsWith("/api/analyze"))
        errors.push("Unexpected API request");
    });
    page.setDefaultTimeout(7000);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const click = (name) => button(name).click();
    const copy = async () =>
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        "\r\n",
        "\n",
      );
    const check = async (stage) => {
      assert.ok(
        await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll("dialog[open],.paper,.task-lines"),
          ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
        stage + " overflow",
      );
      if (process.env.SHOTS)
        await page.screenshot({
          path: "test-results/flow-" + stage + width + ".png",
        });
    };
    await page.goto(process.env.SITE || "http://localhost:3123", {
      waitUntil: "networkidle",
    });
    await click("Try bakery example");
    await click("Analyse request");
    await click("Approve");
    await page
      .locator(".summary")
      .filter({ hasText: "online ordering" })
      .first()
      .click();
    const respond = async (word) => {
      await click("Add reply");
      await page
        .locator(".reply-options button")
        .filter({ hasText: new RegExp("^" + word) })
        .click();
      await click("Preview change");
    };
    await respond("No");
    await click("Apply change");
    await respond("Yes");
    await page.getByText("Scope expansion", { exact: true }).waitFor();
    await check("expansion");
    await click("Apply change");
    await click("Undo");
    assert.equal(await page.locator(".selected .evidence").innerText(), "No");
    await respond("Yes");
    await click("Apply change");
    await click("Client decision history");
    await page
      .locator("dialog summary")
      .filter({ hasText: "Implement online ordering" })
      .click();
    assert.equal(await page.locator("dialog details[open] .step").count(), 3);
    await check("history");
    await click("Close");
    assert.equal(
      await page.evaluate(() => sessionStorage.getItem("briefready.tab.v1")),
      null,
    );
    await page.locator(".project-strip button").first().click();
    await page.getByText("Settings & data", { exact: true }).click();
    await click("Save in tab");
    await click("Close");
    await click("View brief");
    await click("Edit project title");
    await page.getByLabel("Display name").fill("Florence Bakery");
    await click("Save title");
    await click("Email");
    await click("Copy email");
    const email = await copy();
    assert.equal(email, await page.locator(".document-body").innerText());
    assert.match(email, /Subject: Florence Bakery/);
    assert.match(email, /Implement online ordering at launch/);
    assert.doesNotMatch(
      email,
      /Exclude online|Maybe|• Yes|Decision history|Scope expansion|Add a menu page/,
    );
    await check("email");
    const downloaded = page.waitForEvent("download");
    await click("Download compact Markdown");
    const file = await downloaded;
    const doc = await readFile(await file.path(), "utf8");
    assert.equal(file.suggestedFilename(), "florence-bakery-brief.md");
    assert.match(doc, /# Florence Bakery\n\n## Agreed work/);
    assert.match(doc, /Implement online ordering/);
    assert.doesNotMatch(
      doc,
      /Maybe|Scope expansion|Exclude online|Add a menu page|Subject:/,
    );
    await page.reload({ waitUntil: "networkidle" });
    await click("Restore saved review");
    await click("View brief");
    assert.equal(
      await page.locator(".paper h2").innerText(),
      "Florence Bakery",
    );
    assert.match(
      await page.locator(".task-lines").innerText(),
      /Implement online ordering/,
    );
    await click("Reset");
    assert.equal(
      await page.evaluate(() => sessionStorage.getItem("briefready.tab.v1")),
      null,
    );
    await click("More examples");
    await page.getByRole("button", { name: /Photography portfolio/ }).click();
    await click("Analyse request");
    await page
      .locator(".summary")
      .filter({ hasText: "booking system" })
      .waitFor();
    await click("Reset");
    await click("More examples");
    await page.getByRole("button", { name: /School portal/ }).click();
    await click("Analyse request");
    await page.locator(".conflict-pair").waitFor();
    await check("conflict");
    await click("Add reply");
    await page.getByLabel("Exact client reply").fill("8 May");
    assert.equal(
      await page.getByLabel("Decision for the brief").inputValue(),
      "Launch on 8 May.",
    );
    await click("Preview change");
    await click("Apply change");
    await click("View brief");
    assert.match(
      await page.locator(".document-body").innerText(),
      /Launch on 8 May/,
    );
    assert.doesNotMatch(await page.locator(".task-lines").innerText(), /8 May/);
    assert.deepEqual(errors, []);
    console.log(
      "Handoff, scope change, undo, restore, examples and date resolution passed at",
      width,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
