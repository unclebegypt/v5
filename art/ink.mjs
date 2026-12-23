// Reproducible fine breaks in the ink of the English display type.
import sharp from "sharp";
const width = 192,
  height = 128;
const ink = Buffer.alloc(width * height * 4, 255);
let seed = 2024;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
for (let i = 3; i < ink.length; i += 4) {
  const v = random();
  if (v < 0.023) ink[i] = 75;
  else if (v < 0.11) ink[i] = 188;
  if (v < 0.008) ink[i + 4] = 110;
}
await sharp(ink, { raw: { width, height, channels: 4 } })
  .png({ palette: true })
  .toFile("public/media/ink.png");
