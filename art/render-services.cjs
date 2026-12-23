// Run after building and starting the Astro preview, then rebuild to cache the new renders.
// Use PREVIEW_URL if the preview runs on a different port.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  sharp = require("sharp");
(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const [width, height, w, side] of [
      [1440, 900, 960, "wide"],
      [390, 844, 672, "phone"],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: 1.6,
        serviceWorkers: "block",
        reducedMotion: "reduce",
      });
      await p.goto(process.env.PREVIEW_URL || "http://127.0.0.1:4321/");
      await p.waitForSelector("html.ready");
      await p.evaluate(
        async (file) => {
          const module = await import("/_astro/" + file);
          const host = document.querySelector(".dial");
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("webgl2", {
            alpha: true,
            antialias: true,
            preserveDrawingBuffer: true,
          });
          const v = await module.mountDial(host, canvas, ctx, () => {}, 6);
          window.capture = ([t, i]) => {
            v.draw(t, i);
            return canvas.toDataURL("image/png").split(",")[1];
          };
        },
        fs
          .readdirSync("dist/_astro")
          .find((f) => f.startsWith("dial.") && f.endsWith(".js")),
      );
      const frame = async (t, i) =>
        sharp(
          Buffer.from(
            await p.evaluate((v) => window.capture(v), [t, i]),
            "base64",
          ),
        );
      // The CSS poster uses a three-column grid, in service order.
      const frames = [];
      for (let i = 0; i < 6; i++) {
        const input = await (await frame(1, i)).resize(w).png().toBuffer();
        frames.push({ input, top: Math.floor(i / 3) * w, left: (i % 3) * w });
      }
      console.log(
        side,
        await sharp({
          create: {
            width: 3 * w,
            height: 2 * w,
            channels: 4,
            background: "#0000",
          },
        })
          .composite(frames)
          .webp({ quality: 89 })
          .toFile("public/media/services-" + side + ".webp"),
      );
      // One pass at 24 fps, sampled from the live three-second camera path.
      const motion = [],
        size = side === "wide" ? 576 : 432,
        n = 72;
      for (let i = 0; i < n; i++) {
        motion.push(
          await (
            await frame(i / (n - 1), 0)
          )
            .resize(size)
            .ensureAlpha()
            .raw()
            .toBuffer(),
        );
      }
      console.log(
        side,
        await sharp(Buffer.concat(motion), {
          raw: { width: size, height: size * n, channels: 4, pageHeight: size },
        })
          .webp({
            quality: 77,
            loop: 1,
            effort: 2,
            delay: Array.from(
              { length: n },
              (_, i) =>
                Math.round(((i + 1) * 3000) / n) - Math.round((i * 3000) / n),
            ),
          })
          .toFile("public/media/services-intro-" + side + ".webp"),
      );
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
