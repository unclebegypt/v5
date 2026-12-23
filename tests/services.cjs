const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4321/";

(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--disable-webgl"],
  });
  try {
    for (const lang of ["", "ar/"]) {
      const page = await browser.newPage({
        viewport: { width: 393, height: 681 },
        hasTouch: true,
        isMobile: true,
        serviceWorkers: "block",
        reducedMotion: lang ? "reduce" : "no-preference",
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (r) => {
        if (r.status() >= 400 || r.url().endsWith(".glb")) errors.push(r.url());
      });
      await page.goto(base + lang + "#services");
      await page.waitForSelector("#services.current");
      await page.evaluate(() => document.fonts.ready);
      const auto = page.locator("[data-auto]");
      if (!lang) await auto.tap();
      assert.equal(await auto.getAttribute("data-running"), "false");
      const chamber = page.locator(".turn-cylinder");
      const controls = page.locator("footer .controls");
      const group = await controls.boundingBox();
      const label = await page.locator(".chapter").boundingBox();
      assert.ok(group.width <= 125 && group.height <= 44);
      assert.ok(Math.abs(group.y + group.height - label.y) < 1);
      const edge = (box) => lang ? box.x + box.width : box.x;
      assert.ok(Math.abs(edge(group) - edge(label)) < 8);
      const choices = await page.locator(".choices").boundingBox();
      assert.ok(choices.y + choices.height <= group.y);
      await controls.locator("[data-forward]").tap();
      assert.equal(await chamber.getAttribute("aria-describedby"), "description-1");
      await controls.locator("[data-back]").tap();
      assert.equal(await chamber.getAttribute("aria-describedby"), "description-0");
      const selected = page.locator(".bore.selected .portrait");
      async function check(index) {
        assert.equal(
          await chamber.getAttribute("aria-describedby"),
          "description-" + index,
        );
        assert.equal(
          await page.locator(".bore").nth(index).getAttribute("class"),
          "bore selected",
        );
        await page.waitForFunction(
          () => {
            const r = document
              .querySelector(".selected .portrait")
              .getBoundingClientRect();
            return (
              Math.abs(r.x + r.width / 2 - innerWidth * 0.5) < 1 &&
              Math.abs(
                r.y +
                  r.height / 2 -
                  innerHeight * 0.1 -
                  (r.width / 0.24) * 0.184,
              ) < 1
            );
          },
          null,
          { timeout: 2500 },
        );
        const box = await selected.boundingBox();
        assert.ok(box.width > 120 && box.width < 160);
        // Both neighboring chambers and the central spindle must remain in view.
        const visible = await page.locator(".portrait").evaluateAll(
          (items) =>
            items.filter((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.left < innerWidth - 48 &&
                r.right > 48 &&
                r.top < innerHeight * 0.46
              );
            }).length,
        );
        assert.equal(visible, 3);
        if (lang)
          assert.equal(
            await page
              .locator(".dial")
              .evaluate((el) => getComputedStyle(el).transitionDuration),
            "0s",
          );
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      }
      for (let i = 0; i < 6; i++) {
        const { x, y } = await check(i);
        await page.touchscreen.tap(x, y);
      }
      const { x, y } = await check(0);
      const client = await page.context().newCDPSession(page);
      for (const [type, dx] of [
        ["touchStart", 0],
        ["touchMove", -52],
        ["touchMove", -88],
        ["touchEnd", 0],
      ]) {
        await client.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x: x + dx, y }],
        });
      }
      await check(1);
      await page.keyboard.press(lang ? "ArrowRight" : "ArrowLeft");
      await check(0);
      await chamber.press("Enter");
      await check(1);
      // A near-diagonal drag isn't a second service choice, even if the
      // horizontal component alone would have advanced the cylinder.
      async function drag(dx, dy) {
        for (let i = 0; i <= 6; i++) {
          await client.send("Input.dispatchTouchEvent", {
            type: i ? "touchMove" : "touchStart",
            touchPoints: [{ x: x + (dx * i) / 6, y: y + (dy * i) / 6 }],
          });
        }
        await client.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
      }
      const beforeSwipe = await page.evaluate(() => scrollY);
      await drag(-115, -53);
      await check(2);
      assert.equal(await page.evaluate(() => scrollY), beforeSwipe);
      await drag(115, 50);
      await check(1);
      assert.equal(await page.evaluate(() => scrollY), beforeSwipe);
      await drag(-96, -86);
      assert.equal(
        await chamber.getAttribute("aria-describedby"),
        "description-1",
      );
      const start = await page.evaluate(() => scrollY);
      await drag(-72, -172);
      await page.waitForFunction((y) => scrollY > y + 25, start, {
        timeout: 2000,
      });
      assert.equal(
        await chamber.getAttribute("aria-describedby"),
        "description-1",
      );
      // Open Arrival independently of the momentum from the preceding vertical flick.
      await page.goto("about:blank");
      await page.goto(base + lang + "#arrival");
      await page.waitForSelector("html.ready:not(.intro)");
      await page.waitForSelector("#arrival.current");
      assert.equal(await controls.isVisible(), false);
      await page.waitForFunction(()=>scrollY === 0);
      const visibleView = () => page.locator(".camera:not(.tracking) .wall:visible img").getAttribute("data-view");
      for (const [dx, name] of [
        [-94, "gang"],
        [-108, "portraits"],
        [-105, "shop"],
        [-96, "station"],
        [96, "shop"],
        [96, "portraits"],
        [96, "gang"],
      ]) {
        await drag(dx, 12);
        assert.equal(await visibleView(), name);
      }
      await page.waitForFunction(
        () => !document.querySelector(".camera.tracking"),
        null,
        { timeout: 1500 },
      );
      assert.equal(
        await page.locator(".wall:visible img").getAttribute("data-view"),
        "gang",
      );
      // The iPhone clip shows a fully revealed image reverting on interruption.
      async function interrupt(distance) {
        for (const dx of [0, distance / 2, distance]) {
          await client.send("Input.dispatchTouchEvent", {
            type: dx === 0 ? "touchStart" : "touchMove",
            touchPoints: [{ x: 320 - dx, y: 400 }],
          });
        }
        await client.send("Input.dispatchTouchEvent", {
          type: "touchCancel",
          touchPoints: [],
        });
        await page.waitForFunction(
          () => !document.querySelector(".camera.tracking"),
          null,
          { timeout: 1500 },
        );
      }
      await interrupt(250);
      assert.equal(await visibleView(), "portraits");
      await interrupt(22);
      assert.equal(
        await page.locator(".wall:visible img").getAttribute("data-view"),
        "portraits",
      );
      if (!lang) {
        // Browser chrome changes the fixed stage height without changing 100svh.
        const image = page.locator(".wall:visible img");
        // Start this independent scroll check at the top after the swipe tests.
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        await page.waitForFunction(
          () =>
            scrollY === 0 &&
            Math.abs(document.querySelector(".room").getBoundingClientRect().top) < 0.5,
        );
        const initial = await image.boundingBox();
        const bars = await page.addStyleTag({
          content: ".stage { height: calc(100% + 88px) }",
        });
        assert.deepEqual(await image.boundingBox(), initial);
        let previous = initial;
        for (const offset of [68, 136, 204, 272]) {
          await page.evaluate((y) => scrollTo(0, y), offset);
          await page.waitForFunction(
            (y) =>
              document
                .querySelector('[data-view="portraits"]')
                .getBoundingClientRect().top < y,
            previous.y,
            { timeout: 1500 },
          );
          const box = await image.boundingBox();
          assert.ok(box.y < previous.y);
          assert.ok(Math.abs(box.height - initial.height) < 0.01);
          previous = box;
        }
        await bars.evaluate((el) => el.remove());
        await page.evaluate(() => scrollTo(0, 0));
        await page.waitForFunction(
          (y) =>
            Math.abs(
              document
                .querySelector('[data-view="portraits"]')
                .getBoundingClientRect().top - y,
            ) < 1,
          initial.y,
          { timeout: 1500 },
        );
      }
      assert.deepEqual(errors, []);
      await page.close();
      console.log(
        "All six chamber positions, wraparound, tap, swipe and keyboard passed",
        lang || "en",
      );
    }
  } finally {
    await browser.close();
  }
})();
