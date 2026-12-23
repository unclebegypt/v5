import {
  mergeGeometries,
  toCreasedNormals,
} from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";

// Small, repeatable studio reflection and material maps, generated only on Services.
function texture(
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}
export function studio() {
  const map = texture(512, 256, (c) => {
    const light = c.createLinearGradient(0, 0, 0, 256);
    light.addColorStop(0, "#c1c1c1");
    light.addColorStop(0.23, "#393939");
    light.addColorStop(0.57, "#121212");
    light.addColorStop(0.9, "#505050");
    light.addColorStop(1, "#181818");
    c.fillStyle = light;
    c.fillRect(0, 0, 512, 256);
    for (const [x, y, w, h] of [
      [15, 45, 22, 120],
      [140, 78, 8, 84],
      [215, 51, 78, 44],
      [325, 16, 34, 103],
      [458, 57, 13, 140],
    ]) {
      c.fillStyle = "#ffffff";
      c.fillRect(x, y, w, h);
    }
  });
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
function finish() {
  const map = texture(256, 512, (c) => {
    let seed = 74;
    const pixels = c.createImageData(256, 512);
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 256; x++) {
        seed = (seed * 16807) % 2147483647;
        const value =
          211 + 5 * Math.sin(y * 1.4) + (seed / 2147483647 - 0.5) * 32;
        const i = (y * 256 + x) * 4;
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
        pixels.data[i + 3] = 255;
      }
    c.putImageData(pixels, 0, 0);
  });
  map.repeat.set(1, 0.5);
  return map;
}

// Original silver leaf tooling. A dark cut under each pale line gives the
// pattern depth at phone sizes without drawing a second transparent overlay.
function flourish(c: CanvasRenderingContext2D) {
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    const line = (path: string, width: number, leaf = false) => {
      const p = new Path2D(path);
      c.strokeStyle = "#101010";
      c.lineWidth = width + 5;
      c.stroke(p);
      c.fillStyle = "#bdbdbd";
      if (leaf) c.fill(p);
      c.lineWidth = width;
      c.strokeStyle = "#ededed";
      c.stroke(p);
    };
    line(
      "M0 230 C6 163 94 163 92 77 C90 6 14 6 19 62 C23 93 60 89 58 65 C57 52 43 51 42 64",
      6,
    );
    line("M8 178 C14 138 0 99 12 76 C12 105 57 111 8 178Z", 2, true);
    line("M39 143 C48 98 76 114 81 68 Q84 115 39 143Z", 1.5, true);
    line("M36 192 C65 157 93 161 104 122 Q108 175 36 192Z", 2, true);
    line("M0 60 Q5 6 53 5 Q14 -1 0 20Z", 2, true);
    c.restore();
  }
}
export function dialArtwork(print: HTMLImageElement) {
  const map = texture(1024, 1024, (c) => {
    c.filter = "grayscale(1)";
    c.drawImage(print, 0, 0, 1024, 1024);
    c.filter = "none";
    c.translate(512, 512);
    c.rotate(Math.PI / 6);
    for (let i = 0; i < 6; i++) {
      // Carve the narrow spaces between the six existing service positions.
      c.save();
      c.translate(0, -469);
      c.scale(0.46, 0.65);
      flourish(c);
      c.restore();
      c.save();
      c.translate(0, -169);
      c.scale(0.29, -0.51);
      flourish(c);
      c.restore();
      c.rotate(Math.PI / 3);
    }
  });
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  return map;
}

