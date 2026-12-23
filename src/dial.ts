import { sculpture, studio, dialArtwork } from "./prop";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export async function mountDial(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  lost: () => void,
  count: number,
) {
  const reference = new Image();
  reference.src = "/media/service-portrait.avif";
  const print = new Image();
  print.src = "/media/dial.webp";
  const stamp = host.querySelector<HTMLImageElement>(".maker")!;
  const [loaded] = await Promise.all([
    new GLTFLoader().loadAsync("/media/service-dial.glb"),
    reference.decode(),
    print.decode(),
    stamp.decode(),
  ]);
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  const camera = new T.PerspectiveCamera(43, 1, 0.1, 24);
  const stage = new T.Scene();
  const environment = studio();
  stage.environment = environment;
  stage.environmentIntensity = 1.48;
  const mount = new T.Group(),
    dial = new T.Group();
  stage.add(mount);
  mount.add(dial);
  dial.position.set(0.57, 0.04, 0);
  dial.scale.setScalar(0.88);
  const menu = loaded.scene;
  dial.add(menu);
  sculpture(mount, dial, reference);
  const face = dialArtwork(print);
  const relief = new T.MeshStandardMaterial({
    map: face,
    bumpMap: face,
    bumpScale: 0.055,
    roughness: 0.37,
    color: 0xd6d6d6,
    metalness: 0.48,
  });
  menu.traverse((node) => {
    if (node instanceof T.Mesh && node.material.name === "Print") {
      node.material.dispose();
      node.material = relief;
    }
  });
  const key = new T.DirectionalLight(0xffffff, 3.8);
  const rim = new T.DirectionalLight(0xffffff, 4.3);
  rim.position.set(3, 2, -3);
  const fill = new T.DirectionalLight(0xffffff, 1.65);
  fill.position.set(-3, 1, -1.5);
  stage.add(key, rim, fill, new T.HemisphereLight(0xffffff, 0x808080, 0.45));
  const ink = document.createElement("canvas");
  ink.width = 418;
  ink.height = 398;
  const mark = ink.getContext("2d")!;
  mark.filter = "grayscale(1)";
  mark.drawImage(stamp, 0, 0, ink.width, ink.height);
  const logo = new T.CanvasTexture(ink);
  logo.colorSpace = T.SRGBColorSpace;
  logo.needsUpdate = true;
  const seal = new T.Mesh(
    new T.PlaneGeometry(0.4, 0.38),
    new T.MeshBasicMaterial({ map: logo, transparent: true, opacity: 0.84 }),
  );
  seal.position.z = 0.035;
  dial.add(seal);
  const red = new T.Mesh(
    new T.RingGeometry(0.199, 0.225, 80),
    new T.MeshBasicMaterial({
      color: getComputedStyle(host).getPropertyValue("--accent").trim(),
      transparent: true,
      opacity: 0.96,
    }),
  );
  dial.add(red);
  const step = (2 * Math.PI) / count;
  function dispose() {
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.remove();
    const assets = new Set<T.Material | T.Texture | T.BufferGeometry>([
      environment,
    ]);
    stage.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      assets.add(node.geometry);
      for (const mat of [node.material].flat()) {
        assets.add(mat);
        for (const value of Object.values(mat))
          if (value instanceof T.Texture) assets.add(value);
      }
    });
    assets.forEach((asset) => asset.dispose());
    renderer.dispose();
  }
  function onLost() {
    dispose();
    lost();
  }
  // Warm up the shaders before starting the three-second clock.
  camera.position.z = 6;
  try {
    await renderer.compileAsync(stage, camera);
    renderer.render(stage, camera);
  } catch (error) {
    dispose();
    throw error;
  }
  canvas.addEventListener("webglcontextlost", onLost, { once: true });
  host.append(canvas);
  const portrait = matchMedia("(max-aspect-ratio:4/5)");
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return {
    dispose,
    draw(t: number, active: number) {
      const width = host.clientWidth;
      const size = Math.round(
        Math.min(width < 450 ? 760 : 1360, width * 1.42 * devicePixelRatio),
      );
      if (size !== canvas.width) renderer.setSize(size, size, false);
      // Sweep up into the light, arc around the silhouette, then ease into the close-up.
      const rise = smooth(Math.min(1, t * 3));
      const arc = smooth(Math.min(1, t * 1.48));
      const close = smooth(t);
      const turn = smooth(Math.max(0, (t - 0.13) / 0.87));
      camera.position.set(
        0,
        0.12,
        9.05 - 1.79 * rise - (portrait.matches ? 2.94 : 2.33) * close,
      );
      camera.lookAt(0.02, 0.12, 0);
      mount.rotation.set(
        0.326 - 0.656 * (1 - arc) - (portrait.matches ? 0.08 * close : 0),
        0.369 - 1.625 * (1 - arc),
        0.035 - 1.17 * (1 - rise) + 0.12 * Math.sin(Math.PI * close),
        "YXZ",
      );
      mount.position.set(-0.2 * (1 - arc), -1.54 * (1 - rise), 0);
      dial.rotation.z = Math.PI * 2 * (1 - turn);
      seal.rotation.z = -dial.rotation.z;
      key.position.set(-4 + 2 * close, 3.7, 3);
      red.position.set(
        Math.sin(active * step) * 0.662,
        Math.cos(active * step) * 0.662,
        0.028,
      );
      renderer.render(stage, camera);
    },
  };
}
