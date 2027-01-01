import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const site = process.env.SITE || "http://127.0.0.1:3138",
  dir = "test-results/execution";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
const page = await browser.newPage({
  viewport: { width: 1360, height: 900 },
  reducedMotion: "reduce",
});
const client = await browser.newPage({ viewport: { width: 375, height: 800 } });
const errors = [];
for (const p of [page, client]) {
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(28000);
  p.on("dialog", (d) => d.accept("UPI-345"));
}
const btn = (name, p = page) =>
  p.getByRole("button", { name, exact: true }).first();
const click = (name, p) => btn(name, p).click();
const dialog = page.locator("dialog[open]");
const text = async () => dialog.innerText();
const shot = async (name) =>
  page.screenshot({ path: dir + "/" + name + ".png" });
const download = async (name, p) => {
  const wait = p.waitForEvent("download");
  await click(name, p);
  return await (await wait).path();
};
const field = (name) => page.locator(".tk").getByLabel(name).first();
const save = () =>
  page.locator(".save-state").filter({ hasText: "Saved" }).waitFor();
const card = (name) =>
  page.locator(".tk-open").filter({ hasText: name }).first().click();
try {
  await page.goto(site, { waitUntil: "networkidle" });
  await page
    .locator("#message")
    .fill("Build a website. Add a catalog. I will send the photos.");
  await click("Analyse request");
  await click("Open Requirements");
  await click("Approve visible");
  await click("Close");
  await click("View brief");
  await shot("compact");
  for (const width of [1158, 980, 800, 360, 1360]) {
    await page.setViewportSize({ width, height: width === 1158 ? 848 : 900 });
    await page.evaluate(() => document.fonts.ready);
    const gap = await page.locator(".ag-prompt").evaluate((bar) => {
      const bottom = (selector) =>
        document.querySelector(selector).getBoundingClientRect().bottom;
      return bar.getBoundingClientRect().top -
        Math.max(bottom(".review-status"), bottom(".stationery"));
    });
    assert.ok(gap >= 18, `Sign-off gap at ${width}px was ${gap}px`);
  }
  await click("Open task workspace");
  await click("Lock scope for tracking");
  await click("Board");
  await shot("board");
  await page
    .locator(".tk-card")
    .filter({ hasText: "website" })
    .dragTo(page.locator(".tk-board section").nth(1));
  assert.equal(
    await page.locator(".tk-board section").nth(1).locator(".tk-card").count(),
    1,
  );
  await card("catalog");
  await field("Deadline").fill("2020-01-01");
  await field("Priority").selectOption("Must Have");
  await page.locator(".tk summary").filter({ hasText: "Dependencies" }).click();
  await field("Build a website.").check();
  await field(/send the photos/).check();
  assert.ok(await btn("Start task").isDisabled());
  await click("All tasks");
  await field(/send the photos/).check();
  await field("Filter tasks").selectOption("Blocked");
  assert.equal(await page.locator(".tk-card").count(), 1);
  await field("Filter tasks").selectOption("All");
  await dialog
    .getByRole("checkbox", { name: "Complete Build a website." })
    .click();
  await card("catalog");
  await click("Start task");
  await field("New subtask").fill("Private implementation detail");
  await click("Add step");
  await click("Mark complete");
  assert.match(await text(), /remaining subtasks/);
  await field("Private implementation").check();
  await field("Freelancer").fill("Arjun");
  await field("Client name").fill("Meera");
  await field("Milestone terms").fill("Catalog launch");
  await field("Milestone amount").fill("5000");
  await field("Delivery link").fill("https://example.org/catalog");
  await field("Delivery note").fill("Review product cards");
  await field("Attach proof").setInputFiles({
    name: "proof.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Catalog proof"),
  });
  await page.getByText("proof.txt", { exact: true }).first().waitFor();
  await click("Mark complete");
  await page.setViewportSize({ width: 360, height: 820 });
  await shot("mobile");
  assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
  await page.setViewportSize({ width: 1360, height: 900 });
  await client.goto(site, { waitUntil: "networkidle" });
  await click("Agreements", client);
  for (const revision of [true, false]) {
    const path = await download("Sign & download for client", page);
    assert.ok(
      !(await readFile(path, "utf8")).includes("Private implementation detail"),
    );
    if (!revision) await click("All agreements", client);
    await client.locator(".ag input[type=file]").setInputFiles(path);
    await click(revision ? "Request edits" : "Review & approve", client);
    if (revision)
      await client.locator('.ag [name="note"]').fill("Larger photos please");
    await client.locator('.ag [name="signature"]').fill("Meera");
    await client.locator(".ag input[type=checkbox]").check();
    await click(revision ? "Sign edit request" : "Sign approval", client);
    const returned = await download("Download v" + (revision ? 2 : 4), client);
    await field("Import client response").setInputFiles(returned);
    if (revision) {
      await page
        .getByText(/Larger photos please/)
        .first()
        .waitFor();
      await field("Delivery note").fill("Updated photos");
      await click("Mark complete");
    }
  }
  await click("Confirm payment received");
  assert.match(await text(), /UPI-345/);
  await click("All tasks");
  await click("List");
  await page.getByText(/Payment milestones/).click();
  assert.match(await text(), /INR 5000 · Paid/);
  await shot("list");
  await click("Close");
  await save();
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".project-strip button").first().click();
  await page
    .locator(".box .link-action")
    .filter({ hasText: "Build a website" })
    .first()
    .click();
  await click("View brief");
  await click("Open task workspace");
  await card("catalog");
  assert.match(await text(), /UPI-345/);
  assert.equal(await field("Milestone amount").inputValue(), "5000");
  await click("Close");
  await page
    .locator("nav")
    .getByRole("button", { name: /Review/ })
    .click();
  await click("Open Requirements");
  await page.getByLabel("Filter requirements").selectOption("work");
  await page
    .locator(".studio-body .box")
    .filter({ hasText: "Build a website." })
    .getByLabel("MoSCoW priority")
    .selectOption("Won't Have");
  await click("Close");
  await click("View brief");
  await click("Open task workspace");
  assert.match(await text(), /Removed · Build a website/);
  assert.ok(await btn("Confirm revised scope").isDisabled());
  await field("Extra hours").fill("3");
  await field("Hourly rate").fill("1000");
  await field("Client approval reference").fill("Meera accepted change #2");
  await click("Confirm revised scope");
  await page.getByText("Scope history").click();
  assert.match(await text(), /3,000/);
  assert.deepEqual(errors, []);
  console.log(
    "Task board, blockers, delivery, client revision, approval, payment and recovery passed",
  );
} catch (e) {
  await shot("error");
  console.log((await page.locator("body").innerText()).slice(-960), errors);
  throw e;
} finally {
  await browser.close();
}
