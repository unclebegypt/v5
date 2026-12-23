// Stagger each journey independently so the roads never go blank together.
export function bindGathering() {
  const plot = document.querySelector<HTMLElement>("[data-territory-map]");
  const chapter = document.getElementById("territories");
  if (!plot || !chapter) return;
  const ring = plot.querySelector<HTMLElement>(".lens")!;
  const markers = plot.querySelectorAll<SVGGElement>(".traveller");
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const routes = Array.from(
    plot.querySelectorAll<SVGGElement>(".trail"),
    (group, index) => {
      const path = group.querySelector<SVGPathElement>(".ink-road")!;
      const fuse = group.querySelector<SVGPathElement>(".fuse")!;
      const length = path.getTotalLength();
      const count = Math.ceil(length / 2);
      const points = Array.from({ length: count + 1 }, (_, i) =>
        path.getPointAtLength((i * length) / count),
      );
      const duration = length / 188 + 0.38;
      const cycle = duration + 1.38 + ((index * 7) % 11) * 0.24;
      const offset =
        [0.42, 0.13, 0.51, 0.24, 0.31, 0.67, 0.28, 0.72][index] * duration;
      return {
        path,
        fuse,
        points,
        count,
        marker: markers[index],
        offset,
        duration,
        cycle,
      };
    },
  );
  let time = 0,
    frame = 0,
    last = 0,
    held = false,
    dragOrigin = 0,
    dragTime = 0;
  function draw() {
    let pulse = 0;
    for (const {
      path,
      fuse,
      points,
      count,
      marker,
      offset,
      duration,
      cycle,
    } of routes) {
      const local = (((time + offset) % cycle) + cycle) % cycle;
      const arrival = local - duration;
      if (arrival >= 0 && arrival < 0.58)
        pulse = Math.max(pulse, Math.sin((Math.PI * arrival) / 0.58));
      const t = Math.min(1, local / duration);
      const n = t * count,
        i = Math.min(count - 1, Math.floor(n)),
        a = points[i],
        b = points[i + 1];
      const x = a.x + (b.x - a.x) * (n - i),
        y = a.y + (b.y - a.y) * (n - i);
      const tail = Math.max(0, (local - 1.34) / duration);
      const hot = Math.max(0, (local - 0.26) / duration);
      path.style.strokeDasharray = Math.max(0, t - tail) + " 2";
      path.style.strokeDashoffset = String(-tail);
      path.style.opacity = String(Math.max(0, Math.min(1, 1 - arrival / 0.96)));
      fuse.style.strokeDasharray = Math.max(0, t - hot) + " 2";
      fuse.style.strokeDashoffset = String(-hot);
      fuse.style.opacity = String(arrival > 0 ? 0 : 1);
      marker.setAttribute(
        "opacity",
        String(Math.max(0, Math.min(1, local * 6, (1 - t) * 16))),
      );
      marker.setAttribute("transform", "translate(" + x + " " + y + ")");
    }
    ring.style.setProperty("--pulse", String(pulse));
  }
  function tick(now: number) {
    if (last) time += Math.min(80, now - last) / 1000;
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    const visible =
      plot!.classList.contains("in-view") &&
      !document.hidden &&
      !document.documentElement.classList.contains("covered");

    if (visible && !held && !reduced.matches)
      frame = requestAnimationFrame(tick);
    draw();
  }
  chapter.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest("a"))
      return;
    held = true;
    dragOrigin = e.clientX;
    dragTime = time;
    chapter.setPointerCapture(e.pointerId);
    sync();
  });
  chapter.addEventListener("pointermove", (e) => {
    if (!held || !e.isPrimary) return;
    time = dragTime + ((e.clientX - dragOrigin) / innerWidth) * 6;
    draw();
  });
  chapter.addEventListener("lostpointercapture", () => {
    held = false;
    sync();
  });
  chapter.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    time = time + (e.key === "ArrowRight" ? 0.5 : -0.5);
    draw();
  });
  const observer = new MutationObserver(sync);
  observer.observe(plot, { attributeFilter: ["class"] });
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  reduced.addEventListener("change", () => {
    if (reduced.matches) time = 0;
    sync();
  });
  document.addEventListener("visibilitychange", sync);
  sync();
}
