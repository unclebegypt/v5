import { Swipe, type SwipePoint } from "./swipe";

const photoIntervalMs = 3600;
const crossfadeMs = 1200;

export function bindTour() {
  const root = document.querySelector<HTMLElement>("#arrival")!;
  const camera = document.querySelector<HTMLElement>(".camera")!;
  const images = Array.from(camera.querySelectorAll("img"));
  if (images.length === 1) return () => {};
  let position = 0,
    active = false,
    reduced = false;
  let timer: number | undefined;
  let drag: Swipe | undefined;
  let offset = 0,
    width = 1;
  let pending: number | undefined;
  const load = (i: number) => {
    const img = images[i];
    if (!img.hasAttribute("src")) img.src = img.dataset.src!;
    return img;
  };
  const walls = images.map((img) => img.closest<HTMLElement>(".wall")!);
  const wrap = (i: number) => (i + walls.length) % walls.length;
  let raf = 0,
    from = 0,
    to = 0,
    amount = 0,
    dir = 1;
  function settle(index: number) {
    cancelAnimationFrame(raf);
    raf = 0;
    pending = undefined;
    camera.classList.remove("tracking");
    walls.forEach((wall, n) => {
      wall.style.visibility = n === index ? "visible" : "hidden";
      wall.style.opacity = n === index ? "1" : "0";
      wall.style.zIndex = "";
    });
    from = to = index;
    amount = 0;
  }
  // Leave the outgoing photograph opaque. The next exposure fades over it
  // without a dark dip, even when a drag reverses halfway through.
  function track(t: number) {
    amount = t;
    camera.classList.add("tracking");
    const outgoing = walls[from], incoming = walls[to];
    outgoing.style.visibility = incoming.style.visibility = "visible";
    outgoing.style.zIndex = "0";
    incoming.style.zIndex = "1";
    outgoing.style.opacity = "1";
    incoming.style.opacity = String(t);
  }
  function begin(index: number, direction: number) {
    if (to === index && dir === direction && to !== from) return;
    settle(amount > 0.5 ? to : from);
    to = index;
    dir = direction;
    load(index);
  }
  function finish(commit: boolean, direct = false) {
    const end = commit ? to : from;
    if (from === to || reduced || !active) {
      settle(end);
      return;
    }
    const initial = amount,
      delta = (commit ? 1 : 0) - initial;
    const duration = direct
      ? commit ? 150 + 300 * Math.abs(delta) : 200
      : commit ? Math.max(300, crossfadeMs * Math.abs(delta)) : 330;
    const at = performance.now();
    function step(now: number) {
      const t = Math.max(0, Math.min(1, (now - at) / duration));
      if (t === 1) {
        settle(end);
        return;
      }
      const progress = initial === 0
        ? (1 - Math.cos(Math.PI * t)) / 2
        : 1 - (1 - t) ** 3;
      track(initial + delta * progress);
      raf = requestAnimationFrame(step);
    }
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(step);
  }
  function schedule() {
    clearTimeout(timer);
    if (!active || reduced || drag) return;
    timer = window.setTimeout(() => {
      // Keep the current image on screen until the next photo is ready.
      for (let step = 1; step < images.length; step++) {
        const next = load(wrap(position + step));
        if (next.complete && next.naturalWidth) {
          turn(step);
          return;
        }
      }
      schedule();
    }, photoIntervalMs);
  }
  function turn(delta: number, direct = false) {
    position = wrap(position + delta);
    if (delta) begin(position, Math.sign(delta));
    finish(delta !== 0, direct);
    schedule();
  }
  images[0]
    .decode()
    .catch(() => {})
    .then(() => {
      if (active) images.forEach((_, i) => load(i));
    });
  root.onkeydown = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    turn(
      (e.key === "ArrowRight" ? 1 : -1) * (root.matches(":dir(rtl)") ? -1 : 1),
    );
  };
  function startDrag(e: SwipePoint) {
    drag = new Swipe(e);
    width = root.clientWidth;
    offset = 0;
    clearTimeout(timer);
  }
  function drawDrag() {
    raf = 0;
    const value = pending;
    pending = undefined;
    if (value === undefined) return;
    if (Math.abs(value) < 0.001) {
      settle(position);
      return;
    }
    const sign = Math.sign(value);
    if (dir !== sign || from !== position) settle(position);
    begin(wrap(position + sign), sign);
    track(Math.min(1, Math.abs(value)));
  }
  function moveDrag(e: SwipePoint) {
    if (drag?.id !== e.pointerId) return;
    const first = drag.axis === "pending";
    drag.update(e);
    if (drag.axis !== "horizontal" || reduced) return;
    if (first) {
      // Grab a moving scene where the finger found it.
      cancelAnimationFrame(raf);
      raf = 0;
      offset = dir * (to === position && from !== to ? amount - 1 : amount);
    }
    pending = offset + drag.distance / (width * (drag.touch ? 0.62 : 0.75));
    if (!raf) raf = requestAnimationFrame(drawDrag);
  }
  function release(kind: "end" | "cancel" | "pinch") {
    const gesture = drag;
    drag = undefined;
    if (!gesture || gesture.axis !== "horizontal") {
      schedule();
      return;
    }
    if (pending !== undefined) {
      cancelAnimationFrame(raf);
      drawDrag();
    }
    // A browser interruption has no trustworthy final coordinates. Keep a
    // deliberate swipe using the last real sample, but discard jitter and zoom.
    const step =
      kind === "end"
        ? gesture.direction()
        : kind === "cancel" &&
            Math.abs(gesture.distance) >= Math.min(56, width * 0.14)
          ? Math.sign(gesture.distance)
          : 0;
    turn(step, gesture.touch);
  }

  // A finger can lose pointer capture in WebKit while touch events continue.
  // Use a single stream per device so that the same swipe never finishes twice.
  const nativeTouch =
    "ontouchstart" in window || typeof TouchEvent !== "undefined";
  const control = (target: EventTarget | null) =>
    target instanceof Element && target.closest("button,a");
  function sample(t: Touch, e: TouchEvent): SwipePoint {
    return {
      pointerType: "touch",
      pointerId: t.identifier,
      clientX: t.clientX,
      clientY: t.clientY,
      timeStamp: e.timeStamp,
    };
  }
  if (nativeTouch) {
    root.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) {
          if (drag?.touch) release("pinch");
          return;
        }
        if (active && !control(e.target)) startDrag(sample(e.touches[0], e));
      },
      { passive: true },
    );
    root.addEventListener(
      "touchmove",
      (e) => {
        if (!drag?.touch) return;
        if (e.touches.length !== 1) {
          release("pinch");
          return;
        }
        moveDrag(sample(e.touches[0], e));
        if (drag.axis === "horizontal" && e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
    root.addEventListener(
      "touchend",
      (e) => {
        if (!drag?.touch) return;
        const finger = Array.from(e.changedTouches).find(
          (t) => t.identifier === drag?.id,
        );
        if (!finger) return;
        // A quick flick can begin and end between two touchmove samples.
        if (drag.axis === "pending") moveDrag(sample(finger, e));
        release("end");
      },
      { passive: true },
    );
    root.addEventListener(
      "touchcancel",
      () => {
        if (drag?.touch) release("cancel");
      },
      { passive: true },
    );
  }
  const usePointer = (e: PointerEvent) =>
    e.pointerType !== "touch" || !nativeTouch;
  root.onpointerdown = (e) => {
    if (!usePointer(e) || !e.isPrimary || e.button !== 0 || control(e.target))
      return;
    startDrag(e);
    root.setPointerCapture(e.pointerId);
  };
  root.onpointermove = (e) => {
    if (usePointer(e)) moveDrag(e);
  };
  root.onpointerup =
    root.onpointercancel =
    root.onlostpointercapture =
      (e) => {
        if (!usePointer(e) || drag?.id !== e.pointerId) return;
        if (e.type === "pointerup") drag.update(e);
        release(e.type === "pointerup" ? "end" : "cancel");
      };
  return (visible: boolean, reduce: boolean) => {
    reduced = reduce;
    active = visible;
    if (!active || reduced) {
      drag = undefined;
      settle(position);
    }
    if (active && images[0].complete) images.forEach((_, i) => load(i));
    schedule();
  };
}
