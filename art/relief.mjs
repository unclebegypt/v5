// Bake the two coin faces and the rotary service menu once, not at runtime.
import sharp from "sharp";
const N = 900,
  tau = 2 * Math.PI;
let seed = 24;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const texture = new Float32Array(N * N);
for (let scale of [2, 5, 14, 26, 62, 130]) {
  const w = Math.ceil(N / scale) + 1,
    values = Float32Array.from({ length: w * w }, () => random() - 0.5);
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) / scale,
      y = Math.floor(i / N) / scale,
      u = x % 1,
      v = y % 1,
      j = Math.floor(y) * w + Math.floor(x);
    texture[i] +=
      (values[j] * (1 - u) + values[j + 1] * u) * (1 - v) +
      (values[j + w] * (1 - u) + values[j + w + 1] * u) * v;
  }
}
for (let k = 0; k < 670; k++) {
  const x = random() * N,
    y = random() * N,
    a = random() * tau,
    len = random() ** 3 * 165,
    ink = (random() - 0.6) * 3;
  for (let j = 0; j < len; j++) {
    const index =
      Math.floor(y + Math.sin(a) * j) * N + Math.floor(x + Math.cos(a) * j);
    texture[index] += ink * (1 - j / len);
  }
}
const base = await sharp("public/media/bandit.svg", { density: 240 })
  .resize(430, 410, { fit: "contain" })
  .extractChannel(3)
  .raw()
  .toBuffer();
function arc(text) {
  const widths = Array.from(text, (c) =>
    c === " " ? 24 : c === "." ? 21 : /[ltr]/.test(c) ? 30 : 48,
  );
  let a = -widths.reduce((v, n) => v + n, 0) / 2;
  return Array.from(text, (c, i) => {
    const x = (((a + widths[i] / 2) / 351) * 180) / Math.PI;
    a += widths[i];
    return (
      '<text transform="translate(450 450) rotate(' +
      -x +
      ')" y="374" font-size="74">' +
      c +
      "</text>"
    );
  }).join("");
}
for (const mode of ["iron", "iron-vip", "dial"]) {
  const dial = mode === "dial";
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><g font-family="Georgia" fill="white" text-anchor="middle" font-weight="bold">' +
    (dial
      ? ""
      : arc("Better B Bold.") +
        Array.from(
          "UNCLE.B",
          (c, i) =>
            '<text transform="translate(450 450) rotate(' +
            (i - 3) * 10.2 +
            ')" y="-321" font-size="68">' +
            c +
            "</text>",
        ).join("") +
        (mode === "iron-vip"
          ? '<text x="450" y="502" font-size="207">VIP</text>'
          : "")) +
    "</g></svg>";
  const art = await sharp(Buffer.from(svg)).extractChannel(3).raw().toBuffer();
  const height = new Float32Array(N * N),
    tint = new Float32Array(N * N);
  const pix = Buffer.alloc(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) - 450,
      y = Math.floor(i / N) - 450,
      r = Math.hypot(x, y),
      a = Math.atan2(x, -y);
    const rough = texture[i],
      radius = r + rough * 0.95;
    const ridge = (d, w) => Math.max(0, 1 - Math.abs(d) / w);
    let z = 0,
      level = 64;
    z += 8 * ridge(radius - 437, 10) + 2 * ridge(radius - 424, 3);
    if (radius > 428) level += 55;
    if (dial) {
      const slot = (Math.round((a / tau) * 6) * tau) / 6;
      const d =
        Math.hypot(x - 298 * Math.sin(slot), y + 298 * Math.cos(slot)) + rough;
      const recess = Math.max(0, Math.min(1, (105 - d) / 10));
      z += 5 * ridge(d - 113, 6) - 23 * recess + 4 * ridge(d - 122, 2);
      level = 89 - 68 * recess + (radius < 138 ? -38 : 0);
      z += 7 * ridge(radius - 140, 9) + 3 * ridge(radius - 153, 2);
      if (radius > 408 && radius < 426) z += Math.sin(a * 180) * 1.35;
      if (radius < 125) level -= 17;
      // Silver, embossed roundels in the printed artwork.
      if (d < 91) {
        const azimuth = Math.atan2(
          y + 298 * Math.cos(slot),
          x - 298 * Math.sin(slot),
        );
        z +=
          18 +
          5 * ridge(d - 85, 5) -
          2 * ridge(d - 76, 2) +
          3 * ridge(d - 35, 3);
        level =
          148 +
          31 * Math.cos(azimuth * 2 + 0.6) +
          14 * Math.sin(azimuth * 5) +
          Math.sin(2.3 * d) * 6;
        if (d < 34) {
          z -= 5;
          level = 22;
        }
        if (d < 27) {
          z += 4 + 4 * ridge(d, 27);
          level = 114;
        }
        const marks = Math.abs(Math.sin((azimuth - slot) * 4));
        if (Math.abs(d - 56) + marks * 19 < 8) {
          z -= 2.2;
          level = 58;
        }
      }
    } else {
      const bead = Math.hypot(
        radius - 408,
        ((a * 108) / tau - Math.round((a * 108) / tau)) * 23.7,
      );
      z +=
        Math.sqrt(Math.max(0, 64 - bead * bead)) +
        3 * ridge(radius - 394, 4) +
        4 * ridge(radius - 292, 4) +
        2 * ridge(radius - 282, 3);
      const j = (Math.floor(i / N) - 245) * 430 + (i % N) - 235;
      const mask =
        Math.max(
          art[i],
          mode === "iron" && Math.abs(x) < 215 && Math.abs(y) < 205
            ? base[j]
            : 0,
        ) / 255;
      z += mask * 6;
      level += mask * 108 + (bead < 8 ? 46 : 0);
      const star = Math.abs(Math.abs(x) - 350) + Math.abs(y) < 24;
      if (star) {
        z += 5;
        level += 85;
      }
    }
    tint[i] = level + rough * 23 + Math.sin(radius * 2.7) * 3;
    height[i] = z + rough * 0.42 + random() * 0.19;
    pix[i * 4 + 3] = Math.max(0, Math.min(255, (448 - radius) * 236));
  }
  for (let i = N; i < N * N - N; i++) {
    const dx = (height[i + 1] - height[i - 1]) * 0.6,
      dy = (height[i + N] - height[i - N]) * 0.6;
    const light = (dx * 0.43 + dy * 0.82 + 0.55) / Math.hypot(dx, dy, 1);
    const a = Math.atan2(Math.floor(i / N) - 450, (i % N) - 450);
    const polish =
      1 + 0.23 * Math.cos(a * 2 - 1) + 0.12 * Math.sin(a * 5 + 0.4);
    const value =
      tint[i] * polish * (0.46 + light * 0.9) +
      Math.max(0, light) ** 7 * 85 +
      (random() - 0.5) * 17;
    const v = Math.min(255, Math.max(5, value));
    pix[i * 4] = v;
    pix[i * 4 + 1] = v;
    pix[i * 4 + 2] = v * 0.985;
  }
  await sharp(pix, { raw: { width: N, height: N, channels: 4 } })
    .webp({ quality: 86 })
    .toFile("public/media/" + mode + ".webp");
  await sharp("public/media/" + mode + ".webp")
    .resize(410)
    .png()
    .toFile("work/test-" + mode + ".png");
}
