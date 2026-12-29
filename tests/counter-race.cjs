const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4321/";
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    context.setDefaultTimeout(8000);
    const pages = await Promise.all([context.newPage(), context.newPage()]);
    const key = "uncleb_v4_demo_v1";
    const snapshot = () =>
      pages[0].evaluate((key) => {
        const data = JSON.parse(localStorage.getItem(key));
        return {
          gold: data.members.find((m) => m.client_id === "73104").gold_balance,
          transactions: data.transactions.filter((t) => t.client_id === "73104")
            .length,
        };
      }, key);
    await Promise.all(
      pages.map(async (p) => {
        await p.goto(base + "ub-admin/");
        await p.getByRole("button", { name: "Staff View" }).click();
        await p.waitForFunction(
          () =>
            document.querySelector("aside .identity small")?.textContent ===
            "staff",
        );
        await p.locator("#lookup").fill("73104");
        await p.getByRole("button", { name: "Redeem", exact: true }).click();
        await p.locator("dialog[open]").waitFor();
      }),
    );
    const before = await snapshot();
    assert.equal(before.gold, 850);
    // Release both pending confirmations in the same event-loop turn on each page.
    await Promise.all(
      pages.map((p) =>
        p.locator("dialog .primary").evaluate((el) => el.click()),
      ),
    );
    await Promise.all(
      pages.map((p) =>
        p.waitForFunction(
          () =>
            document.querySelector("[data-counter-gold]")?.textContent ===
            "250",
        ),
      ),
    );
    const after = await snapshot();
    assert.equal(after.gold, 250);
    assert.equal(after.transactions, before.transactions + 1);
    console.log(
      "Two demo counters confirmed the same 600 Gold reward against 850 Gold. Exactly one redemption was recorded.",
    );
  } finally {
    await browser.close();
  }
})();
