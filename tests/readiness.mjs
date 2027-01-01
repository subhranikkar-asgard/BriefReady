import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ reducedMotion: "reduce" });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const confirms = [];
  p.on("dialog", (d) => {
    confirms.push(d.message());
    d.accept("Orchid Studio");
  });
  await p.goto("http://127.0.0.1:3123", { waitUntil: "networkidle" });
  await p.locator("#message").fill("Build a website.");
  await click("Analyse request");
  await p.locator(".requirements summary").click();
  const selects = p.locator(".requirements select");
  for (let i = 0; i < (await selects.count()); i++)
    await selects.nth(i).selectOption("Not applicable");
  await click("Manage scope");
  await click("Requirements");
  await p.getByLabel("Filter requirements").selectOption("work");
  await p
    .getByText("Acceptance & success measures", { exact: true })
    .first()
    .click();
  await p.getByLabel("Client agreed to this test").first().check();
  await click("Approve visible");
  await click("Clear filters");
  const reject = p.getByRole("button", { name: "Reject visible" });
  if (await reject.isEnabled()) await reject.click();
  await click("Readiness");
  assert.equal(await p.locator(".score-meter").innerText(), "100");
  await click("Close");
  await click("View brief");
  assert.match(
    await p.locator(".ag-prompt").innerText(),
    /Ready to request approval/,
  );
  await p.locator(".save-state").filter({ hasText: /Saved/ }).waitFor();
  await p.locator(".project-strip button").first().click();
  await p.locator(".project-actions summary").first().click();
  await click("Rename");
  await p.getByText("Orchid Studio", { exact: true }).first().waitFor();
  await click("Close");
  await click("View brief");
  assert.equal(
    await p.locator(".paper h2").first().innerText(),
    "Orchid Studio",
  );
  await click("Edit & export");
  assert.equal(
    await p.getByLabel("Document title").inputValue(),
    "Orchid Studio",
  );
  await click("Close");
  const count = confirms.length;
  await click("Set up sign-off");
  assert.equal(
    await p.locator('.ag [name="project"]').inputValue(),
    "Orchid Studio",
  );
  assert.equal(count, confirms.length);
  console.log("ready and rename flow passed");
} finally {
  await b.close();
}
