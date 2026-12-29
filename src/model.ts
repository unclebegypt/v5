import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
export async function mount(host: HTMLElement) {
  const canvas = document.createElement("canvas");
  if (!canvas.getContext("webgl2", { alpha: true, antialias: true })) return;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const { scene: item } = await new GLTFLoader().loadAsync("/media/shears.glb");
  const env = new RoomEnvironment(),
    pm = new T.PMREMGenerator(renderer),
    target = pm.fromScene(env, 0.025);
  const scene = new T.Scene();
  scene.environment = target.texture;
  scene.environmentIntensity = 1.65;
  pm.dispose();
  env.dispose();
  const cam = new T.PerspectiveCamera(32, 1, 0.1, 20);
  cam.position.z = 5;
  const key = new T.DirectionalLight(0xf2f2f2, 3);
  key.position.set(-1.8, 2.7, 1);
  const rim = new T.DirectionalLight(0xf2f2f2, 2);
  rim.position.set(3, 1, 1);
  scene.add(item, key, rim);
  host.append(canvas);
  const halves = ["Thumb", "Finger"].map((name) => item.getObjectByName(name)!);
  let size = 0;
  function draw(d: number, x: number, y: number, paused: boolean) {
    const live = !paused && innerWidth >= 1024 && Math.abs(d) < 0.92;
    host.classList.toggle("live", live);
    if (!live) return;
    const w = Math.min(1440, Math.round(host.clientWidth * devicePixelRatio));
    if (w !== size) {
      renderer.setSize(w, w, false);
      size = w;
    }
    item.rotation.set(
      0.13 + y * 0.7,
      0.34 + x * 0.94 + d * 2.8,
      -0.66 - d * 0.29,
    );
    halves.forEach(
      (o, i) =>
        (o.rotation.z = (i ? 1 : -1) * (0.22 + 0.13 * Math.sin(d * 8 + 2 * x))),
    );
    renderer.render(scene, cam);
  }
  canvas.addEventListener("webglcontextlost", () => host.classList.remove("live"));
  return { draw };
}
