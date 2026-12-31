import { bindTour } from "./tour";
import { bindServices } from "./services";
const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const all = (s: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(s));
const openDialog = (id: string) => {
  document.querySelector<HTMLDialogElement>("dialog[open]")?.close();
  const dialog = document.getElementById(id);
  if (dialog instanceof HTMLDialogElement) dialog.showModal();
};
for (const el of all("[data-open]"))
  el.onclick = (e) => {
    e.preventDefault();
    openDialog(el.dataset.open!);
  };
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.onclick = (e) => {
    const target = e.target as HTMLElement;
    if (
      target.closest("[data-close], a") ||
      (target === dialog && target.id === "lightbox")
    )
      dialog.close();
  };
  dialog.addEventListener("click", (e) => {
    const r = dialog.getBoundingClientRect();
    if (
      e.target === dialog &&
      (e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom)
    )
      dialog.close();
  });
}
if ($("#lightbox")) {
  const grid=$(".photos .grid"), box=$<HTMLDialogElement>("#lightbox"), img=$<HTMLImageElement>("#lightbox img");
  const show=(link:HTMLAnchorElement)=>{
    img.src=link.href;
    img.alt=link.querySelector("img")!.alt;
  };
  grid.addEventListener("click",e=>{
    const link=(e.target as Element).closest<HTMLAnchorElement>("[data-photo]");
    if(!link)return;
    e.preventDefault();show(link);openDialog("lightbox");
  });
  const move=(step:number)=>{
    const items=Array.from(grid.querySelectorAll<HTMLAnchorElement>("[data-photo]"));
    const i=items.findIndex(a=>a.href===img.src);
    if(i<0)return box.close();
    show(items[(i+step+items.length)%items.length]);
  };
  new MutationObserver(()=>{if(box.open)move(0)}).observe(grid,{childList:true});
  $("[data-prev]").onclick=()=>move(-1);
  $("[data-next]").onclick=()=>move(1);
  box.onkeydown=e=>{
    if(e.key==="ArrowLeft")move(-1);
    if(e.key==="ArrowRight")move(1);
  };
}
if ($("#story")) story();

