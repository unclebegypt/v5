// Keep native touch scrolling. Reposition each bay only when it is out of view
// so toggles, focus and effects survive a trip around the saloon.
export function bindSaloon() {
  const chapter = document.querySelector<HTMLElement>("#origin")!;
  const trigger = chapter.querySelector<HTMLButtonElement>(".doors-toggle")!;
  const pages = chapter.querySelector<HTMLElement>("#story-pages")!;
  const frame = pages.querySelector<HTMLElement>(".lookout")!;
  const room = pages.querySelector<HTMLElement>(".saloon")!;
  const steps = Array.from(
    pages.querySelectorAll<HTMLButtonElement>(".room-step"),
  );
  const props = Array.from(pages.querySelectorAll<HTMLButtonElement>(".prop"));
  const stops = Array.from(
    pages.querySelectorAll<HTMLButtonElement>(".passage button"),
  );
  // Hide a hint as its station crosses the edge of the panorama.
  const edges = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        entry.target.classList.toggle(
          "clipped",
          entry.intersectionRatio < 0.99,
        );
    },
    { root: frame, threshold: [0.99] },
  );
  room.querySelectorAll(".hint").forEach((hint) => edges.observe(hint));
  const scenes = pages.querySelectorAll("article");
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const bays = Array.from(room.querySelectorAll<HTMLElement>(".bay"));
  const wrap = (i: number) => (i + props.length) % props.length;
  let current = 0,
    lap = 0,
    half = 0,
    anim = 0;
  let positions: number[] = [],
    centres: number[] = [];
  let drag: { id: number; start: number; x: number } | undefined;
  let moved = false;
  function describe(i: number) {
    current = i;
    room.dataset.focus = String(i);
    scenes.forEach((s, n) => (s.hidden = n !== i));
    props.forEach((p, n) => {
      p.tabIndex = n === i ? 0 : -1;
      p.classList.toggle("nearest", n === i);
      if (n === i) stops[n].setAttribute("aria-current", "step");
      else stops[n].removeAttribute("aria-current");
    });
    steps.forEach((s) => {
      const next = wrap(i + Number(s.dataset.step));
      s.querySelectorAll("bdi").forEach(
        (label, n) => (label.hidden = n !== next),
      );
    });
  }
  function stop() {
    cancelAnimationFrame(anim);
    anim = 0;
  }
  function place(x: number) {
    bays.forEach((bay, i) => {
      const cycle = Math.round((x - centres[i]) / lap);
      const shift = cycle * lap + "px";
      if (bay.style.getPropertyValue("--lap-x") !== shift)
        bay.style.setProperty("--lap-x", shift);
    });
  }
  function setView(centre: number) {
    place(centre);
    frame.scrollLeft = centre - half;
  }
  function nearest(x: number, position: number) {
    return position + lap * Math.round((x - position) / lap);
  }
  function go(index: number, instant = false) {
    if (!lap) return;
    stop();
    const i = wrap(index);
    const from = frame.scrollLeft + half;
    const to = instant ? lap + positions[i] : nearest(from, positions[i]);
    const delta = to - from;
    describe(i);
    if (instant || reduced.matches || Math.abs(delta) < 1) {
      setView(lap + positions[i]);
      return;
    }
    // Ease into and out of a camera move, including the join after the steam station.
    const duration = Math.min(
      1160,
      440 + 480 * Math.sqrt(Math.abs(delta) / frame.clientWidth),
    );
    const start = performance.now();
    function pan(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      setView(from + delta * t * t * t * (10 + t * (-15 + 6 * t)));
      anim = t < 1 ? requestAnimationFrame(pan) : 0;
      if (t === 1) follow();
    }
    anim = requestAnimationFrame(pan);
  }
  function layout() {
    if (pages.hidden) return;
    half = frame.clientWidth / 2;
    lap = room.offsetWidth / 3;
    // Anchor the wrapped bays to their visible stops, including the split wall.
    centres = bays.map((bay) => {
      const items = bay.querySelectorAll<HTMLElement>(".prop");
      return bay.offsetLeft + (items[0].offsetLeft + items[items.length - 1].offsetLeft) / 2;
    });
    positions = props.map((p) => p.parentElement!.offsetLeft + p.offsetLeft);
    go(current, true);
  }
  function follow() {
    if (pages.hidden || !lap || anim) return;
    let x = frame.scrollLeft + half;
    // Leave a full lap of scroll space in each direction, without moving
    // the currently visible artwork relative to the viewer or the pointer.
    const shift = x < lap * 0.78 ? lap : x > lap * 2.22 ? -lap : 0;
    if (shift) {
      x += shift;
      if (drag) drag.x += shift;
      setView(x);
    } else place(x);
    const distance = (i: number) => Math.abs(x - nearest(x, positions[i]));
    const index = positions.reduce(
      (best, _, i) => (distance(i) < distance(best) ? i : best),
      0,
    );
    if (index !== current) describe(index);
  }
  frame.addEventListener("scroll", follow, { passive: true });
  frame.addEventListener("wheel", stop, { passive: true });
  const resize = new ResizeObserver(layout);
  resize.observe(room);
  resize.observe(frame);
  const vapours = new Map<HTMLCanvasElement, number>();
  function stopMist(canvas: HTMLCanvasElement) {
    cancelAnimationFrame(vapours.get(canvas) ?? 0);
    vapours.delete(canvas);
    canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
  }
  function toggle() {
    stop();
    const open = !chapter.classList.contains("entered");
    chapter.classList.remove("leaving");
    pages.hidden = false;
    pages.inert = !open;
    trigger.ariaExpanded = String(open);
    trigger.textContent = (
      open ? trigger.dataset.closeLabel : trigger.dataset.openLabel
    )!;
    chapter.classList.toggle("entered", open);
    chapter
      .querySelector(".threshold")!
      .setAttribute("aria-hidden", String(open));
    if (!open) {
      const hide = () => {
        if (!chapter.classList.contains("leaving")) return;
        pages.hidden = true;
        chapter.classList.remove("leaving");
      };
      if (reduced.matches) {
        hide();
        return;
      }
      // Keep the actual room on screen while the camera pulls back.
      chapter.classList.add("leaving");
      const exit = pages
        .getAnimations()
        .find(
          (a) => a instanceof CSSAnimation && a.animationName === "exit-shop",
        );
      if (exit) exit.finished.then(hide, hide);
      else hide();
      return;
    }
    props.forEach((p, n) => {
      p.classList.remove("marked");
      if (p.hasAttribute("aria-pressed")) p.ariaPressed = "false";
      stops[n].classList.remove("visited");
    });
    for (const canvas of vapours.keys()) stopMist(canvas);
    current = 0;
    layout();
  }
  trigger.onclick = toggle;
  steps.forEach(
    (s) => (s.onclick = () => go(current + Number(s.dataset.step))),
  );
  stops.forEach((s, i) => (s.onclick = () => go(i)));
  props.forEach((p, i) => {
    p.onclick = (e) => {
      if (moved && e.detail) return;
      go(i);
      stops[i].classList.add("visited");
      if (p.hasAttribute("aria-pressed")) {
        p.ariaPressed = String(p.classList.toggle("marked"));
        return;
      }
      p.classList.add("marked");
      for (const animation of p.getAnimations({ subtree: true })) {
        if (
          animation instanceof CSSAnimation &&
          animation.animationName !== "sign"
        )
          animation.currentTime = 0;
      }
      const canvas = p.querySelector("canvas");
      if (canvas) {
        stopMist(canvas);
        const steam = p.classList.contains("steam");
        if (!reduced.matches) {
          const start = performance.now() + (steam ? 0 : 540);
          function draw(now: number) {
            if (
              now - start > 2450 ||
              !chapter.classList.contains("current") ||
              reduced.matches
            ) {
              stopMist(canvas!);
              return;
            }
            if (now >= start) mist(canvas!, now - start, steam);
            vapours.set(canvas!, requestAnimationFrame(draw));
          }
          vapours.set(canvas, requestAnimationFrame(draw));
        }
      }
    };
  });
  frame.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    moved = false;
    stop();
    if (e.pointerType !== "touch")
      drag = { id: e.pointerId, start: e.clientX, x: frame.scrollLeft };
  };
  frame.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.start;
    if (!moved && Math.abs(dx) < 5) return;
    if (!moved) {
      frame.setPointerCapture(e.pointerId);
      frame.classList.add("panning");
    }
    moved = true;
    frame.scrollLeft = drag.x - dx;
  };
  function release(e: PointerEvent) {
    if (drag?.id === e.pointerId) {
      drag = undefined;
      frame.classList.remove("panning");
    }
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  frame.addEventListener("lostpointercapture", release);
  chapter.onkeydown = (e) => {
    if (pages.hidden || pages.inert) return;
    if (e.key === "Escape") {
      toggle();
      trigger.focus({ preventScroll: true });
      return;
    }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      go(current + (e.key === "ArrowRight" ? 1 : -1));
      props[current].focus({ preventScroll: true });
    }
  };
}

// A short jet expands from the nozzle, then rises as it loses momentum.
// The cup uses the same vapour drawing with much less pressure.
function mist(canvas: HTMLCanvasElement, ms: number, steam: boolean) {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 360, 320);
  const origin = steam ? [93, 59] : [180, 310];
  for (let j = 0; j < 56; j++) {
    const t = (ms - j * 21) / 1280;
    if (t < 0 || t >= 1) continue;
    const x =
      origin[0] +
      (steam ? 174 * (1 - Math.exp(-3.7 * t)) : 0) +
      t * (34 * Math.sin(t * 10 + j * 0.19) + 37 * Math.cos(j * 0.78));
    const y =
      origin[1] +
      (steam ? 440 * t - 416 * t * t : -265 * t) +
      Math.sin(j * 0.54) * t * 61;
    const r = steam ? 8 + 92 * t : 7 + 42 * t;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "#f6f6f6");
    gradient.addColorStop(1, "#e8e8e800");
    ctx.fillStyle = gradient;
    ctx.globalAlpha = (steam ? 0.19 : 0.23) * (1 - t) ** 1.5;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
