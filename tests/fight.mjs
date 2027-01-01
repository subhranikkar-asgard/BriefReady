import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const site = process.env.SITE || "http://127.0.0.1:3123",
  dir = "test-results/fight";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const page = await browser.newPage({
  viewport: { width: 360, height: 820 },
  reducedMotion: "reduce",
  permissions: ["clipboard-read", "clipboard-write"],
});
page.setDefaultTimeout(20000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (/content security policy/i.test(m.text())) errors.push(m.text());
});
page.on("dialog", (d) => d.accept());
const button = (name) =>
  page.getByRole("button", { name, exact: true }).first();
const click = (name) => button(name).click();
const textBox = page.locator("#message");
const saved = () =>
  page.locator(".save-state").filter({ hasText: "Saved" }).waitFor();
const shot = (name) => page.screenshot({ path: dir + "/" + name + ".png" });
const check = async () =>
  assert.ok(
    await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll("dialog[open],.studio-body"),
      ].every((el) => el.scrollWidth <= el.clientWidth + 1),
    ),
  );
const analyse = async () => {
  await click("Analyse request");
  await page.locator(".reviewing").waitFor();
};
const open = async (name) => {
  await button("Open " + name).press("Enter");
  await page.locator(".studio-body").waitFor();
  await check();
};
const project = async (name) => {
  await page.locator(".project-strip button").first().click();
  await click(name);
};
const read = async () =>
  (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
    "\r\n",
    "\n",
  );
const card = (regex) =>
  page.locator(".summary").filter({ hasText: regex }).first();
