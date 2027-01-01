import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, word, expected] of [
    [1440, "Yes", "Implement online ordering at launch."],
    [360, "No", "Exclude online ordering from launch."],
    [390, "Later", "Defer online ordering to a future phase."],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 360 ? 700 : 880 },
      permissions: ["clipboard-read", "clipboard-write"],
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(6000);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const click = (name) => button(name).click();
    const capture = async (label) => {
      assert.equal(
        await page
          .locator("dialog[open]")
          .evaluate((d) => d.scrollWidth <= d.clientWidth),
        true,
      );
      if (process.env.SHOTS)
        await page.screenshot({
          path: "test-results/answer-" + label + width + ".png",
        });
    };
    let calls = 0;
    page.on("request", (r) => {
      if (r.url().endsWith("/api/analyze")) calls++;
    });
    await page.goto(process.env.SITE || "http://localhost:3123", {
      waitUntil: "networkidle",
    });
    await click("Try bakery example");
    await click("Analyse request");
    await click("Approve");
    await page
      .locator(".summary")
      .filter({ hasText: "online ordering" })
      .click();
    await click("Add reply");
    const raw = page.getByLabel("Exact client reply");
    const field = page.getByLabel("Decision for the brief");
    const preview = button("Preview change");
    const quick = (s) =>
      page
        .locator(".reply-options button")
        .filter({ hasText: new RegExp("^" + s) })
        .click();
    assert.equal(await page.locator("dialog select").count(), 0);
    await quick("Yes");
    assert.equal(
      await field.inputValue(),
      "Implement online ordering at launch.",
    );
    await field.fill("");
    assert.ok(await preview.isDisabled());
    await field.fill("Yes!");
    assert.ok(await preview.isDisabled());
    await field.fill("Enable online ordering for the launch.");
    await preview.click();
    assert.match(
      await page.locator(".checklist-preview").innerText(),
      /Added.*Enable online ordering/,
    );
    await page
      .locator("dialog[open]")
      .getByRole("button", { name: "Edit" })
      .click();
    assert.equal(
      await field.inputValue(),
      "Enable online ordering for the launch.",
    );
    await quick("No");
    assert.equal(
      await field.inputValue(),
      "Exclude online ordering from launch.",
    );
    await click("Custom reply");
    await raw.fill("Maybe later");
    await page.locator("dialog select").selectOption("work");
    assert.ok(await preview.isDisabled());
    if (word === "Yes") await raw.fill(word);
    else await quick(word);
    assert.equal(await page.locator("dialog select").count(), 0);
    assert.equal(await field.inputValue(), expected);
    assert.equal(await raw.inputValue(), word);
    await capture("input");
    await preview.click();
    await capture("preview");
    const impact = await page.locator(".checklist-preview").innerText();
    assert.ok(
      word === "Yes"
        ? impact.includes("Added " + expected)
        : impact.includes("No checklist change"),
    );
    await click("Apply change");
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    assert.equal(await page.locator(".selected .evidence").innerText(), word);
    await click("View brief");
    const tasks = await page.locator(".output").first().innerText();
    assert.equal(
      tasks,
      "☐ Build a bakery website." + (word === "Yes" ? "\n☐ " + expected : ""),
    );
    const brief = await page.locator(".output").last().innerText();
    assert.ok(brief.includes(expected));
    assert.doesNotMatch(brief, /• (Yes|No|Later)(?:\n|$)/i);
    assert.match(brief, /target launch date/);
    assert.doesNotMatch(brief, /Should we include online ordering/);
    await click("Copy brief");
    assert.equal(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        "\r\n",
        "\n",
      ),
      brief,
    );
    await click("Copy tasks");
    assert.equal(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        "\r\n",
        "\n",
      ),
      tasks,
    );
    assert.equal(calls, 0);
    console.log(width, word, "passed");
    await page.close();
  }
} finally {
  await browser.close();
}
