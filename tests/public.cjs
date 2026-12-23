const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") console.log("LOG", e.text().slice(0, 140));
    });
    page.on("response", (r) => {
      if (!r.ok() && r.status() != 304)
        console.log("HTTP", r.status(), r.url());
    });
    const base = process.env.PREVIEW_URL || "http://127.0.0.1:4321/";
    await page.goto(base, { waitUntil: "domcontentloaded" });
    const assert = require("node:assert/strict");
    const crest = page.locator("#arrival .arrival-crest");
    await page.waitForSelector("html.intro");
    const contacts = page.locator(
      'header .contact, header a[href^="tel:"], header a[href*="google.com/maps"]',
    );
    assert.equal(await contacts.count(), 0);
    assert.equal(await page.locator("header .shop-mark img").getAttribute("src"), "/media/header-wordmark.jpg");
    assert.equal(await page.locator("header .vip, header a[href*=brotherhood]").count(), 0);
    assert.equal(await crest.getAttribute("src"), "/media/crest.svg");
    const opening = await crest.boundingBox();
    assert.ok(Math.abs(opening.x + opening.width / 2 - 720) < 3);
    await page.waitForSelector("html.ready:not(.intro)");
    assert.equal(await contacts.count(), 0);
    const resting = await crest.boundingBox();
    assert.ok(opening.width > 1200 && resting.width < opening.width * 0.5);
    assert.ok(resting.x >= 0 && resting.x + resting.width < 1440 * 0.6);
    assert.ok(resting.y > 0 && resting.y + resting.height < 900);
    assert.ok(
      (await page.locator("#arrival h1").boundingBox()).y >
        resting.y + resting.height,
    );
    assert.equal(await page.locator("#arrival .booking").count(), 0);
    const chapters = [
      "arrival",
      "code",
      "services",
      "origin",
      "territories",
      "brotherhood",
    ];
    assert.deepEqual(
      await page
        .locator("#story .track > section")
        .evaluateAll((sections) => sections.map((section) => section.id)),
      chapters,
    );
    assert.equal(await page.locator("#motion, #story video").count(), 0);
    assert.equal(
      await page.locator("#arrival h1").textContent(),
      "Better B Bold.",
    );
    assert.equal(
      await page.locator(".face img").getAttribute("src"),
      "/media/press-outlaw.webp",
    );
    assert.match(
      await page.locator("#territories .outpost").getAttribute("href"),
      /e44aef5ce304136c/,
    );
    assert.equal(
      await page
        .locator("html")
        .evaluate((el) => getComputedStyle(el).overscrollBehaviorY),
      "auto",
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("html.intro");
    await page.keyboard.press("Escape");
    await page.waitForSelector("html.ready:not(.intro)");
    assert.equal(await page.locator(".tour-nav, .tour-step, .tour-stop").count(), 0);
    assert.deepEqual(
      await page.locator(".wall img").evaluateAll(imgs => imgs.map(img => img.dataset.view)),
      ["station", "gang", "portraits", "shop"],
    );
    assert.equal(await page.locator("html").getAttribute("data-arrival"), "color");
    assert.deepEqual(
      await page.locator(".wall img").evaluateAll(imgs => imgs.map(img => img.dataset.src)),
      ["/media/station-color.webp", "/media/gang-centered.webp", "/media/portraits-color.webp", "/media/shop-color.webp"],
    );
    const station = page.locator('[data-view="station"]');
    assert.equal(await station.getAttribute("src"), "/media/station-color.webp");
    assert.equal(await station.evaluate(img => getComputedStyle(img).objectFit), "cover");
    for (const img of await page.locator(".wall img").all()) {
      assert.equal(await img.evaluate(el => getComputedStyle(el).filter), "none");
    }
    await page.waitForFunction(() => {
      const incoming = document.querySelectorAll(".wall")[1];
      return +incoming.style.opacity > 0 && +incoming.style.opacity < 1;
    }, null, { timeout: 5200 });
    for (const wall of await page.locator(".wall:visible").all()) {
      const { x, width } = await wall.boundingBox();
      assert.equal(x, 0);
      assert.equal(width, 1440);
    }
    await page.waitForSelector(".camera:not(.tracking)");
    assert.equal(await page.locator(".wall:visible img").getAttribute("data-view"), "gang");
    await page.click(".navTrigger");
    await page.click('#menu a[href="/#origin"]');
    await page.waitForSelector("#origin.current");
    const doors = page.locator("#origin button.doors-toggle");
    assert.equal(await doors.getAttribute("aria-expanded"), "false");
    await doors.click();
    assert.equal(await doors.getAttribute("aria-expanded"), "true");
    const mirror = page.locator(".prop.mirror");
    assert.equal(await page.locator(".prop").count(), 6);
    assert.equal(await page.locator(".prop.mask,.led,.ink-road,.traveller,.road-motto").count(),0);
    assert.doesNotMatch(await page.locator("body").textContent(),/madin[ai]ty|مدينتي/i);
    const centered = async (i) => {
      await page.waitForFunction(
        (i) => {
          const el = document.querySelectorAll(".prop")[i];
          const r = el.getBoundingClientRect(),
            frame = document.querySelector(".lookout").getBoundingClientRect();
          return (
            el.classList.contains("nearest") &&
            Math.abs(r.x + r.width / 2 - frame.x - frame.width / 2) < 1.6
          );
        },
        i,
        { timeout: 3500 },
      );
      await page.waitForTimeout(110);
    };
    assert.deepEqual(await page.locator(".prop").evaluateAll(items => items.map(el => el.classList[1])),
      ["mirror", "poster", "lounge", "coffee", "target", "steam"]);
    await centered(0);
    assert.equal(await mirror.locator(".mirror-light").count(), 3);
    for (const state of ["true", "false", "true"]) {
      await mirror.click();
      assert.equal(await mirror.getAttribute("aria-pressed"), state);
    }
    assert.ok(
      await mirror
        .locator(".mirror-light")
        .evaluateAll((ns) =>
          ns.every(
            (n) => getComputedStyle(n).borderTopColor === "rgb(255, 255, 255)",
          ),
        ),
    );
    await page.keyboard.press("ArrowLeft");
    await centered(5);
    await page.keyboard.press("ArrowLeft");
    await centered(4);
    await page.keyboard.press("Enter");
    await page.waitForSelector(".marked .throw");
    await page.waitForFunction(
      () => {
        const shears = document.querySelector(".throw");
        const tip = new DOMPoint(0, 40).matrixTransform(shears.getScreenCTM());
        const target = shears.parentElement.getBoundingClientRect();
        if (Math.abs(shears.clientWidth / target.width - 0.375) > 0.01) return false;
        return (
          Math.hypot(
            tip.x - target.x - target.width / 2,
            tip.y - target.y - target.height / 2,
          ) < 1
        );
      },
      null,
      { timeout: 3500 },
    );
    for (const i of [2, 3, 5, 1]) {
      await page.locator(".passage button").nth(i).click();
      await centered(i);
      const station = page.locator(".prop").nth(i);
      await station.click();
      assert.ok(await station.evaluate((s) => s.classList.contains("marked")));
      if (i === 2)
        assert.equal(await station.getAttribute("aria-pressed"), "true");
      if (i === 5) {
        await page.waitForSelector(".marked .jet");
        await page.click('.room-step[data-step="1"]');
        await centered(0);
        await page.click('.room-step[data-step="-1"]');
        await centered(5);
      }
    }
    await page.waitForSelector(".marked .imprint");
    // A lap can rebase scrollLeft. Measure the movement of the artwork itself.
    const posterX = () =>
      page
        .locator(".prop.poster")
        .evaluate((el) => el.getBoundingClientRect().x);
    const start = await posterX();
    await page.mouse.move(385, 310);
    await page.mouse.down();
    await page.mouse.move(640, 310, { steps: 9 });
    await page.mouse.up();
    const end = await posterX();
    assert.ok(Math.abs(end - start - 255) < 2);
    await page.waitForTimeout(250);
    assert.equal(await posterX(), end);
    const nearest = Number(
      await page.locator(".saloon").getAttribute("data-focus"),
    );
    await page.locator(".passage button").nth(nearest).click();
    await centered(nearest);
    await doors.click();
    assert.equal(await doors.getAttribute("aria-expanded"), "false");
    console.log("Arrival tour, story doors, and location link passed");
    await page.click(".navTrigger");
    await page.click('#menu a[href="/#services"]');
    await page.waitForSelector("#services.current");
    assert.equal(await contacts.count(), 0);
    const names = [
      "Hair & Styling",
      "Beard & Grooming",
      "Color & Transformation",
      "Hair & Scalp Treatments",
      "Skin, Nails & Waxing",
      "Groom Experience",
    ];
    const active = page.locator('.choices [aria-pressed="true"] strong');
    for (let i = 0; i < names.length; i++) {
      await page.waitForFunction(
        (text) =>
          document.querySelector('.choices [aria-pressed="true"] strong')
            ?.textContent === text,
        names[i],
        { timeout: 5200 },
      );
      const photo = page.locator(".dial .bore.selected .portrait img");
      const portrait = ["styling", "beard", "color", "scalp", "skin", "groom"][i];
      assert.equal(await photo.getAttribute("src"), "/media/services/" + portrait + ".webp");
      assert.match(await photo.evaluate(img=>getComputedStyle(img).filter), /grayscale\(1\)/);
      const selected = page.locator('.choices [aria-pressed="true"]');
      const note = page.locator('.descriptions [aria-hidden="false"]');
      assert.equal(
        await note.getAttribute("id"),
        await selected.getAttribute("aria-describedby"),
      );
      assert.equal(await note.locator("h2").textContent(), names[i]);
      assert.ok((await note.locator("p").textContent()).trim().length > 40);
    }
    await page.click("[data-auto]");
    await page.click("[data-forward]");
    assert.equal(await active.textContent(), names[0]);
    assert.equal(
      await page.locator("[data-auto]").getAttribute("data-running"),
      "false",
    );
    await page.waitForTimeout(6200);
    assert.equal(await active.textContent(), names[0]);
    await page.click("[data-back]");
    assert.equal(await active.textContent(), names[5]);
    await page.locator(".choices button").nth(3).click();
    await page.keyboard.press("ArrowRight");
    assert.equal(await active.textContent(), names[4]);
    await page.click("[data-auto]");
    assert.equal(
      await page.locator("[data-auto]").getAttribute("data-running"),
      "true",
    );
    console.log(
      "All six services, automatic rotation, manual pause, arrows and resume passed",
    );
    await page.locator(".choices button").first().click();
    await page.waitForTimeout(4450);
    assert.equal(await active.textContent(), names[0]);
    await page.waitForFunction(
      () =>
        document
          .querySelector(".choices button:nth-child(2)")
          .getAttribute("aria-pressed") === "true",
      null,
      { timeout: 3500 },
    );
    console.log("Service autoplay resumed after a manual choice");
    assert.equal(await page.locator('#services a[href*="gallery"]').count(), 0);
    await page.click(".navTrigger");
    await page.click('#menu a[href="/gallery/"]');
    await page.waitForURL("**/gallery/");
    assert.equal(await contacts.count(), 0);
    await page.click("[data-photo]");
    await page.keyboard.press("ArrowRight");
    assert.match(
      await page.locator("#lightbox img").getAttribute("src"),
      /04-1440/,
    );
    await page.keyboard.press("Escape");
    await page.goto(base + "?src=mirror");
    await page.waitForSelector("#install[open]");
    await page.click("#install a");
    await page.waitForSelector("#brotherhood.current");
    assert.equal(
      await page.locator("section.current").getAttribute("id"),
      "brotherhood",
    );
    assert.equal(await page.locator("#brotherhood h2").textContent(), "Welcome to the Wild West");
    assert.equal(await page.locator("#brotherhood .coin-action, #brotherhood .eyebrow, #brotherhood p").count(), 0);
    await page.click("[data-open=perks]");
    await page.waitForSelector("#perks[open]");
    await page.click("#perks [data-open=install]");
    await page.waitForSelector("#install[open]");
    await page.keyboard.press("Escape");
    await page.click("footer .down");
    await page.waitForSelector("#arrival.current");
    assert.equal(
      await page.locator("section.current").getAttribute("id"),
      "arrival",
    );
    await page.click(".switch");
    await page.waitForURL("**/ar/**");
    await page.waitForSelector("html.ready[dir=rtl]");
    console.log(
      "Chapter jumps, gallery next/close, mirror to membership, back, Arabic passed",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const size of [
      [320, 568],
      [375, 667],
      [393, 681],
      [375, 761],
      [390, 780],
      [430, 815],
      [390, 844],
      [768, 1024],
      [568, 320],
      [663, 589],
      [802, 293],
      [844, 390],
      [1099, 589],
      [1360, 589],
      [1280, 720],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width: size[0], height: size[1] });
      for (const where of ["", "ar/"]) {
        await page.goto(base + where);
        await page.waitForSelector("html.ready.paused:not(.intro)");
        await page.evaluate(() => document.fonts.ready);
        if (size[0] / size[1] <= 0.8) {
          const box = await page.locator("#arrival h1").boundingBox();
          assert.ok(Math.abs(box.x + box.width / 2 - size[0] / 2) < 2);
        }
        for (let i = 0; i < chapters.length; i++) {
          await page.evaluate(
            (n) => document.querySelectorAll("section")[n].scrollIntoView(),
            i,
          );
          await page.waitForFunction(
            (n) =>
              document
                .querySelectorAll("section")
                [n].classList.contains("current"),
            i,
          );
          const metrics = await page.evaluate(() => {
            const rect = (el) => el.getBoundingClientRect();
            const pin = document.querySelector("#territories.current .outpost");
            if (
              document.querySelector(
                'header .contact, header a[href^="tel:"], header a[href*="google.com/maps"]',
              )
            )
              return [-5];
            if (pin) {
              const target = rect(pin);
              const name = rect(document.querySelector(".map-name"));
              const lens = rect(document.querySelector(".lens"));
              if (name.left < 0 || name.right > innerWidth || (name.right > lens.left && name.bottom > lens.top)) return [-6];
              if (Math.hypot(target.x + target.width/2 - lens.x - lens.width/2,target.y + target.height/2 - lens.y - lens.height/2)>1.5) return [-7];
              if (target.width < 44 || target.width > Math.min(innerWidth * .18, 104)) return [-8];
              const x = target.x + target.width / 2;
              const y = target.y + target.height / 2;
              const route = document.querySelector(".atlas .trail");
              const end = route.getPointAtLength(route.getTotalLength()).matrixTransform(route.getScreenCTM());
              if (Math.hypot(end.x - x, end.y - y) > 1.5) return [-9];
              if (
                target.width <= 0 ||
                target.height <= 0 ||
                target.left < 0 ||
                target.right > innerWidth ||
                !pin.contains(document.elementFromPoint(x, y)) ||
                !pin.getAttribute("aria-label")
              )
                return [-2];
            }
            const r = rect(pin || document.querySelector(".current .copy")),
              head = rect(document.querySelector("header")),
              foot = rect(document.querySelector("footer"));
            return [
              r.top - head.bottom,
              foot.top - r.bottom,
              innerWidth - document.body.scrollWidth,
            ];
          });
          assert.ok(
            Math.min(...metrics) >= -1,
            JSON.stringify({ size, where, i, metrics }),
          );
        }
      }
    }
    console.log(
      "Checked reduced motion on sixteen viewport sizes in both languages",
    );
    for (const lang of ["", "ar/"]) {
      const phone = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        reducedMotion: "reduce",
      });
      await phone.goto(base + lang + "#origin");
      await phone.waitForSelector("#origin.current");
      await phone.locator(".doors-toggle").tap();
      for (const [width, height] of [
        [390, 844],
        [844, 390],
        [320, 568],
      ]) {
        await phone.setViewportSize({ width, height });
        for (const i of [0, 1, 2, 3, 4, 5]) {
          await phone.locator(".passage button").nth(i).tap();
          const station = phone.locator(".prop").nth(i);
          await phone.waitForFunction(
            (i) =>
              document.querySelector(".saloon").dataset.focus === String(i),
            i,
            { timeout: 2500 },
          );
          const box = await station.boundingBox();
          assert.ok(
            Math.abs(box.x + box.width / 2 - width / 2) < 1.6 &&
              box.x >= 0 &&
              box.x + box.width <= width,
            JSON.stringify({ width, height, lang, i, box }),
          );
          await station.tap();
        }
      }
      await phone.close();
    }
    console.log(
      "Touch navigation and centering passed at all six story stops in both languages",
    );
    for (const hash of ["#arsenal", "#ritual"]) {
      await page.goto(base + hash);
      await page.waitForSelector("#services.current");
      assert.equal(await page.locator(".dial canvas").count(), 0);
      await page.waitForSelector(".dial .bore.selected .portrait");
      assert.equal(await page.locator(".dial .bore .portrait img").count(),6);
      await page.locator(".dial .portrait img").evaluateAll(imgs => Promise.all(imgs.map(img=>img.decode())));
    }
    // Keep Services visible through rotation and respect the explicit hash on reload.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(
      () =>
        Math.abs(scrollY - document.getElementById("services").offsetTop) < 2,
    );
    await page.locator("#brotherhood").evaluate((el) => el.scrollIntoView());
    await page.waitForSelector("#brotherhood.current");
    await page.reload();
    await page.waitForSelector("#services.current");
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(true)),
          ),
        ),
    );
    assert.equal(
      await page.locator("section.current").getAttribute("id"),
      "services",
    );
    await page.goto(base);
    await page.evaluate(
      async () => await navigator.serviceWorker.ready.then(() => true),
    );
    await page.context().setOffline(true);
    for (const r of ["", "ar/", "?src=mirror"]) {
      await page.goto(base + r, { timeout: 5000 });
      await page.waitForSelector("html.ready");
      if (r.includes("mirror")) await page.waitForSelector("#install[open]");
      assert.equal(
        await page.locator("html").getAttribute("dir"),
        r === "ar/" ? "rtl" : "ltr",
      );
      console.log("Offline passed", r || "/");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
