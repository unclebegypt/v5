import { readdirSync, mkdirSync } from "node:fs";
import sharp from "sharp";
const dir = "uncle b drive assets/";
const shoot =
  dir +
  readdirSync(dir).find((f) => f.startsWith("photo shoot-")) +
  "/photo shoot/";
mkdirSync("public/gallery", { recursive: true });
for (const f of readdirSync(shoot).filter((f) => f.endsWith(".jpg"))) {
  for (const width of [480, 960, 1440]) {
    await sharp(shoot + f)
      .rotate()
      .resize({ width })
      .webp({ quality: 83 })
      .toFile("public/gallery/" + f.slice(0, 2) + "-" + width + ".webp");
  }
}
