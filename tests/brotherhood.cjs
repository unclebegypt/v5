const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4321/";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const waitText = (p, selector, value) =>
  p.waitForFunction(
    ([s, v]) => document.querySelector(s)?.textContent.includes(v),
    [selector, value],
  );
async function layout(p) {
  await p.evaluate(() => document.fonts.ready);
  const measurements = await p.evaluate(() => [
    document.documentElement.scrollWidth,
    innerWidth,
  ]);
  assert.ok(
    measurements[0] <= measurements[1] + 1,
    p.url() + " " + measurements,
  );
  const broken = await p.locator("img[src]").evaluateAll(async (imgs) => {
    await Promise.all(
      imgs.map((img) => {
        img.loading = "eager";
        return img.decode().catch(() => {});
      }),
    );
    return imgs.filter((img) => !img.naturalWidth).map((img) => img.src);
  });
  assert.deepEqual(broken, []);
}
async function flows(browser, width, height) {
  const mobile = width < 600;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: "reduce",
  });
  context.setDefaultTimeout(6500);
  const errors = [];
  context.on("page", (p) => {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + ":" + r.url());
    });
    p.on("dialog", (d) => d.accept());
  });
  const home = await context.newPage(),
    member = await context.newPage(),
    admin = await context.newPage(),
    gallery = await context.newPage();
  const visit = (p, path) => p.goto(base + path);
  const go = async (title) => {
    if (mobile) await admin.locator(".mobile-bar button").click();
    await admin
      .locator("aside")
      .getByRole("button", { name: title, exact: true })
      .click();
    await waitText(admin, "h1", title);
  };
  try {
    for (const path of ["ar/", ""]) {
      await visit(home, path);
      const link = home.locator("header .outlaw-entry");
      await link.waitFor();
      const switchBox = await home.locator("header .switch").boundingBox();
      const linkBox = await link.boundingBox();
      assert.equal(switchBox.y, linkBox.y);
      assert.equal(switchBox.height, linkBox.height);
      assert.ok(switchBox.width >= 44 && linkBox.height >= 44);
      assert.equal(
        new URL(await link.getAttribute("href"), base).pathname,
        "/" + path + "register/",
      );
      assert.ok(
        await link.locator("img").evaluate(async (el) => {
          await el.decode();
          return el.naturalWidth === 256;
        }),
      );
      assert.ok(
        await home.locator("header").evaluate((el) => {
          const [a, b] = [...el.querySelectorAll(".cluster")].map((e) =>
            e.getBoundingClientRect(),
          );
          return a.right <= b.left || b.right <= a.left;
        }),
      );
    }
    await visit(member, "ar/register/");
    await member.locator(".providers button").first().waitFor();
    assert.equal(await member.locator("html").getAttribute("dir"), "rtl");
    await layout(member);
    await visit(member, "register/");
    await button(member, "Continue with Google").click();
    const name = member.getByLabel("Outlaw code name");
    await name.fill("THE RAVEN");
    await waitText(member, ".mini", "THE RAVEN");
    await button(member, "Create my card ↗").click();
    await member.waitForURL("**/profile/");
    await member.locator("[data-client-id]").waitFor();
    const id = await member.locator("[data-client-id]").textContent();
    assert.match(id, /^[1-9]\d{4}$/);
    assert.ok(
      !["48291", "73104", "19562", "60418", "82935", "31740"].includes(id),
    );
    assert.equal(await member.locator("[data-gold]").textContent(), "0 Gold");
    assert.equal(await member.locator("[data-spent]").textContent(), "0 EGP");
    assert.equal(await member.locator(".rewards article").count(), 4);
    await button(member, "Edit ↗").click();
    await member.getByLabel("Outlaw code name").fill("FIREBIRD");
    await button(member, "Save").click();
    await waitText(home, "header [data-auth-label]", "FIREBIRD");
    assert.match(
      await home.locator("header .outlaw-entry").getAttribute("href"),
      /profile\/$/,
    );
    await member.reload();
    await waitText(member, ".code-name", "FIREBIRD");
    await visit(admin, "ub-admin/");
    await admin.locator("#lookup").fill(id);
    await waitText(admin, ".summary", "FIREBIRD");
    await admin.getByLabel("Amount paid (EGP)").fill("1500");
    await button(admin, "Add Gold").click();
    await waitText(member, "[data-gold]", "1,500");
    await waitText(member, "[data-spent]", "1,500");
    await waitText(member, "[data-rank]", "Outlaw");
    await button(admin, "Staff View").click();
    await admin
      .locator(".identity")
      .getByText("staff", { exact: true })
      .waitFor({ state: "attached" });
    assert.deepEqual(
      await admin.locator("aside nav button").allTextContents(),
      ["Client Counter", "Counter Log"],
    );
    await admin.locator("#lookup").fill(id);
    await button(admin, "Redeem").first().click();
    await button(admin, "Confirm redemption").click();
    await waitText(member, "[data-gold]", "900");
    assert.equal(
      await member.locator("[data-spent]").textContent(),
      "1,500 EGP",
    );
    assert.equal(await member.locator(".ledger-row").count(), 2);
    assert.equal(await member.locator(".rewards button").count(), 0);
    await layout(member);
    await layout(admin);
    await go("Counter Log");
    await waitText(admin, "tbody", "FIREBIRD");
    assert.equal(
      await admin.getByRole("columnheader", { name: "EGP" }).count(),
      0,
    );
    assert.equal(
      await admin.locator("tbody tr").first().locator("td").count(),
      7,
    );
    assert.equal(
      await admin.locator("tbody tr").filter({ hasText: id }).count(),
      2,
    );
    await button(admin, "Owner View").click();
    await go("Audit History");
    await admin.getByLabel("Client ID").fill(id);
    assert.equal(await admin.locator("tbody tr").count(), 2);
    await admin.getByRole("combobox", { name: /Type/i }).selectOption("redeem");
    assert.equal(await admin.locator("tbody tr").count(), 1);
    await layout(admin);
    await visit(member, "ar/profile/");
    await waitText(member, "[data-gold]", "900");
    assert.equal(await member.locator("html").getAttribute("dir"), "rtl");
    await layout(member);
    console.log(
      width,
      "registration, card, Gold, redemption, staff access, audit and RTL passed",
    );
    await go("Site Text");
    const slogan = "Your Cut. Your Style. Your Brotherhood.";
    await admin.locator("textarea[lang=en]").fill(slogan);
    await admin.locator("textarea[lang=ar]").fill("حلاقة على ذوقك");
    const save = button(admin, "Save changes");
    await save.click();
    await waitText(home, "#arrival h1", slogan);
    await home.setViewportSize({ width: 320, height: 568 });
    await home.evaluate(() => document.fonts.ready);
    assert.ok(
      await home.locator("#arrival h1").evaluate((el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        const b = r.getBoundingClientRect();
        return b.left >= -1 && b.right <= innerWidth + 1;
      }),
    );
    await visit(home, "ar/");
    await waitText(home, "#arrival h1", "حلاقة على ذوقك");
    await button(admin, "Reset section to defaults").click();
    assert.equal(
      await home.locator("#arrival h1").textContent(),
      "حلاقة على ذوقك",
    );
    await save.click();
    await waitText(home, "#arrival h1 em", "B");
    await go("Gallery Photos");
    await visit(gallery, "gallery/");
    await gallery.locator("header .outlaw-entry").waitFor();
    const photos = admin.locator(".photo-grid article");
    const galleryState = () =>
      gallery.evaluate(
        () => JSON.parse(localStorage.getItem("uncleb_v4_demo_v1")).gallery,
      );
    const initial = await galleryState();
    assert.ok(await save.isDisabled());
    await button(photos.first(), "Remove").click();
    assert.equal(await photos.count(), 15);
    assert.deepEqual(await galleryState(), initial);
    await button(admin, "Discard").click();
    assert.equal(await photos.count(), 16);
    await button(photos.nth(1), "Hide").click();
    await photos.first().locator("input[name=en]").fill("Opening shot");
    assert.deepEqual(await galleryState(), initial);
    await save.click();
    await gallery.getByAltText("Opening shot").waitFor();
    await gallery.waitForFunction(
      () => document.querySelectorAll("[data-photo]").length === 15,
    );
    await gallery.locator("[data-photo]").first().click();
    await gallery.keyboard.press("ArrowRight");
    assert.match(
      await gallery.locator("#lightbox img").getAttribute("src"),
      /11-1440/,
    );
    await gallery.keyboard.press("Escape");
    await admin
      .locator("input[type=file]")
      .setInputFiles("public/media/bandana-emblem.png");
    await admin.locator("input[name=en]").first().fill("Test upload");
    await admin.locator("input[name=ar]").first().fill("اختبار");
    assert.equal((await galleryState()).length, 16);
    assert.equal(await gallery.getByAltText("Test upload").count(), 0);
    await save.click();
    await gallery.getByAltText("Test upload").click();
    await gallery.locator("#lightbox[open]").waitFor();
    await button(photos.first(), "Move later").click();
    assert.equal((await galleryState())[0].caption_en, "Test upload");
    await save.click();
    await gallery.waitForFunction(
      () =>
        document.querySelectorAll("[data-photo] img")[1]?.alt === "Test upload",
    );
    await button(photos.nth(1), "Remove").click();
    assert.equal((await galleryState())[1].caption_en, "Test upload");
    assert.ok(await gallery.locator("#lightbox").isVisible());
    await save.click();
    await gallery.locator("#lightbox").waitFor({ state: "hidden" });
    await layout(gallery);
    await layout(admin);
    console.log(
      width,
      "bilingual text, reset, gallery hide, upload, move and lightbox passed",
    );
    await go("Manage Offers");
    await button(admin, "+ New offer").click();
    await admin.locator("textarea").nth(0).fill("Sample bonus");
    await admin.locator("textarea").nth(1).fill("مكافأة");
    await admin.getByLabel("Gold cost").fill("200");
    const choosePhoto = admin.locator("#offer-file");
    await choosePhoto.setInputFiles({
      name: "bad.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("invalid"),
    });
    await admin.locator(".offer-photo [role=alert]").waitFor();
    await choosePhoto.setInputFiles("public/media/razor.webp");
    await admin.locator('.offer-photo img[src^="blob:"]').waitFor();
    assert.equal(await member.getByText("مكافأة").count(), 0);
    await layout(admin);
    await button(admin, "Save offer").click();
    await waitText(member, ".rewards", "مكافأة");
    const bonus = admin
      .locator(".reward-line")
      .filter({ hasText: "Sample bonus" });
    const reward = member
      .locator(".rewards article")
      .filter({ hasText: "مكافأة" });
    const savedPhoto = await bonus.locator(".offer-art").getAttribute("src");
    assert.match(savedPhoto, /^data:image\/webp/);
    assert.equal(
      await reward.locator(".offer-art").getAttribute("src"),
      savedPhoto,
    );
    await button(bonus, "Edit").click();
    await choosePhoto.setInputFiles("public/media/bandana-emblem.png");
    await admin.locator('.offer-photo img[src^="blob:"]').waitFor();
    await button(admin, "Cancel").click();
    assert.equal(
      await bonus.locator(".offer-art").getAttribute("src"),
      savedPhoto,
    );
    await button(bonus, "Edit").click();
    await button(admin, "Remove photo").click();
    assert.equal(
      await reward.locator(".offer-art").getAttribute("src"),
      savedPhoto,
    );
    await button(admin, "Save offer").click();
    await reward
      .locator('img[src="/media/press-tools-sm.webp"]')
      .waitFor({ state: "attached" });
    await button(bonus, "Pause").click();
    await member.getByText("مكافأة").waitFor({ state: "hidden" });
    await button(bonus, "Delete").click();
    await bonus.waitFor({ state: "detached" });
    await go("Brotherhood Overview");
    await admin.locator(".trend").waitFor();
    assert.equal(await admin.locator(".trend rect").count(), 14);
    assert.doesNotMatch(
      await admin.locator(".desk").innerText(),
      /@|FIREBIRD|Karim|Youssef/i,
    );
    await layout(admin);
    await go("Team & Access");
    await admin.getByLabel("Display name").fill("Desk test");
    await admin.getByLabel("Staff email").fill("test@example.test");
    await button(admin, "Add staff member").click();
    const staff = admin
      .locator(".reward-line")
      .filter({ hasText: "Desk test" });
    await button(staff, "Disable").click();
    await button(staff, "Enable").click();
    await button(staff, "Remove").click();
    await staff.waitFor({ state: "detached" });
    await go("Client Counter");
    await admin.locator("#lookup").fill(id);
    await admin.locator("summary").click();
    await admin.getByLabel("Gold change").fill("-50");
    assert.ok(await button(admin, "Adjust Gold").isDisabled());
    await admin.getByLabel("Reason · required").fill("Correction");
    await button(admin, "Adjust Gold").click();
    await waitText(member, "[data-gold]", "850");
    await go("System Controls");
    await admin.getByRole("switch", { name: "Registration" }).click();
    await admin.locator("[role=switch][aria-checked=false]").waitFor();
    await visit(member, "register/");
    await member.waitForURL("**/profile/");
    await waitText(member, "[data-gold]", "850");
    const guest = await browser.newContext({
      viewport: { width, height },
      storageState: await context.storageState(),
    });
    try {
      const signedOut = await guest.newPage();
      await visit(signedOut, "profile/");
      await button(signedOut, "Sign out").click();
      await signedOut.waitForURL("**/register/");
      await waitText(signedOut, "h1", "Coming Soon");
    } finally {
      await guest.close();
    }
    await admin.getByRole("switch", { name: "Loyalty" }).click();
    await waitText(member, "h1", "Coming Soon");
    await home.locator("header .outlaw-entry").waitFor({ state: "hidden" });
    await gallery.locator("header .outlaw-entry").waitFor({ state: "hidden" });
    assert.equal(await gallery.locator("[data-photo]").count(), 15);
    assert.equal(
      await home.locator("#arrival h1").textContent(),
      "Better B Bold.",
    );
    await button(admin, "Reset demo data").click();
    await home.locator("header .outlaw-entry").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      width,
      "offers, analytics, team, adjustment, both controls and reset passed",
    );
  } catch (e) {
    console.error(
      errors,
      await admin
        .locator("body")
        .innerText()
        .catch(() => ""),
    );
    throw e;
  } finally {
    await context.close();
  }
}
(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: [
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
    ],
  });
  try {
    for (const file of ["png", "webp"]) {
      const { channels } = await sharp(
        "public/media/bandana-emblem." + file,
      ).stats();
      assert.equal(channels[3].min, 0);
      assert.equal(channels[3].max, 255);
    }
    for (const size of [
      [1440, 900],
      [390, 844],
    ])
      await flows(browser, ...size);
  } finally {
    await browser.close();
  }
})();
