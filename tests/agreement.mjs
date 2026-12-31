import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const freelancer = await browser.newPage({
  viewport: { width: 1360, height: 850 },
});
const client = await browser.newPage({ viewport: { width: 375, height: 780 } });
let p = freelancer;
const click = (name) => p.getByRole("button", { name, exact: true }).click();
const fill = (name, value) =>
  p.locator('.ag [name="' + name + '"]').fill(value);
async function sign(button) {
  await fill("signature", p === client ? "Meera" : "Arjun");
  await p.locator(".ag input[type=checkbox]").check();
  await click(button);
  await p.locator(".ag-send").waitFor();
}
async function send(to, n) {
  const wait = p.waitForEvent("download");
  await click("Download v" + n);
  const file = await wait;
  p = to;
  if (n > 1) await click("All agreements");
  await p.locator(".ag input[type=file]").setInputFiles(await file.path());
  await p.locator(".ag-send").waitFor();
  assert.ok(
    await p
      .locator("dialog[open]")
      .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
  );
}
try {
  for (const page of [freelancer, client]) {
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.goto(process.env.SITE || "http://127.0.0.1:3181", {
      timeout: 60000,
      waitUntil: "networkidle",
    });
    await page.getByRole("button", { name: "Agreements", exact: true }).click();
  }
  await click("New agreement");
  for (const [name, value] of Object.entries({
    project: "Bakery",
    Client: "Meera",
    Freelancer: "Arjun",
    scope: "Menu page",
    owner: "Arjun",
    delivery: "3 May",
    terms: "50% upfront",
  }))
    await fill(name, value);
  await p.locator(".ag input[type=number]").fill("25000");
  await p
    .locator(".ag input[type=file]")
    .setInputFiles({
      name: "menu.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Bread"),
    });
  await p.locator(".ag-file").waitFor();
  await sign("Sign proposal");
  assert.equal(await p.getByText("Review & approve").count(), 0);
  await send(client, 1);
  assert.equal(await p.locator(".ag-file a").first().textContent(), "menu.txt");
  await click("Request edits");
  await fill("note", "Deliver on 5 May");
  await sign("Sign edit request");
  await send(freelancer, 2);
  await click("Revise proposal");
  await fill("delivery", "5 May");
  await sign("Sign proposal");
  await send(client, 3);
  await click("Review & approve");
  await sign("Sign approval");
  await click("Change or add work");
  await fill("scope", "Add a contact page");
  await fill("delivery", "7 May");
  await fill("terms", "On completion");
  await p.locator(".ag input[type=number]").fill("1500");
  await sign("Sign proposal");
  assert.match(await p.locator(".ag-hero").innerText(), /25,000/);
  await send(freelancer, 5);
  await click("Review & approve");
  await sign("Sign approval");
  await send(client, 6);
  assert.match(await p.locator(".ag-hero").innerText(), /26,500/);
  assert.equal(await p.locator(".ag details").count(), 6);
  await p.reload({ waitUntil: "networkidle" });
  await click("Agreements");
  await p.locator(".ag-item button").first().click();
  assert.match(await p.locator(".ag-hero").innerText(), /26,500/);
  assert.deepEqual(errors, []);
  console.log("Two-browser sign-off passed");
} catch (e) {
  console.log(
    errors,
    await p
      .locator("body")
      .innerText()
      .then((t) => t.slice(-650)),
  );
  throw e;
} finally {
  await browser.close();
}
