import { chromium } from "playwright";
import assert from "node:assert/strict";
const site = process.env.SITE;
assert.ok(site, "Set SITE to the Gemini deployment");
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1370, height: 960 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  p.setDefaultTimeout(8000);
  p.on("dialog", (d) => d.accept());
  let calls = 0;
  p.on("request", (r) => {
    if (r.url().endsWith("/api/analyze")) calls++;
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const shot = async (name) => {
    await p.waitForTimeout(500);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: "test-results/prod-" + name + ".png" });
  };
  const analyse = async () => {
    const wait = p.waitForResponse((r) => r.url().endsWith("/api/analyze"), {
      timeout: 25000,
    });
    await click("Analyse request");
    const res = await wait,
      data = await res.json();
    console.log(
      res.status(),
      data.error?.code ||
        data.items.map((i) => [
          i.kind,
          i.question || i.statement,
          i.evidence.length,
          i.flags.length,
        ]),
    );
    assert.ok(res.ok());
    assert.ok(data.items.every((i) => i.status === "pending"));
    await p.locator(".selected").waitFor();
  };
  await p.goto(site, { waitUntil: "networkidle" });
  await shot("home");
  await click("Try bakery example");
  assert.equal(calls, 0);
  await analyse();
  const select = async (regex) => {
    await p
      .locator('article:not(:has-text("✓ Approved")) .summary')
      .filter({ hasText: regex })
      .first()
      .click();
  };
  async function confirmEvidence(phrase) {
    if (await p.locator(".selected .evidence").count()) return;
    console.log("Manual quote selection required", phrase);
    await click("Edit");
    await p
      .locator("dialog textarea")
      .first()
      .evaluate((e, s) => {
        const n = e.value.indexOf(s);
        if (n < 0) throw Error("Quote absent");
        e.setSelectionRange(n, n + s.length);
      }, phrase);
    await click("Use selection");
    await click("Save for review");
  }
  await select(/photos?/i);
  await confirmEvidence("I’ll send the photos.");
  assert.match(await p.locator("mark").innerText(), /send the photos/i);
  await shot("photos");
  await click("Approve");
  await select(/website|bakery site/i);
  await confirmEvidence("Build a modern bakery website ASAP.");
  await click("Approve");
  await select(/menu page|menu section/i);
  await confirmEvidence("Add a menu page.");
  await click("Approve");
  await select(/online ordering/i);
  await confirmEvidence("Maybe add online ordering later.");
  await click("Copy questions");
  const clipboard = () => p.evaluate(() => navigator.clipboard.readText());
  assert.match((await clipboard()).split("\n")[0], /ordering/i);
  await shot("quote");
  await click("Add reply");
  await p
    .getByLabel("Exact client reply")
    .fill("Menu only for launch. We’ll take orders by phone.");
  await p.locator("dialog select").selectOption("exclusion");
  await click("Preview change");
  await shot("preview");
  await click("Apply change");
  await shot("approved");
  await click("View brief");
  await click("Copy brief");
  const copy = await clipboard();
  console.log(copy);
  assert.equal(
    copy.replaceAll("\r\n", "\n"),
    await p.locator(".output").last().innerText(),
  );
  assert.match(copy, /online ordering excluded at launch/i);
  assert.match(copy, /date|timeline|deadline/i);
  assert.match(copy, /style|design reference/i);
  assert.match(copy, /pric/i);
  assert.match(copy, /approv|sign.off/i);
  assert.doesNotMatch(
    await p.locator(".output").first().innerText(),
    /checkout|order|photo/i,
  );
  await shot("brief");
  await p
    .locator("main")
    .getByRole("button", { name: "Review", exact: true })
    .click();
  await click("View brief");
  await click("Copy brief");
  assert.equal(await clipboard(), copy);
  assert.equal(calls, 1);
  await click("Reset");
  await p.locator("#message").fill("Launch on 3 May. Launch on 8 May.");
  await analyse();
  await p.locator(".evidence").nth(1).click();
  assert.match(await p.locator("mark").innerText(), /8 May/);
  await shot("conflict");
  await click("View brief");
  assert.doesNotMatch(
    await p.locator(".output").last().innerText(),
    /Constraints/,
  );
  await click("Reset");
  await p.setViewportSize({ width: 390, height: 844 });
  const name = "Cedar-" + Date.now();
  await p
    .locator("#message")
    .fill(
      "Create a portfolio for " +
        name +
        ". I’ll send the photos. No booking system. Maybe a blog later.",
    );
  await analyse();
  assert.equal(calls, 3);
  assert.ok((await p.locator(".selected").innerText()).includes(name));
  await shot("mobile");
  console.log("Production walkthrough passed", new Date().toISOString());
} finally {
  await b.close();
}
