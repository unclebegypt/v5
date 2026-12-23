// The ink thins out in patches toward the edge of each wall.
// The same print is viewed in reverse as the next wall comes into view.
import sharp from "sharp";
const width = 512,
  height = 1024;
const data = Buffer.alloc(width * height * 4);
const clamp = (n) => Math.max(0, Math.min(n, 1));
let seed = 854;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const u = (x + y * 0.38) / 8.5,
      v = (y - x * 0.38) / 8.5;
    const dist = Math.hypot(u - Math.round(u), v - Math.round(v));
    const noise = rand() - 0.5;
    const ripple =
      0.08 * Math.sin(y * 0.015 + x * 0.02) +
      0.066 * Math.sin(y * 0.052 - x * 0.035) +
      0.032 * Math.cos(x * 0.1 + y * 0.11);
    const f = x / width,
      edge = Math.sin(f * Math.PI);
    const t = clamp(f + edge * (ripple + 0.115 * noise));
    const dot = clamp((0.68 - t * 0.87 - dist) * 11 + 0.45);
    const streak = clamp((t - 0.22) * 5) * clamp((0.84 - t) * 4);
    const value =
      8 +
      streak *
        (3 +
          Math.max(0, noise) * 18 +
          clamp((0.215 - dist) * 10) * 136 +
          (rand() > 0.987 ? 95 : 0));
    data[i] = data[i + 1] = data[i + 2] = value;
    data[i + 3] = 255 * clamp((1 - t) * 0.62 + dot * 0.86 - 0.075);
  }
await sharp(data, { raw: { width, height, channels: 4 } })
  .webp({ quality: 80, alphaQuality: 85 })
  .toFile("public/media/press-edge.webp");
