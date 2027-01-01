import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const b = await chromium.launch({ channel: "chrome" });
const site = process.env.SITE || "http://127.0.0.1:3123";
const dir = "test-results/studio";
await mkdir(dir, { recursive: true });
const context = await b.newContext({
  viewport: { width: 1440, height: 970 },
  reducedMotion: "reduce",
  deviceScaleFactor: 0.75,
});
let p = await context.newPage();
const errors = [];
function setup(page) {
  page.on("dialog", (d) => d.accept());
  page.on("console", (m) => {
    if (/content security policy/i.test(m.text()))
      errors.push(m.text().slice(0, 150));
  });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("page error", e.message);
  });
  page.setDefaultTimeout(25000);
}
setup(p);
const button = (name) => p.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const shot = async (name) => p.screenshot({ path: dir + "/" + name + ".png" });
const projects = () => p.locator(".project-strip button").first().click();
const saved = () =>
  p.locator(".save-state").filter({ hasText: /Saved/ }).waitFor();
const goto = () => p.goto(site, { waitUntil: "networkidle", timeout: 65000 });
const pdf = async (file) => {
  const wait = p.waitForEvent("download");
  const downloads = [];
  const collect = (file) => downloads.push(file);
  p.on("download", collect);
  await button("Download PDF").evaluate((btn) => {
    btn.click();
    btn.click();
  });
  const download = await wait;
  assert.match(
    download.suggestedFilename(),
    file === "client"
      ? /^Client-Restaurant-.*\.pdf$/
      : /^Internal-Sample-.*\.pdf$/,
  );
  const path = dir + "/" + file + ".pdf";
  await download.saveAs(path);
  p.off("download", collect);
  assert.equal(downloads.length, 1);
  assert.equal((await readFile(path)).subarray(0, 5).toString(), "%PDF-");
};
const open = async () => {
  await projects();
  await p
    .locator(".box .link-action")
    .filter({ hasText: /Sample · Restaurant/ })
    .first()
    .click();
};
try {
  await goto();
  await shot("home");
  await click("More examples");
  await click("Try restaurant tutorial");
  await saved();
  const input = p.locator("#message");
  await input.fill((await input.inputValue()) + " Add a menu page.");
  await click("Analyse request");
  await p
    .locator(".summary")
    .filter({ hasText: /prepaid online deposit/ })
    .first()
    .click();
  await shot("conflict");
  await click("Add reply");
  await p
    .getByLabel("Exact client reply")
    .fill("Take deposits at the restaurant. No online payments.");
  await click("Preview change");
  await shot("preview");
  await click("Apply change");
  await p
    .locator(".summary")
    .filter({ hasText: /Budget under/ })
    .first()
    .click();
  await click("Approve");
  await click("Manage scope");
  await click("Requirements");
  await p.getByLabel("Filter requirements").selectOption("work");
  await p
    .locator(".studio-body .box")
    .filter({ hasText: /menu page/i })
    .getByLabel("MoSCoW priority")
    .selectOption("Won't Have");
  await click("Approve visible");
  await click("Close");
  await saved();
  await p.reload({ waitUntil: "networkidle" });
  await open();
  await click("View brief");
  const body = await p.locator(".document-body").innerText();
  console.log("recovered", body);
  assert.match(body, /₹40,000/);
  assert.match(body, /No online payments/);
  assert.match(body, /launch date/i);
  assert.match(body, /Deferred .*menu page/i);
  assert.match(body, /restaurant (web)?site/i);
  assert.match(await p.locator(".ag-prompt").innerText(), /Draft .*blockers/s);
  await click("Prepare draft");
  assert.equal(
    await p.locator('.ag [name="project"]').inputValue(),
    "Sample · Restaurant",
  );
  assert.match(
    await p.locator('.ag [name="scope"]').inputValue(),
    /Deferred .*menu page/i,
  );
  await click("Close");
  await click("Manage scope");
  await p.locator(".score-meter").waitFor();
  await shot("readiness");
  await click("Requirements");
  await p.getByPlaceholder("Internal only").first().fill("PRIVATE-CANARY-9");
  await click("Questions");
  await p
    .locator(".studio-body .box textarea")
    .first()
    .fill(
      "What other features do you require for launch, which locations need those features, who will approve the final list of locations and what should the team explicitly leave for a later phase?",
    );
  await p.getByRole("button", { name: "Move down" }).first().click();
  await click("Versions");
  await p.getByLabel("Version name").fill("Baseline");
  await click("Save version");
  await p.getByText("Version saved", { exact: true }).waitFor();
  await click("Export center");
  const preview = p.locator("article.print-document");
  await p.getByLabel("Document title").waitFor();
  assert.equal(
    await p.getByLabel("Document title").inputValue(),
    "Sample · Restaurant",
  );
  assert.equal(
    await p.locator("iframe, article.print-document,.customize[open]").count(),
    0,
  );
  await p.getByText("Customize sections", { exact: true }).click();
  await p
    .locator(".studio .pair input")
    .first()
    .fill("Restaurant · " + "Detailed project specification ".repeat(4));
  await p
    .locator("summary")
    .filter({ hasText: "Business objectives" })
    .first()
    .click();
  await p
    .getByLabel("Business objectives", { exact: true })
    .fill("Support local bookings. ".repeat(180));
  await shot("export");
  await pdf("client");
  assert.equal(await preview.count(), 0);
  await click("Preview document");
  assert.match(await preview.innerText(), /Detailed project specification/);
  assert.match(await preview.innerText(), /Support local bookings/);
  assert.doesNotMatch(
    await preview.innerText(),
    /PRIVATE-CANARY|None recorded/,
  );
  await click("Close preview");
  assert.equal(await preview.count(), 0);
  await p.getByText("More export options", { exact: true }).click();
  const mdWait = p.waitForEvent("download");
  await click("Export Markdown");
  await (await mdWait).saveAs(dir + "/client.md");
  await p.emulateMedia({ media: "print" });
  await p.pdf({
    path: dir + "/print.pdf",
    format: "A4",
    preferCSSPageSize: true,
  });
  await p.emulateMedia({ media: "screen" });
  await click("Preview document");
  await click("Internal");
  assert.match(await preview.innerText(), /PRIVATE-CANARY-9/);
  assert.doesNotMatch(await preview.innerText(), /Support local bookings/);
  await click("Client");
  assert.doesNotMatch(await preview.innerText(), /PRIVATE-CANARY/);
  await click("Close preview");
  await click("Internal");
  assert.equal(await p.locator("iframe,article.print-document").count(), 0);
  await pdf("internal");
  await click("Close");
  await saved();
  await projects();
  await p.locator(".project-actions summary").first().click();
  await p
    .getByRole("button", { name: "Duplicate", exact: true })
    .first()
    .click();
  await p
    .getByText(/Copy · Sample/)
    .first()
    .waitFor();
  const wait = p.waitForEvent("download");
  await p.getByRole("button", { name: "Export JSON" }).first().click();
  const json = await wait;
  await p.locator(".file-btn input").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("not-json"),
  });
  await p.getByText(/Invalid or unsupported/).waitFor();
  await p.locator(".file-btn input").setInputFiles(await json.path());
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  console.log("JSON and PDF exports passed");
  for (const width of [360, 768, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    for (const stage of ["review", "tools", "brief"]) {
      if (stage === "tools") {
        await click("Manage scope");
        await click("Requirements");
        await p.getByPlaceholder("Internal only").first().waitFor();
      }
      if (stage === "brief") {
        await click("Close");
        await click("View brief");
      }
      await shot(stage + width);
      const diff = await p.evaluate(() => {
        const d =
          document.querySelector("dialog[open]") || document.documentElement;
        return d.scrollWidth - d.clientWidth;
      });
      assert.ok(diff < 2, stage + " overflow " + diff + " at " + width);
    }
    await p
      .locator("nav")
      .getByRole("button", { name: /Review/ })
      .click();
  }
  assert.deepEqual(errors, []);
  console.log("studio complete");
} catch (e) {
  await shot("failed");
  console.log((await p.locator("body").innerText()).slice(-1050));
  throw e;
} finally {
  await b.close();
}
