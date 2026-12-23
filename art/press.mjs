import sharp from "sharp";
import { join } from "node:path";
// Supply the approved master PNGs by name in the source directory.
const master = process.argv[2],
  media = "public/media/";
const path = (name) => join(master, name + ".png");
const limit = (value) => Math.max(0, Math.min(255, Math.round(value)));
// Seeded paper wear in overlapping patches. Dot radius follows the local tone.
function hash(x, y) {
  let v = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  v = Math.imul(v ^ (v >>> 13), 1274126177);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}
function cloud(x, y, size) {
  const u = x / size,
    v = y / size,
    a = Math.floor(u),
    b = Math.floor(v);
  const dx = u - a,
    dy = v - b;
  return (
    (1 - dy) * ((1 - dx) * hash(a, b) + dx * hash(a + 1, b)) +
    dy * ((1 - dx) * hash(a, b + 1) + dx * hash(a + 1, b + 1))
  );
}
async function print(input, name, width, dot = 0, color = true, hero = false) {
  const { data, info } = await input
    .resize({ width, withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 4;
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      const light = 0.26 * r + 0.65 * g + 0.09 * b;
      let red = color
        ? Math.min(105, Math.max(0, r - g - Math.abs(g - b) * 2 - 7))
        : 0;
      let value = light * 1.07;
      if (dot) {
        const edge = Math.max(
          0,
          1 -
            5 *
              Math.min(
                x / info.width,
                1 - x / info.width,
                y / info.height,
                1 - y / info.height,
              ),
        );
        const grit = hash(x, y);
        const field =
          0.48 * cloud(x, y, 86) +
          0.32 * cloud(x, y, 25) +
          0.2 * cloud(x, y, 7);
        // Reserve visible distress for peripheral shadows. Keep subjects and lettering sharp.
        const focalX = name.includes("chair")
          ? 0.73
          : name.includes("lounge") ||
              name.includes("coffee") ||
              name.includes("tools")
            ? 0.7
            : 0.5;
        const distanceFromFocus = Math.hypot(
          (x / info.width - focalX) * 1.8,
          (y / info.height - 0.52) * 1.35,
        );
        const strength = Math.max(
          0,
          Math.min(0.85, (distanceFromFocus - 0.38) * 1.9 + edge * 0.16),
        );
        const wear =
          strength *
          Math.max(
            0,
            Math.min(1, (field + 0.15 * edge + 0.16 * grit - 0.54) * 4.8),
          );
        const size = width > 1200 ? 5.5 : 4;
        const u = (x + y * 0.46) / size,
          v = (y - x * 0.46) / size;
        const distance = Math.hypot(u - Math.round(u), v - Math.round(v));
        const tone = Math.min(1, light / 40, Math.max(0, (154 - light) / 75));
        const radius =
          0.46 -
          light / 580 +
          0.12 * (hash(Math.round(u), Math.round(v)) - 0.5);
        const dots = distance < radius ? -53 : 24;
        value += tone * (wear * (dots + (grit - 0.5) * 39) + (grit - 0.5) * 3);
        if (grit > 0.976 && wear > 0.64) value += tone * 66;
      }
      // The dot screen belongs to this particular crop. No additional texture
      // moves over the photo when its wall rotates or when a swipe reverses.
      if (hero) {
        const nx = Math.min(x, info.width - 1 - x) / info.width;
        const ny = Math.min(y, info.height - 1 - y) / info.height;
        const edge = Math.min(nx / 0.175, ny / 0.114);
        if (edge < 1.5) {
          const seed = name.charCodeAt(6) * 129;
          const patch =
            cloud(x + seed, y, info.width * 0.058) * 0.68 +
            cloud(x, y + seed, 17) * 0.32;
          const grain = hash(x, y);
          const phase = Math.max(
            0,
            Math.min(1, edge + (patch - 0.54) * 0.75 + (grain - 0.5) * 0.11),
          );
          const k = phase * phase * (3 - 2 * phase);
          const pitch = info.width > 1250 ? 6.6 : 4.3;
          const u = (x + y * 0.44) / pitch,
            v = (y - x * 0.44) / pitch;
          const d = Math.hypot(u - Math.round(u), v - Math.round(v));
          const bright = Math.max(
            0,
            Math.min(1, (0.16 + 0.24 * Math.sqrt(light / 255) - d) * 9 + 0.18),
          );
          const ink =
            (0.28 + patch * 0.93) * (bright * (92 + light * 0.5) + 9 * grain);
          const blend = 4 * k * (1 - k);
          value = 8 + (value - 8) * k * (1 - 0.66 * blend) + ink * blend;
          red *= k;
          if (nx < 0.009 || ny < 0.009) {
            value = 8;
            red = 0;
          }
        }
      }
      data[i] = limit(value + red * 0.78);
      data[i + 1] = data[i + 2] = limit(value - red * 0.29);
    }
  const file = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .webp({ quality: hero ? 87 : 82 })
    .toFile(media + name + ".webp");
  console.log(name, Math.round(file.size / 1024));
}
// Each hero wall is printed separately for phone, square and wide layouts.
for (const [name, anchor] of [
  ["chair", 0.78],
  ["coffee", 0.85],
  ["lounge", 0.72],
  ["tools", 0.72],
]) {
  const file = name === "chair" ? media + "room.webp" : path(name);
  const { width, height } = await sharp(file).metadata();
  for (const [suffix, ratio] of [
    ["", 1.82],
    ["-mid", 1.16],
    ["-sm", 0.73],
  ]) {
    const w = Math.min(width, Math.round(height * ratio));
    const left = Math.round((width - w) * anchor);
    await print(
      sharp(file).extract({ left, top: 0, width: w, height }),
      "press-" + name + suffix,
      w,
      6,
      true,
      true,
    );
  }
}
for (const name of ["saloon-west", "saloon-east"]) {
  await print(sharp(path(name)), "press-" + name, 1881, 0);
}
if (process.argv.includes("--tour")) process.exit(0);
for (const name of ["masked", "doors", "outlaw"]) {
  const input = () =>
    sharp(name === "outlaw" ? media + "outlaw.webp" : path(name));
  await print(
    input(),
    "press-" + name,
    name === "doors" ? 1100 : name === "outlaw" ? 1390 : 1580,
    7,
    name !== "doors",
  );
  if (name !== "doors") await print(input(), "press-" + name + "-sm", 980, 4);
}
for (const side of [0, 1])
  await print(
    sharp(path("wanted")).extract({
      left: side * 887,
      top: 0,
      width: 887,
      height: 887,
    }),
    side ? "mustang" : "wanted",
    600,
    0,
    false,
  );

for (const name of ["saloon", "paper"]) {
  await print(
    sharp(path(name)),
    "press-" + name,
    name === "saloon" ? 2172 : 1600,
    0,
  );
}