const reply = async (text) => {
  await page.getByLabel("Exact client reply").fill(text);
  await click("Preview change");
};
const close = () => page.keyboard.press("Escape");
try {
  await page.goto(site, { waitUntil: "networkidle" });
  await textBox.fill("Keep original work.");
  await saved();
  await click("More examples");
  await click("Bakery payment conflict");
  await saved();
  assert.equal(
    await textBox.inputValue(),
    "Build a modern website for our bakery ASAP. Include a contact form. Customers must pay online at checkout. Do not accept online payments. The homepage must load in under 2 seconds. Budget is ₹40,000. We also need a form for customers to contact us.",
  );
  await analyse();
  const next = page.locator(".next-decision");
  assert.equal(await next.locator("blockquote").count(), 2);
  assert.match(await next.innerText(), /online payments/);
  assert.equal(
    await page
      .locator(".summary")
      .filter({ hasText: /online payment/i })
      .count(),
    1,
  );
  await shot("mobile-review");
  await check();
  const summary = next.locator("summary");
  await summary.press("Enter");
  assert.ok(
    await summary.evaluate(
      (el) =>
        document.activeElement === el &&
        getComputedStyle(el).outlineStyle !== "none",
    ),
  );
  assert.equal(
    await next.locator(".link-action").count(),
    parseInt(await summary.innerText()),
  );
  await next.locator(".link-action").first().press("Enter");
  await summary.press("Enter");
  await card(/contact form/).click();
  assert.equal(await page.locator(".selected .evidence").count(), 2);
  for (const width of [360, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    for (const tool of [
      "Readiness",
      "Questions",
      "Dependencies",
      "Risks",
      "Versions",
      "Export center",
    ]) {
      await open(tool);
      await close();
      await page.locator("dialog[open]").waitFor({ state: "hidden" });
      assert.match(await page.locator(".selected").innerText(), /contact form/);
    }
  }
  await shot("desktop-review");
  await open("Questions");
  const filter = page.getByLabel("Filter questions");
  await filter.selectOption("Blocking");
  assert.equal(
    await page
      .getByText("Non-blocking", { exact: false })
      .filter({ visible: true })
      .count(),
    0,
  );
  const question = page.locator(".studio-body .box textarea");
  assert.match(await question.first().inputValue(), /online payments/);
  await filter.selectOption("Non-blocking");
  assert.ok((await question.count()) > 0);
  await filter.selectOption("All");
  const changed = "Any extra work? ₹40,000 & नमस्ते বাংলা";
  await question.nth(1).fill(changed);
  await page
    .getByRole("button", { name: "Move down", exact: true })
    .nth(1)
    .press("Enter");
  assert.equal(await question.nth(2).inputValue(), changed);
  await page.getByLabel("Select question 3", { exact: true }).check();
  await page.getByLabel("Select question 1", { exact: true }).check();
  await click("Copy selected questions");
  const chosen = await read();
  assert.ok(chosen.includes(changed) && chosen.includes("\n"));
  await click("WhatsApp");
  assert.equal(await page.locator(".share-text").innerText(), chosen);
  assert.equal(
    new URL(
      await page
        .getByRole("link", { name: "Open WhatsApp draft" })
        .getAttribute("href"),
    ).searchParams.get("text"),
    chosen,
  );
  assert.equal(page.context().pages().length, 1);
  // Follow the link with outbound traffic intercepted. No draft leaves the test browser.
  const context = page.context();
  await context.route("https://wa.me/**", (route) =>
    route.fulfill({ body: "Intercepted" }),
  );
  const [popup] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", { name: "Open WhatsApp draft" }).click(),
  ]);
  await popup.waitForLoadState();
  assert.equal(new URL(popup.url()).searchParams.get("text"), chosen);
  await popup.close();
  await page.bringToFront();
  await close();
  await question.nth(2).fill("বাংলা ".repeat(60));
  await click("WhatsApp");
  await page.getByText(/Too long for a reliable link/).waitFor();
  assert.equal(
    await page.getByRole("link", { name: "Open WhatsApp draft" }).count(),
    0,
  );
  await click("Copy draft");
  assert.match(await read(), /বাংলা/);
  await close();
  await question.nth(2).fill(changed);
  await close();
  await open("Requirements");
  await page
    .getByPlaceholder("Internal only")
    .first()
    .fill("INTERNAL-ONLY-123");
  await click("Close");
  await click("Resolve conflict");
  await reply("No online payments. Customers pay at pickup.");
  await click("Apply change");
  assert.equal(await button("Resolve conflict").count(), 0);
  for (const regex of [/contact form/, /under 2 seconds/, /Budget is/]) {
    await card(regex).click();
    await click("Approve");
  }
  await saved();
  await page.reload({ waitUntil: "networkidle" });
  await project("Sample · Bakery payments");
  await card(/contact form/).click();
  assert.equal(await page.locator(".selected .evidence").count(), 2);
  await open("Questions");
  assert.equal(await question.nth(1).inputValue(), changed);
  await click("Close");
  await click("Client decision history");
  const payment = page
    .locator("dialog[open] .trail-item")
    .filter({ hasText: "No online payments." })
    .first();
  await payment.locator("summary").click();
  assert.ok(
    (await payment.locator("blockquote").allTextContents()).includes(
      "No online payments. Customers pay at pickup.",
    ),
  );
  assert.match(
    await page.locator("dialog[open]").innerText(),
    /Customers pay at pickup/,
  );
  await close();
  await click("View brief");
  await click("Copy brief");
  const copied = await read();
  assert.match(copied, /Customers pay at pickup/);
  assert.match(copied, /under 2 seconds/);
  assert.match(copied, /₹40,000/);
  assert.doesNotMatch(copied, /INTERNAL-ONLY-123|must pay online/);
  await click("WhatsApp");
  assert.ok((await page.locator(".share-text").innerText()).endsWith(copied));
  await shot("whatsapp");
  await close();
  await click("Edit & export");
  const download = page.waitForEvent("download");
  await click("Download PDF");
  await (await download).saveAs(dir + "/bakery.pdf");
  assert.equal(
    (await readFile(dir + "/bakery.pdf")).subarray(0, 5).toString(),
    "%PDF-",
  );
  await click("Close");
  await project("Keep original work.");
  assert.equal(await textBox.inputValue(), "Keep original work.");
  console.log(
    "Shared bakery, both widths, tools, blockers, replies, selection, privacy, recovery and isolation passed",
  );
  await textBox.fill("Build a shop. Add a catalog. Add a cart. Pickup only.");
  await analyse();
  await open("Dependencies");
  const focus = page.getByLabel("Dependency focus");
  await focus.selectOption({ index: 0 });
  await page.getByLabel("Add a catalog.").check();
  await focus.selectOption({ index: 1 });
  await page.getByLabel("Add a cart.").check();
  await focus.selectOption({ index: 2 });
  await page.getByText(/affected by a change · 2/).waitFor();
  await page.getByLabel("Build a shop.").check();
  await page.getByText(/Dependency cycle detected/).waitFor();
  await shot("cycle");
  await page.getByLabel("Build a shop.").uncheck();
  await click("Close");
  await card(/pickup only/i).click();
  await click("Approve");
  await card(/pickup only/i).click();
  await click("Add reply");
  await reply("Add delivery tracking.");
  await page.getByText(/conflicts with pickup-only/).waitFor();
  await shot("change");
  await click("Decline change");
  await card(/pickup only/i).click();
  await click("Add reply");
  await reply("Add delivery tracking.");
  await click("Apply change");
  await card(/delivery tracking/i).waitFor();
  await saved();
  await open("Versions");
  await page.getByText("Reviewer declined change").waitFor();
  await page.getByText("Reviewer applied reply").waitFor();
  assert.ok(
    await page.locator("option").filter({ hasText: "Before reply" }).count(),
  );
  await click("Close");
  await click("View brief");
  assert.match(
    await page.locator(".document-body").innerText(),
    /delivery tracking/i,
  );
  console.log(
    "Transitive impact, cycle, decline and approval with saved baseline passed",
  );
  for (const [request, count] of [
    [
      "Build a florist shop. Accept online payments. Never allow online payments.",
      1,
    ],
    ["Build a cafe site. Accept online payments. No cash.", 0],
  ]) {
    await click("Reset");
    await textBox.fill(request);
    await analyse();
    assert.equal(await button("Resolve conflict").count(), count);
  }
  assert.deepEqual(errors, []);
  console.log("Rephrased florist and negative control passed");
} catch (error) {
  await shot("flight-failure");
  console.log((await page.locator("body").innerText()).slice(-850), errors);
  throw error;
} finally {
  await browser.close();
}
