import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdtemp, mkdir } from "node:fs/promises";
await mkdir("test-results", { recursive: true });
const dir = await mkdtemp("test-results/check-profile-");
const launch = () =>
  chromium.launchPersistentContext(dir, {
    channel: "chrome",
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 1080 },
  });
const url = process.env.SITE || "http://127.0.0.1:3123";
let ctx = await launch(),
  p = ctx.pages()[0];
const go = async () => {
  p.setDefaultTimeout(20000);
  await p.goto(url, { waitUntil: "networkidle", timeout: 60000 });
};
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const saved = () =>
  p.locator(".save-state").filter({ hasText: /Saved/ }).waitFor();
try {
  await go();
  await p
    .locator("#message")
    .fill(
      "Build a restaurant site under ₹40,000. No online payments. Every booking needs a prepaid deposit online. We need it soon.",
    );
  await click("Analyse request");
  await p
    .locator(".summary")
    .filter({ hasText: /prepaid online deposit/ })
    .first()
    .click();
  await click("Add reply");
  await p
    .getByLabel("Exact client reply")
    .fill("Take deposits at the restaurant. No online payments.");
  await click("Preview change");
  await click("Apply change");
  await saved();
  await ctx.close();
  ctx = await launch();
  p = ctx.pages()[0];
  await go();
  await p.locator(".project-strip button").first().click();
  await p.locator(".box .link-action").first().click();
  await click("View brief");
  const text = await p.locator(".document-body").innerText();
  assert.match(text, /No online payments/);
  assert.match(text, /target launch date/);
  console.log("Closed and reopened profile, decisions retained");
  await click("Manage scope");
  await click("Questions");
  const list = p.locator(".studio-body .box textarea");
  const first = await list.nth(0).inputValue();
  const handles = p.locator('[aria-label="Drag question"]');
  const from = await handles.first().boundingBox(),
    to = await handles.nth(1).boundingBox();
  await p.mouse.move(from.x + 8, from.y + 8);
  await p.mouse.down();
  await p.mouse.move(to.x + 10, to.y + 24, { steps: 16 });
  await p.mouse.up();
  await p.waitForFunction(
    (old) => document.querySelector(".studio-body .box textarea").value !== old,
    first,
  );
  console.log("Pointer reorder passed");
  await click("Requirements");
  const toggle = p.locator(".studio-body details summary").first();
  await toggle.focus();
  await toggle.press("Enter");
  assert.ok(
    await toggle.evaluate(
      (e) => document.activeElement === e && !e.parentElement.open,
    ),
  );
  await toggle.press("Enter");
  await p.locator('.studio-body input[type="checkbox"]').first().click();
  await click("Risks");
  await p
    .locator('.studio-body select[aria-label="Assumption status"]')
    .first()
    .selectOption("Confirmed");
  await click("Export center");
  await p.getByText("Customize sections", { exact: true }).click();
  const outstanding = p
    .locator(".customize details")
    .filter({
      has: p.locator("summary").filter({ hasText: /^Outstanding questions/ }),
    });
  await outstanding.locator("summary").click();
  await outstanding.locator("input[type=checkbox]").uncheck();
  await p
    .getByRole("alert")
    .filter({ hasText: /unresolved/ })
    .waitFor();
  await click("Close");
  await p.keyboard.press("Control+k");
  await p.getByLabel("Search commands").fill("versions");
  await p.keyboard.press("Escape");
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  console.log(
    "Grouping, manual override, assumption confirmation, export warning and command dismissal passed",
  );
} finally {
  await ctx.close();
}