// A solid two-sided stage relief. All paths are in the supplied artwork's
// pixel coordinates. Both faces share the photograph, with a rounded silver
// edge carrying the engraving around to the camera-facing side.
function galleryRelief(root: T.Group, image: HTMLImageElement) {
  const group = new T.Group();
  group.position.x = -0.74;
  root.add(group);
  const photo = texture(image.naturalWidth, image.naturalHeight, (c) => {
    c.drawImage(image, 0, 0);
    const rgba = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
    for (let i = 0; i < rgba.data.length; i += 4) {
      const grey =
        0.213 * rgba.data[i] +
        0.715 * rgba.data[i + 1] +
        0.072 * rgba.data[i + 2];
      rgba.data[i] = rgba.data[i + 1] = rgba.data[i + 2] = grey;
    }
    c.putImageData(rgba, 0, 0);
  });
  photo.colorSpace = T.SRGBColorSpace;
  photo.anisotropy = 4;
  const print = new T.MeshStandardMaterial({
    map: photo,
    emissiveMap: photo,
    emissive: 0x999999,
    color: 0xbdbdbd,
    metalness: 0.37,
    roughness: 0.45,
    bumpMap: photo,
    bumpScale: 0.009,
  });
  const silver = new T.MeshStandardMaterial({
    color: 0xa6a6a6,
    metalness: 0.84,
    roughness: 0.31,
  });
  const satin = new T.MeshStandardMaterial({
    color: 0x484848,
    metalness: 0.77,
    roughness: 0.32,
  });
  // Carry the pale relief detail into the close-up without introducing a tint.
  const relief = texture(256, 384, (c) => {
    c.fillStyle = "#dedede";
    c.fillRect(0, 0, 256, 384);
    c.save();
    c.beginPath();
    c.ellipse(128, 192, 103, 156, 0, 0, Math.PI * 2);
    c.clip();
    c.drawImage(photo.image, 594, 276, 98, 133, 23, 36, 210, 312);
    // Exclude the dark background at the edge of the pale motif.
    const detail = c.getImageData(0, 0, 256, 384);
    for (let i = 0; i < detail.data.length; i += 4) {
      const value = detail.data[i];
      const shade =
        value < 150
          ? 222
          : Math.max(156, Math.min(226, 222 + (value - 220) * 1.8));
      detail.data[i] = detail.data[i + 1] = detail.data[i + 2] = shade;
    }
    c.putImageData(detail, 0, 0);
    c.restore();
  });
  relief.colorSpace = T.SRGBColorSpace;
  relief.wrapS = relief.wrapT = T.ClampToEdgeWrapping;
  const pearl = new T.MeshStandardMaterial({
    color: 0xc0c0c0,
    map: relief,
    bumpMap: relief,
    bumpScale: 0.005,
    metalness: 0.19,
    roughness: 0.38,
  });
  const etched = texture(256, 512, (c) => {
    c.drawImage(photo.image, 438, 121, 40, 81, 0, 0, 256, 256);
    c.translate(0, 512);
    c.scale(1, -1);
    c.drawImage(photo.image, 438, 121, 40, 81, 0, 0, 256, 256);
    c.setTransform(1, 0, 0, 1, 128, 0);
    for (const x of [-119, 115]) {
      c.fillStyle = "#dedede";
      c.fillRect(x, 0, 4, 512);
    }
  });
  etched.colorSpace = T.SRGBColorSpace;
  etched.anisotropy = 4;
  const chase = new T.MeshStandardMaterial({
    map: etched,
    roughness: 0.36,
    metalness: 0.64,
    bumpMap: etched,
    bumpScale: 0.016,
  });
  const incised = texture(256, 512, (c) => {
    c.fillStyle = "#424242";
    c.fillRect(0, 0, 256, 512);
    c.drawImage(etched.image, 25, 0, 206, 512);
    for (const x of [9, 238]) {
      c.fillStyle = "#181818";
      c.fillRect(x - 5, 0, 17, 512);
      c.fillStyle = "#dadada";
      c.fillRect(x, 0, 7, 512);
    }
  });
  incised.colorSpace = T.SRGBColorSpace;
  incised.anisotropy = 4;
  const spine = new T.MeshStandardMaterial({
    map: incised,
    bumpMap: incised,
    bumpScale: 0.012,
    roughness: 0.38,
    metalness: 0.49,
  });
  function layer(
    outline: T.Shape,
    depth: number,
    bevel: number,
    edge: T.Material,
    paint: T.Material = print,
  ) {
    const geo = new T.ExtrudeGeometry(outline, {
      depth,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 5,
      curveSegments: 16,
    });
    const { position, uv } = geo.attributes;
    const sides = geo.groups[1].start;
    for (let n = 0; n < position.count; n++) {
      const x = position.getX(n),
        y = position.getY(n),
        z = position.getZ(n) - depth / 2;
      if (n < sides) {
        uv.setXY(n, x / image.naturalWidth, 1 - y / image.naturalHeight);
      } else {
        const v = edge === pearl ? (y - 226) / 75 : (x + y - 452) / 116;
        uv.setXY(n, 0.5 + z / (depth + 2 * bevel), 1 - v);
      }
      const taper =
        1 -
        0.55 *
          T.MathUtils.smoothstep(x, 525, 579) *
          (1 - T.MathUtils.smoothstep(y, 135, 153));
      position.setXYZ(n, (z * taper) / 114, (176 - y) / 114, (x - 492) / 114);
    }
    // A reflection in the vertical axis is cancelled by the axis swap above.
    const soft = toCreasedNormals(geo, Math.PI / 3);
    group.add(new T.Mesh(soft, [paint, edge]));
  }
  // Continuous profile with a negative-space loop, drawn as a single illustration.
  const shape = new T.Shape();
  shape.moveTo(68, 101);
  shape.lineTo(90, 101);
  shape.lineTo(94, 91);
  shape.quadraticCurveTo(103, 73, 127, 73);
  shape.lineTo(132, 95);
  shape.lineTo(324, 106);
  shape.quadraticCurveTo(365, 93, 391, 98);
  shape.lineTo(501, 108);
  shape.quadraticCurveTo(519, 133, 541, 131);
  shape.bezierCurveTo(567, 130, 570, 104, 587, 110);
  shape.bezierCurveTo(565, 121, 572, 142, 542, 151);
  shape.quadraticCurveTo(551, 180, 541, 193);
  shape.quadraticCurveTo(559, 205, 558, 228);
  shape.quadraticCurveTo(633, 229, 661, 290);
  shape.lineTo(717, 437);
  shape.lineTo(583, 432);
  shape.bezierCurveTo(602, 353, 603, 309, 547, 291);
  shape.bezierCurveTo(494, 286, 523, 340, 471, 327);
  shape.bezierCurveTo(390, 320, 451, 277, 409, 248);
  shape.lineTo(358, 230);
  shape.lineTo(327, 167);
  shape.lineTo(73, 146);
  shape.closePath();
  const cut = new T.Path();
  cut.moveTo(461, 261);
  cut.quadraticCurveTo(421, 259, 428, 302);
  cut.quadraticCurveTo(430, 324, 483, 325);
  cut.quadraticCurveTo(512, 319, 503, 276);
  cut.closePath();
  shape.holes.push(cut);
  layer(shape, 27, 2.3, spine);

  const border = new T.Shape();
  border.moveTo(344, 107);
  border.quadraticCurveTo(351, 99, 389, 101);
  border.lineTo(498, 109);
  border.bezierCurveTo(544, 139, 545, 186, 520, 205);
  border.lineTo(536, 217);
  border.lineTo(535, 279);
  border.lineTo(358, 229);
  border.lineTo(335, 171);
  border.closePath();
  layer(border, 49, 6, chase);
  const inlay = new T.Shape();
  inlay.moveTo(375, 109);
  inlay.lineTo(486, 114);
  inlay.lineTo(481, 219);
  inlay.lineTo(369, 214);
  inlay.closePath();
  layer(inlay, 64, 4.5, satin);

  const porcelain = new T.Shape();
  porcelain.moveTo(548, 234);
  porcelain.bezierCurveTo(670, 230, 677, 358, 715, 434);
  porcelain.quadraticCurveTo(659, 427, 588, 429);
  porcelain.bezierCurveTo(612, 329, 585, 304, 545, 289);
  porcelain.closePath();
  layer(porcelain, 45, 14, pearl);

  // Raised silver linework and a small ornamental finial.
  const stripe = new T.Shape();
  stripe.moveTo(72, 103);
  stripe.lineTo(331, 109);
  stripe.lineTo(325, 143);
  stripe.lineTo(72, 123);
  stripe.closePath();
  layer(stripe, 22, 9, silver);
  const accent = new T.Shape();
  accent.moveTo(505, 117);
  accent.quadraticCurveTo(537, 147, 568, 118);
  accent.quadraticCurveTo(545, 159, 524, 151);
  accent.closePath();
  layer(accent, 33, 2.3, spine);
}

