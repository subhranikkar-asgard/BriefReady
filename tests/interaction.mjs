import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({
  viewport: { width: 768, height: 930 },
  reducedMotion: "reduce",
  hasTouch: true,
});
try {
  p.setDefaultTimeout(20000);
  await p.goto(process.env.SITE || "http://127.0.0.1:3123", {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  const cmd = p.getByRole("button", { name: "Command palette" });
  await cmd.hover();
  await p.getByRole("tooltip").waitFor();
  await cmd.tap();
  await p.getByText("Quick guide", { exact: true }).waitFor();
  await p.keyboard.press("Escape");
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  await p.keyboard.press("Tab");
  await cmd.focus();
  assert.ok(
    await p.evaluate(() =>
      document.activeElement.classList.contains("command-btn"),
    ),
  );
  assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
  await p.locator("#message").fill("Build a site.");
  await p.keyboard.press("Control+k");
  assert.equal(await p.locator("dialog[open]").count(), 0);
  const warn = () =>
    p.evaluate(
      () => !dispatchEvent(new Event("beforeunload", { cancelable: true })),
    );
  await p.locator(".save-state").filter({ hasText: "Saved" }).waitFor();
  assert.equal(await warn(), false);
  await p.locator("#message").fill("Build a site. Add a gallery.");
  assert.equal(await warn(), true);
  await p.locator(".save-state").filter({ hasText: "Saved" }).waitFor();
  assert.equal(await warn(), false);
  await p.locator(".project-strip button").first().click();
  const actions = p.locator(".project-actions summary").first();
  await actions.press("Enter");
  p.once("dialog", (d) => d.dismiss());
  await p.getByRole("button", { name: "Delete", exact: true }).click();
  await p.locator(".box .link-action").waitFor();
  await p.keyboard.press("Escape");
  assert.ok(
    await actions.evaluate(
      (el) => el === document.activeElement && !el.parentElement.open,
    ),
  );
  await p.keyboard.press("Escape");
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  await p.context().setOffline(true);
  await p.getByRole("button", { name: "Analyse request" }).click();
  await p.getByRole("button", { name: "Approve", exact: true }).first().click();
  await p.getByRole("button", { name: "View brief" }).click();
  assert.match(await p.locator(".document-body").innerText(), /Build a site/);
  console.log(
    "Touch, tooltip, reduced motion, input shortcut guard, clean/dirty warning, cancelled delete and offline local review passed",
  );
} finally {
  await b.close();
}
