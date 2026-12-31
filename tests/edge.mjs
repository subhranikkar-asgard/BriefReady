import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 770 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(6000);
  page.on("dialog", (d) => d.accept());
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const input = page.locator("#message");
  await page.goto(process.env.SITE || "http://localhost:3123", {
    waitUntil: "networkidle",
  });
  await input.fill("   ");
  await click("Analyse request");
  await page.locator("main").getByRole("alert").waitFor();
  await input.fill("a".repeat(10001));
  assert.ok(
    await page.getByRole("button", { name: "Analyse request" }).isDisabled(),
  );
  await input.fill("a".repeat(10000));
  await click("Analyse request");
  await page.locator(".selected").waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "long input overflow",
  );
  await click("Reset");
  await input.fill("Launch on 3 May. Launch on 8 May.");
  await click("Review manually");
  await click("Add item");
  await page.locator("dialog select").first().selectOption("conflict");
  for (const [a, b] of [
    [0, 16],
    [17, 33],
  ]) {
    await page
      .locator("dialog textarea")
      .first()
      .evaluate((e, [a, b]) => e.setSelectionRange(a, b), [a, b]);
    await click("Use selection");
  }
  await click("Save for review");
  assert.equal(await page.locator(".evidence").count(), 2);
  await click("Add reply");
  await page.getByLabel("Exact client reply").fill("Maybe, let’s see");
  await page.locator("dialog select").selectOption("constraint");
  assert.ok(
    await page.getByRole("button", { name: "Preview change" }).isDisabled(),
  );
  await page.getByLabel("Exact client reply").fill("Launch on 8 May.");
  await click("Preview change");
  await click("Cancel");
  assert.equal(await page.locator(".evidence").count(), 2);
  await click("Reset");
  await input.fill("Show our <b>opening hours</b>.");
  await click("Analyse request");
  await click("Approve");
  await page.locator(".summary").filter({ hasText: "opening hours" }).click();
  await click("Edit");
  await page.getByLabel("Statement").fill("Sell online");
  await click("Save for review");
  await click("View brief");
  assert.doesNotMatch(
    await page.locator(".task-card").innerText(),
    /Sell online|opening hours/,
  );
  assert.match(
    await page.locator(".document-body").innerText(),
    /Could you clarify “Sell online”/,
  );
  assert.doesNotMatch(
    await page.locator(".document-body").innerText(),
    /opening hours/,
  );
  console.log(
    "Passed input bounds, long text, manual conflict, vague reply, cancel and approval reset",
  );
} finally {
  await browser.close();
}
