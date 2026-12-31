import { Swipe, type SwipePoint } from "./swipe";

const autoplayMs = 2400;
const manualHoldMs = 5500;

export function bindServices(
  service: HTMLElement,
  dial: HTMLElement,
  controls: HTMLElement,
) {
  const buttons = Array.from(
    service.querySelectorAll<HTMLButtonElement>(".choices button"),
  );
  const bores = Array.from(dial.querySelectorAll<HTMLElement>(".bore"));
  const descriptions = service.querySelector<HTMLElement>(".descriptions")!;
  const auto = controls.querySelector<HTMLButtonElement>("[data-auto]")!;
  const chamber = service.querySelector<HTMLButtonElement>(".turn-cylinder")!;
  const count = buttons.length;
  const rtl = document.documentElement.dir === "rtl";
  let position = 0;
  let current = -1;
  let coast = 0;
  let stopped = false;
  let paused = false;
  let optedIn = false;
  let visible = false;
  let timer: number | undefined;
  let progress: Animation | undefined;

  function schedule(delay = autoplayMs) {
    clearTimeout(timer);
    progress?.cancel();
    const running = (!paused || optedIn) && !stopped;
    auto.setAttribute(
      "aria-label",
      (running ? auto.dataset.stop : auto.dataset.play)!,
    );
    auto.dataset.running = String(running);
    descriptions.setAttribute("aria-live", running ? "off" : "polite");
    if (!visible || !running) return;
    timer = window.setTimeout(() => rotate(1, false), delay);
    progress = buttons[current]
      .querySelector("span")!
      .animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: delay,
      });
  }

  // Keep a continuous angle across the seam between the last and first slots.
  function render(value: number) {
    position = value;
    dial.style.setProperty("--rotation", (-position * 360) / count + "deg");
    const nearest = ((Math.round(position) % count) + count) % count;
    if (nearest === current) return;
    current = nearest;
    buttons.forEach((button, index) => {
      const selected = index === current;
      button.setAttribute("aria-pressed", String(selected));
      descriptions.children[index].setAttribute(
        "aria-hidden",
        String(!selected),
      );
      bores[index].classList.toggle("selected", selected);
    });
    chamber.setAttribute("aria-describedby", "description-" + current);
  }
  function rotate(delta: number, manual = true) {
    cancelAnimationFrame(coast);
    coast = 0;
    dial.classList.remove("dragging");
    render(Math.round(position) + delta);
    schedule(manual ? manualHoldMs : autoplayMs);
  }
  function choose(index: number) {
    const steps = (index - current + count) % count;
    rotate(steps > count / 2 ? steps - count : steps);
  }
  buttons.forEach((button, index) => (button.onclick = () => choose(index)));
  controls.querySelector<HTMLElement>("[data-back]")!.onclick = () => rotate(-1);
  controls.querySelector<HTMLElement>("[data-forward]")!.onclick = () =>
    rotate(1);
  auto.onclick = () => {
    if (paused) optedIn = !optedIn;
    stopped = paused ? false : !stopped;
    schedule();
  };

  document.addEventListener("keydown", (event) => {
    if (
      !visible ||
      event.defaultPrevented ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey
    )
      return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    rotate((event.key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1));
    if (buttons.includes(document.activeElement as HTMLButtonElement))
      buttons[current].focus({ preventScroll: true });
  });

  let drag: Swipe | undefined;
  let suppressClick = false;
  let origin = 0;
  let spacing = 0;
  function start(point: SwipePoint) {
    cancelAnimationFrame(coast);
    coast = 0;
    origin = position;
    spacing = Math.max(128, Math.min(232, innerWidth * 0.33));
    drag = new Swipe(point);
    suppressClick = false;
    clearTimeout(timer);
    progress?.pause();
  }
  function move(point: SwipePoint) {
    if (!drag || drag.id !== point.pointerId) return;
    drag.update(point);
    if (paused || drag.axis !== "horizontal") return;
    if (!dial.classList.contains("dragging") && dial.getAnimations().length) {
      // Catch a button or autoplay turn at its visible angle.
      const matrix = new DOMMatrix(getComputedStyle(dial).transform);
      const angle = (-Math.atan2(matrix.b, matrix.a) * count) / (2 * Math.PI);
      origin = angle + count * Math.round((position - angle) / count);
    }
    dial.classList.add("dragging");
    render(origin + drag.distance / spacing);
  }
  function release(cancel = false) {
    if (!drag) return;
    const swipe = drag;
    suppressClick = cancel || drag.axis !== "pending";
    drag = undefined;
    if (cancel || swipe.axis !== "horizontal" || paused)
      return rotate(cancel ? 0 : swipe.direction(), false);

    // Measure travel in chambers. Limit the throw on short, sharp flicks.
    const speed = swipe.velocity / spacing;
    const travel = Math.min(
      1.5,
      Math.abs(swipe.distance / spacing) * 0.64,
      Math.max(0, Math.abs(speed) - 0.0009) * 155,
    );
    const from = position;
    let target = Math.round(from + Math.sign(speed) * travel);
    if (travel && target === Math.round(origin) && Math.abs(from - origin) < 0.5)
      target += swipe.direction();
    const distance = target - from;
    const duration = Math.min(
      390,
      Math.max(120, (3 * Math.abs(distance)) / Math.max(0.0045, Math.abs(speed))),
    );
    const startTime = performance.now();
    function settle(now: number) {
      const t = Math.max(0, (now - startTime) / duration);
      if (t >= 1) {
        render(target);
        return rotate(0);
      }
      render(from + distance * (1 - (1 - t) ** 3));
      coast = requestAnimationFrame(settle);
    }
    coast = requestAnimationFrame(settle);
  }

  // WebKit can cancel a pointer mid-swipe. Claim only horizontal touch
  // movement, leaving vertical gestures and two-finger zoom to the browser.
  const nativeTouch =
    "ontouchstart" in window || typeof TouchEvent !== "undefined";
  if (nativeTouch) {
    const sample = (t: Touch, event: TouchEvent): SwipePoint => ({
      pointerType: "touch",
      pointerId: t.identifier,
      clientX: t.clientX,
      clientY: t.clientY,
      timeStamp: event.timeStamp,
    });
    chamber.addEventListener(
      "touchstart",
      (event) => {
        if (event.touches.length === 1) start(sample(event.touches[0], event));
        else release(true);
      },
      { passive: true },
    );
    chamber.addEventListener(
      "touchmove",
      (event) => {
        if (!drag?.touch) return;
        if (event.touches.length !== 1) return release(true);
        move(sample(event.touches[0], event));
        if (drag.axis === "horizontal" && event.cancelable)
          event.preventDefault();
      },
      { passive: false },
    );
    chamber.addEventListener(
      "touchend",
      (event) => {
        if (!drag?.touch) return;
        const finger = Array.from(event.changedTouches).find(
          (t) => t.identifier === drag?.id,
        );
        if (!finger) return;
        move(sample(finger, event));
        release();
      },
      { passive: true },
    );
    chamber.addEventListener("touchcancel", () => release(true), {
      passive: true,
    });
  }
  chamber.onpointerdown = (event) => {
    if (nativeTouch && event.pointerType === "touch") return;
    if (!event.isPrimary || event.button !== 0) return;
    start(event);
    chamber.setPointerCapture(event.pointerId);
  };
  chamber.onpointermove = (event) => {
    if (!nativeTouch || event.pointerType !== "touch") move(event);
  };
  chamber.onpointerup =
    chamber.onpointercancel =
    chamber.onlostpointercapture =
      (event) => {
        if (nativeTouch && event.pointerType === "touch") return;
        if (drag?.id !== event.pointerId) return;
        if (event.type === "pointerup") move(event);
        release(event.type !== "pointerup");
      };
  chamber.onclick = (event) => {
    if (event.detail && suppressClick) return;
    if (event.detail) {
      const hit = bores.findIndex((bore) => {
        const r = bore.querySelector(".portrait")!.getBoundingClientRect();
        return (
          Math.hypot(
            event.clientX - r.x - r.width / 2,
            event.clientY - r.y - r.height / 2,
          ) <
          r.width / 2
        );
      });
      if (hit >= 0 && hit !== current) return choose(hit);
    }
    rotate(1);
  };
  rotate(0);
  return (active: boolean, motionPaused: boolean, covered: boolean) => {
    controls.hidden = !active;
    visible = active && !covered;
    if (paused !== motionPaused) optedIn = false;
    paused = motionPaused;
    if (!visible || paused) {
      if (drag) return release(true);
      if (coast) return rotate(0);
    }
    schedule();
  };
}
