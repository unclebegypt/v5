// Data © OpenStreetMap contributors, ODbL. Save a JSON response from Overpass as work/streets.json.
// [out:json];way[highway](30.03,31.558,30.135,31.728);out geom qt;
// Regional roads in work/cairo-wide.json give the overview its wider coverage.
// [out:json][timeout:90];way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$"](29.93,31.34,30.22,31.81);out geom qt;
// All Seasons Park, way 1065075859. Keep the pin at 74%, 50% in territory.css.
import fs from "node:fs";
import sharp from "sharp";
const roads = new Map();
for (const file of ["streets", "cairo-wide"]) {
  const { elements } = JSON.parse(fs.readFileSync("work/" + file + ".json", "utf8"));
  for (const way of elements) roads.set(way.id, way);
}
const w = 1440,
  h = 1080;
const project = ({ lon, lat }) => [
  Math.round(w * 0.74 + (lon - 31.66579) * 9750 * 0.36),
  Math.round(h * 0.50 + (30.07805 - lat) * 11264 * 0.36),
];
const paths = ["", "", "", ""];
for (const road of roads.values()) {
  const type = road.tags.highway;
  const points = road.geometry.map(project);
  const level = type.endsWith("_link") ? 0 : /^(motorway|trunk)/.test(type)
    ? 3
    : /primary/.test(type)
      ? 2
      : /secondary|tertiary/.test(type)
        ? 1
        : 0;
  paths[level] += "M" + points.map((p) => p.join(" ")).join("L");
}
let svg =
  '<svg width="2160" height="1620" viewBox="0 0 1440 1080" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#e8e3d7"/><g stroke="#463f38" stroke-opacity=".28">';
for (let n = 0; n < w; n += 90)
  svg +=
    '<path d="M' + n + " 0v1080 M0 " + n + 'h1440" stroke-dasharray="3 5"/>';
svg += "</g>";
paths.forEach((d, n) => {
  svg +=
    '<path d="' +
    d +
    '" fill="none" stroke="#252421" stroke-opacity="' +
    [0.42, 0.60, 0.79, 0.96][n] +
    '" stroke-width="' +
    [0.85, 1.8, 3.0, 4.8][n] +
    '"/>';
  if (n > 0)
    svg +=
      '<path d="' +
      d +
      '" fill="none" stroke="#e8e3d7" stroke-width="' +
      [0, 0.6, 1.2, 2.2][n] +
      '"/>';
});
svg += "</svg>";
const scale = 1.5;
const width = w * scale,
  height = h * scale;
const data = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
let seed = 123;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
for (let i = 0; i < width * height; i++) {
  const x = (i % width) / scale,
    y = Math.floor(i / width) / scale;
  const edge =
    Math.min(x, w - x, y, h - y) +
    Math.sin(x / 11) * 2 +
    Math.cos(y / 12) * 2 +
    rand() * 7;
  const wear =
    (rand() - 0.5) * 14 +
    Math.sin(x / 78 + y / 55) * 6 +
    Math.cos(y / 33 - x / 37) * 3 -
    67 * Math.exp(-edge / 56) -
    20 * Math.exp(-Math.abs(x - w / 2) / 8) -
    9 * Math.exp(-Math.abs(y - h / 2) / 6);
  for (let c = 0; c < 3; c++)
    data[3 * i + c] =
      edge < 9 ? 16 : Math.max(0, Math.min(255, data[3 * i + c] + wear));
}
await sharp(data, { raw: { width, height, channels: 3 } })
  .webp({ quality: 80 })
  .toFile("public/media/madinaty-region.webp");
await sharp("public/media/madinaty-region.webp")
  .resize(720)
  .png()
  .toFile("work/test-map.png");
