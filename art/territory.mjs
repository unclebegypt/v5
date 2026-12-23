// Fetch the public OSM road geometry into work/territory-1.json before running:
// [out:json];way["highway"~"^(motorway|trunk|primary|secondary)$"](29.945,31.38,30.17,31.726);out geom qt;
// OpenStreetMap contributors, ODbL. Retain attribution adjacent to the map.
import fs from "node:fs";
import sharp from "sharp";

const roads = JSON.parse(
  fs.readFileSync("work/territory-1.json", "utf8"),
).elements;
const width = 1600;
const height = 1088;
const project = ({ lon, lat }) => [
  Math.round(((lon - 31.38) / 0.346) * 1000),
  Math.round(((30.17 - lat) / 0.225) * 680),
];
const paths = ["", "", ""];
for (const road of roads) {
  const level =
    road.tags.highway === "secondary"
      ? 0
      : road.tags.highway === "primary"
        ? 1
        : 2;
  paths[level] +=
    "M" +
    road.geometry
      .map(project)
      .map((p) => p.join(" "))
      .join("L");
}

const grid = Array.from({ length: 17 }, (_, i) => {
  const p = i * 62.5;
  return `M${p} 0v680 M0 ${p}h1000`;
}).join("");
const roadsSvg = paths
  .map(
    (path, index) =>
      `<path d="${path}" stroke="#e8e8e8" stroke-opacity="${[0.32, 0.47, 0.62][index]}" stroke-width="${[0.7, 1.6, 2.9][index]}"/>` +
      (index === 2
        ? `<path d="${path}" stroke="#101010" stroke-opacity=".95" stroke-width="1.25"/>`
        : ""),
  )
  .join("");
const plate = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1000 680">

<g fill="none"><path d="${grid}" stroke="#aaa" stroke-opacity=".4" stroke-dasharray="1 4" stroke-width=".6"/>
${roadsSvg}</g></svg>`;

await sharp(Buffer.from(plate))
  .webp({ quality: 87 })
  .toFile("public/media/territory.webp");
