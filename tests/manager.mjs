import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({
  reducedMotion: "reduce",
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 0.65,
});
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const label = (name) => p.getByLabel(name, { exact: true }).first();
const shot = (name) =>
  p.screenshot({ path: "test-results/manager-" + name + ".png" });
try {
  p.setDefaultTimeout(30000);
  p.on("dialog", (d) => d.accept());
  await p.emulateMedia({ colorScheme: "dark" });
  await p.addInitScript(() => localStorage.setItem("briefready.theme", "dark"));
  await p.goto(process.env.SITE || "http://127.0.0.1:3123", {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  await p.keyboard.press("Control+k");
  await label("Search commands").fill("proj");
  assert.equal(await p.locator(".rail").count(), 0);
  await click("Projects");
  await p.locator(".rail").waitFor();
  await p.keyboard.press("Escape");
  assert.equal(
    await p.locator(".night,button[aria-label='Dark mode']").count(),
    0,
  );
  await shot("light-on-dark-os");
  await click("Try bakery example");
  await click("Analyse request");
  await click("Manage scope");
  await click("Requirements");
  await label("Search requirements").fill("menu page");
  await p.locator(".studio .box").first().waitFor();
  await p.waitForFunction(
    () => document.querySelectorAll(".studio .box").length === 1,
  );
  await label("MoSCoW priority").selectOption("Must Have");
  await click("Approve visible");
  await p
    .locator(".box small")
    .filter({ hasText: "approved" })
    .first()
    .waitFor();
  await click("Undo last edit");
  await p
    .locator(".rail")
    .getByRole("button", { name: "Redo", exact: true })
    .click();
  await click("Clear filters");
  await click("Dependencies");
  await p.locator(".graph").waitFor();
  await p.locator(".studio-body input[type=checkbox]").first().check();
  await shot("links");
  await click("Risks");
  const riskItems = p.getByLabel("Assumption status");
  await riskItems.first().waitFor();
  const n = await riskItems.count();
  await label("Show all requirements").check();
  assert.ok((await riskItems.count()) > n);
  await label("Show all requirements").uncheck();
  await label("Assumption status").selectOption("Rejected");
  await click("Versions");
  await label("Version name").fill("First");
  await click("Save version");
  await p.getByText("Version saved", { exact: true }).waitFor();
  await click("Requirements");
  await p
    .getByPlaceholder("Internal only")
    .first()
    .fill("Added after snapshot");
  await click("Versions");
  await p.locator(".box").filter({ hasText: "Changed" }).first().waitFor();
  await shot("versions");
  await click("Restore left version");
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  await click("Manage scope");
  await click("Versions");
  await p
    .locator("option")
    .filter({ hasText: "Before restore" })
    .first()
    .waitFor({ state: "attached" });
  await click("Requirements");
  assert.equal(
    await p.getByPlaceholder("Internal only").first().inputValue(),
    "",
  );
  await click("Close");
  await p
    .locator(".summary")
    .filter({ hasText: "online ordering" })
    .first()
    .click();
  await click("Add reply");
  await p.getByLabel("Exact client reply").fill("Maybe later");
  await click("Save partial reply · keep open");
  await p
    .getByText(/Partial reply · awaiting clarification/)
    .first()
    .waitFor();
  await click("View brief");
  const text = await p.locator(".document-body").innerText();
  assert.match(text, /menu page/);
  assert.match(text, /Should we include online ordering/);
  assert.doesNotMatch(text, /Added after snapshot|Build a bakery website/);
  console.log(
    "shortcuts, priority, filtered approval, undo/redo, links, assumptions, restore and partial answer passed",
  );
} catch (e) {
  await shot("failure");
  console.log((await p.locator("body").innerText()).slice(-500));
  throw e;
} finally {
  await b.close();
}