// Sculpt the grooves into the reflective surface so their silhouettes and
// highlights respond to the camera. Vertex shading softens the recessed edges.
function flutedSurface() {
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    uv: number[] = [];
  const rows = [
    [-1.4, 0],
    [-1.28, 0],
    [-1.21, 0.62],
    [-1.12, 1],
    [-0.76, 1],
    [-0.63, 0.74],
    [-0.56, 0],
    [-0.405, 0],
  ];
  const steps = 192;
  rows.forEach(([z, depth], j) => {
    for (let i = 0; i <= steps; i++) {
      const a = (Math.PI * 2 * i) / steps;
      const groove = depth * Math.pow(Math.max(0, Math.cos(12 * a)), 1.55);
      const r = 0.967 - 0.065 * groove;
      points.push(r * Math.sin(a), r * Math.cos(a), z);
      const light =
        (1 - groove * 0.67) * (j === 0 || j === rows.length - 1 ? 0.29 : 1);
      colors.push(light, light, light);
      uv.push((i / steps) * 6, z);
      if (i && j) {
        const n = points.length / 3 - 1,
          k = n - steps - 1;
        indices.push(n, k, n - 1, k, k - 1, n - 1);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function sculpture(
  root: T.Group,
  dial: T.Group,
  reference: HTMLImageElement,
) {
  galleryRelief(root, reference);
  const brushed = finish();
  const metal = (color: number, roughness = 0.36) =>
    new T.MeshStandardMaterial({
      color,
      metalness: 0.78,
      roughness,
      map: brushed,
      roughnessMap: brushed,
    });
  const iron = metal(0x606060, 0.345),
    dark = metal(0x222222, 0.44),
    edge = metal(0xaaaaaa, 0.27),
    silver = metal(0xdadada, 0.26);
  function add(
    parent: T.Group,
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  // Recessed edge and ornamental fluting behind the existing Blender medallion.
  const band = (radius: number, length: number, z: number, mat: T.Material) => {
    const mesh = add(
      dial,
      new T.CylinderGeometry(radius, radius, length, 80),
      mat,
      0,
      0,
      z,
    );
    mesh.rotation.x = Math.PI / 2;
  };
  const machined = metal(0x888888, 0.34);
  machined.vertexColors = true;
  add(dial, flutedSurface(), machined, 0, 0, 0);
  band(0.98, 0.07, -1.395, edge);
  band(0.993, 0.032, -1.342, dark);
  band(0.977, 0.016, -1.307, silver);
  band(0.978, 0.012, -0.487, silver);
  band(0.99, 0.042, -0.451, dark);
  for (const r of [0.32, 0.939, 0.986])
    add(dial, new T.TorusGeometry(r, 0.009, 8, 96), silver, 0, 0, 0.014);
  // Repeated index details are batched so the dial stays inexpensive on mobile.
  const tick = new T.BoxGeometry(0.008, 0.032, 0.013);
  for (let i = 0; i < 120; i++) {
    const a = (i * Math.PI) / 60;
    const mark = add(
      dial,
      tick,
      i % 5 === 0 ? silver : iron,
      0.962 * Math.sin(a),
      0.962 * Math.cos(a),
      0.013,
    );
    mark.rotation.z = -a;
    mark.scale.y = i % 5 === 0 ? 1 : 0.54;
  }
  const lip = new T.TorusGeometry(0.252, 0.011, 8, 56);
  const core = new T.TorusGeometry(0.078, 0.006, 8, 40);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      x = 0.662 * Math.sin(a),
      y = 0.662 * Math.cos(a);
    add(dial, lip, edge, x, y, 0.035);
    add(dial, core, silver, x, y, 0.055);
  }

  batch(dial);
}

function batch(group: T.Group) {
  // Only combine fixed trim, leaving the original GLB and live overlays alone.
  const groups = new Map<T.Material, T.Mesh[]>();
  for (const mesh of group.children) {
    if (!(mesh instanceof T.Mesh)) continue;
    if (!groups.has(mesh.material)) groups.set(mesh.material, []);
    groups.get(mesh.material)!.push(mesh);
  }
  for (const [material, meshes] of groups) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((mesh) => {
      mesh.updateMatrix();
      const source = mesh.geometry as T.BufferGeometry;
      const geo = source.index ? source.toNonIndexed() : source.clone();
      source.dispose();
      return geo.applyMatrix4(mesh.matrix);
    });
    const merged = mergeGeometries(parts);
    group.remove(...meshes);
    group.add(new T.Mesh(merged, material));
    parts.forEach((part) => part.dispose());
  }
}
