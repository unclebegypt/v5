// A periodic field advected up through warm light. One grayscale film is
// composited at different depths and intensities along the camera path.
import sharp from "sharp";
import { mkdirSync } from "node:fs";
mkdirSync("work/haze", { recursive: true });
let seed = 237;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const a = Float32Array.from({ length: 256 * 256 }, () => rand() - 0.5);
function noise(x, y) {
  let i = Math.floor(x),
    j = Math.floor(y);
  let f = x - i,
    g = y - j;
  f *= f * (3 - 2 * f);
  g *= g * (3 - 2 * g);
  let k = (j & 255) << 8,
    l = ((j + 1) & 255) << 8;
  let u = i & 255,
    v = (i + 1) & 255;
  return (
    (a[k + u] * (1 - f) + a[k + v] * f) * (1 - g) +
    (a[l + u] * (1 - f) + a[l + v] * f) * g
  );
}
function f(x, y, n = 5) {
  let amp = 1,
    s = 0;
  for (let i = 0; i < n; i++) {
    s += noise(x, y) * amp;
    let t = x * 1.68 + y * 1.29;
    y = y * 1.68 - x * 1.29;
    x = t + 43;
    amp *= 0.51;
  }
  return s;
}
const w = 640,
  h = 360;
const positions = new Float32Array(w * h * 2);
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const i = 2 * (w * y + x),
      u = x / h,
      v = y / h;
    positions[i] = u * 3 + f(u * 3, v * 3) * 0.35;
    positions[i + 1] = v * 2.9 + f(u * 2, v * 3 + 26) * 0.27;
  }
for (let frame = 0; frame < 192; frame++) {
  const alpha = (2 * Math.PI * frame) / 192,
    s = Math.sin(alpha),
    c = Math.cos(alpha);
  const out = Buffer.alloc(w * h);
  for (let i = 0; i < out.length; i++) {
    let x = positions[2 * i],
      y = positions[2 * i + 1];
    const p = f(x - 0.33 * s, y + 0.51 * c, 4);
    const q = f(x + 0.92 * p - 0.29 * c + 13, y + 0.66 * s + 0.3 * p, 4);
    const z = f(x + 1.6 * p - 0.21 * s + 0.27 * q, y + 1.4 * q + 0.48 * c + 21);
    const b = f(x - 0.45 * s + q, y + 0.35 * c + p + 47, 3);
    const shape = Math.max(0, 0.43 + 0.54 * z + 0.31 * q + 0.29 * b + 0.22 * p);
    const filament = Math.exp(-Math.abs(z + 0.17) * 11) * (0.5 + 0.5 * q);
    out[i] = Math.min(255, (shape * shape * 0.83 + filament * 0.41) * 236);
  }
  await sharp(out, { raw: { width: w, height: h, channels: 1 } })
    .png({ compressionLevel: 1 })
    .toFile("work/haze/" + String(frame).padStart(3, "0") + ".png");
}