function story() {
  const html = document.documentElement,
    scenes = all(".scene"),
    sections = all("section"),
    copies = all(".copy"),
    jumps = all(".rail a");
  const syncTour = bindTour();
  const next = $<HTMLAnchorElement>("footer .down");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)"),
    narrow = matchMedia("(max-aspect-ratio:4/5)");

  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  let paused = reduced.matches,
    current = -1,
    progress = 0;

  const service = $("#services");
  const territory = $("#territories");
  const shade = $(".shade");
  const syncServices = bindServices(service, $(".dial"), $("footer .controls"));
  function updateDial() {
    const covered = !!document.querySelector("dialog[open]") || document.hidden;
    html.classList.toggle("covered", covered);
    syncTour(current === 0 && !covered, paused);
    syncServices(sections[current] === service, paused, covered);
  }
  for (const dialog of document.querySelectorAll("dialog"))
    new MutationObserver(updateDial).observe(dialog, {
      attributes: true,
      attributeFilter: ["open"],
    });
  const last = sections.length - 1;
  function seek(i: number, write = true) {
    const id = sections[i].id;
    if (write) history.pushState(null, "", "#" + id);
    scrollTo({
      top: sections[i].offsetTop,
      behavior: paused ? "instant" : "smooth",
    });
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>(
    'a[href*="#"]',
  )) {
    const index = sections.findIndex((s) => s.id === a.hash.slice(1));
    if (index >= 0 && !a.dataset.open && a !== next)
      a.onclick = (e) => {
        if (e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        a.closest("dialog")?.close();
        seek(index);
      };
  }
  next.onclick = (e) => {
    e.preventDefault();
    seek((current + 1) % sections.length);
  };
  function paint() {
    const small = narrow.matches;
    // Portrait chapters are 100svh. Only the final one can have less scroll
    // travel when the browser hides its controls.
    const range = Math.max(1, html.scrollHeight - innerHeight);
    const tail = chapterHeight * (last - 1);
    progress = !small
      ? clamp(scrollY / range) * last
      : scrollY < tail
        ? Math.max(0, scrollY / chapterHeight)
        : last - 1 + clamp((scrollY - tail) / Math.max(1, range - tail));
    const i = Math.round(progress),
      beat = Math.floor(progress),
      t = progress - beat;
    // Linger on the words. Move quickly through the midpoint without taking over native scrolling.
    const p = paused ? i : beat + 0.32 * t + 0.68 * smooth((t - 0.14) / 0.72);
    if (i !== current) {
      current = i;
      updateDial();
      jumps.forEach((jump, n) => {
        if (n === i) jump.setAttribute("aria-current", "step");
        else jump.removeAttribute("aria-current");
      });
      sections.forEach((s, n) => {
        s.inert = n !== i;
        scenes[n].classList.toggle("in-view", n === i);
        s.classList.toggle("current", n === i);
      });
      $("#title").textContent = jumps[i].ariaLabel;
      $(".chapter bdi").textContent = "0" + (i + 1);
      next.href = "#" + sections[(i + 1) % sections.length].id;
      next.setAttribute(
        "aria-label",
        jumps[(i + 1) % sections.length].ariaLabel!,
      );
      next.querySelector("svg")!.style.rotate = i === last ? "180deg" : "0deg";
      next.querySelector("span")!.textContent =
        html.dir === "rtl"
          ? i === last
            ? "البداية"
            : "مرّر لتكمل"
          : i === last
            ? "Back to top"
            : "Scroll to explore";
      const lang = $<HTMLAnchorElement>(".switch");
      lang.hash = sections[i].id;
    }
    $(".ruler i").style.width = ((p + 1) * 100) / sections.length + "%";
    // The map and final print already carry their own vignette.
    shade.style.opacity = String(1 - smooth((p - 3.1) / 0.4));
    const handoff = small && !paused && progress <= 1;
    html.classList.toggle("arrival-scroll", handoff);
    for (let n = 0; n <= last; n++) {
      const dist = p - n,
        q = Math.abs(dist);
      const copy = copies[n],
        scene = scenes[n];
      if (handoff && n < 2) {
        const y = n === 0 ? -18 * progress : 12 * (1 - progress);
        const alpha =
          n === 0
            ? 1 - smooth((progress - 0.18) / 0.5)
            : smooth((progress - 0.28) / 0.48);
        scene.style.visibility = alpha > 0 ? "visible" : "hidden";
        scene.style.opacity = String(alpha);
        scene.style.transform = `translate3d(0,${y}svh,0)`;
        copy.style.opacity = String(
          n === 0
            ? 1 - smooth((progress - 0.08) / 0.36)
            : smooth((progress - 0.43) / 0.32),
        );
        if (n === 0) copy.style.translate = `0 ${y}svh`;
        else copy.style.transform = scene.style.transform;
        continue;
      }
      if (n === 0) copy.style.translate = "";
      const f = smooth((q - 0.07) / 0.72);
      // The later scene paints on top. Keep the earlier one opaque until
      // covered, so reversing the scroll follows exactly the same dissolve.
      const alpha = 1 - smooth(dist > 0 ? (q - 0.8) / 0.1 : (q - 0.2) / 0.6);
      scene.style.visibility = alpha > 0 ? "visible" : "hidden";
      scene.style.opacity = String(alpha);
      copy.style.opacity = String(1 - smooth((q - 0.35) / 0.22));
      if (!alpha) {
        scene.style.transform = "none";
        copy.style.scale = "none";
        continue;
      }
      const scale = 1 + f * (sections[n].id === "code" ? 0.11 : 0.065);
      scene.style.transform = paused || !f ? "none" : "scale(" + scale + ")";
      // Keep the doors, room and interactive map pin registered to the scene.
      if (sections[n] === territory || sections[n].id === "origin")
        copy.style.scale = paused || !f ? "none" : String(scale);
      if (n !== 0)
        copy.style.transform =
          sections[n] === territory
            ? "none"
            : "translate3d(0,calc(" +
              (small ? "0%" : "-50%") +
              " + " +
              -dist * 3 +
              "vh),0)";
    }
  }
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      paint();
    });
  }
  function sync() {
    html.classList.toggle("paused", paused);

    updateDial();
    paint();
  }
  window.addEventListener("scroll", schedule, { passive: true });
  // Keep the camera in the same chapter on rotation. Ignore mobile browser
  // chrome resizing the visual viewport without changing section heights.
  let chapterHeight = sections[0].offsetHeight;
  window.addEventListener("resize", () => {
    const height = sections[0].offsetHeight;
    if (height !== chapterHeight) {
      chapterHeight = height;
      const range = document.documentElement.scrollHeight - innerHeight;
      const top = narrow.matches
        ? progress * height
        : (progress / last) * range;
      scrollTo({ top, behavior: "instant" });
    }
    schedule();
  });
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", () => {
    paused = reduced.matches;
    sync();
  });
  html.classList.add("ready");
  window.addEventListener("hashchange", () => {
    if (["#arsenal", "#ritual", "#rituals"].includes(location.hash)) {
      history.replaceState(null, "", "#services");
      seek(sections.indexOf(service), false);
    }
  });
  const target = sections.findIndex((s) => s.id === location.hash.slice(1));
  if (target >= 0)
    scrollTo({ top: sections[target].offsetTop, behavior: "instant" });
  sync();
  if (html.classList.contains("intro")) {
    const logo = $("#arrival .copy");
    const end = () => html.classList.remove("intro");
    logo.addEventListener("animationend", end, { once: true });
    for (const event of ["pointerdown", "keydown", "wheel", "touchstart"])
      window.addEventListener(event, end, { once: true, passive: true });
  }
  if (
    ["mirror", "counter"].includes(
      new URLSearchParams(location.search).get("src") || "",
    )
  )
    openDialog("install");
}
