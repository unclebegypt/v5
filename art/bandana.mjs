import { writeFile, rename } from "node:fs/promises";
import sharp from "sharp";
const source = "art/bandana-emblem.png";
const { data, info } = await sharp(source)
  .removeAlpha()
  .greyscale()
  .raw()
  .toBuffer({ resolveWithObject: true });
const rgba = Buffer.alloc(data.length * 4);
for (let i = 0; i < data.length; i++) {
  rgba.set(
    [
      242,
      239,
      231,
      Math.min(255, Math.max(0, Math.round(((data[i] - 18) * 255) / 223))),
    ],
    i * 4,
  );
}
const icon = sharp(rgba, {
  raw: { width: info.width, height: info.height, channels: 4 },
})
  .trim({ threshold: 8 })
  .resize(256, 256, { fit: "contain", background: "#00000000" });
await writeFile(
  "public/media/bandana-emblem.png",
  await icon.clone().png({ palette: true }).toBuffer(),
);
await writeFile(
  "public/media/bandana-emblem.webp.tmp",
  await icon.webp({ lossless: true }).toBuffer(),
);

await rename(
  "public/media/bandana-emblem.webp.tmp",
  "public/media/bandana-emblem.webp",
);
