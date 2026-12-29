import { backend } from "./backend";
import { available } from "./supabase";
import { DEFAULT_GALLERY_ITEMS, defaultText } from "./defaults";
import type { Content, GalleryItem } from "./types";
const ar = document.documentElement.dir === "rtl",
  root = ar ? "/ar/" : "/";
const grid = document.querySelector<HTMLElement>(".photos .grid");
const entries = document.querySelectorAll<HTMLAnchorElement>(
  "[data-auth-entry],[data-perks-join]",
);
const copy = Array.from(
  document.querySelectorAll<HTMLElement>("[data-cms-key]"),
).map((el) => ({
  el,
  original: el.cloneNode(true) as HTMLElement,
  key: el.dataset.cmsKey!,
}));
function applyCopy(rows: Content[]) {
  for (const { el, key, original } of copy) {
    const value = rows.find((r) => r.key === key)?.[
      ar ? "value_ar" : "value_en"
    ];
    const custom = !!value && value !== defaultText(key, ar);
    if (custom) {
      if (el.textContent !== value) el.textContent = value;
      if (key === "arrival.slogan" && ar) {
        el.lang = "ar";
        el.dir = "rtl";
      }
    } else if (el.hasAttribute("data-custom")) {
      el.replaceChildren(
        ...Array.from(original.childNodes, (n) => n.cloneNode(true)),
      );
      if (key === "arrival.slogan") {
        el.lang = "en";
        el.dir = "ltr";
      }
    }
    el.toggleAttribute("data-custom", custom);
  }
}
const signature = (rows: GalleryItem[]) =>
  JSON.stringify(rows.map((g) => [g.public_url, g.caption_en, g.caption_ar]));
let last = signature(DEFAULT_GALLERY_ITEMS);
function applyGallery(items: GalleryItem[]) {
  const visible = items.filter((g) => g.is_visible);
  const hash = signature(visible);
  if (!grid || last === hash) return;
  last = hash;
  grid.replaceChildren(
    ...visible.map((g, i) => {
      const a = document.createElement("a"),
        image = document.createElement("img");
      a.href = g.public_url;
      a.dataset.photo = "";
      image.alt = ar ? g.caption_ar : g.caption_en;
      image.width = 6336;
      image.height = 9504;
      image.loading = i < 3 ? "eager" : "lazy";
      if (g.builtin_index) {
        const base =
          "/gallery/" + String(g.builtin_index).padStart(2, "0") + "-";
        image.src = base + "480.webp";
        image.srcset = [480, 960, 1440]
          .map((w) => base + w + ".webp " + w + "w")
          .join(", ");
        image.sizes = "(max-width:760px) 44vw, 28vw";
      } else image.src = g.public_url;
      a.append(image);
      return a;
    }),
  );
}
async function init() {
  const api = await backend();
  let version = 0;
  async function refresh() {
    const tick = ++version;
    try {
      const [settings, session, rows, photos] = await Promise.all([
        api.settings(),
        api.session(),
        api.content(),
        grid ? api.gallery() : null,
      ]);
      if (tick !== version) return;
      applyCopy(rows);
      if (photos) applyGallery(photos);
      const profile = session.profile;
      for (const el of entries) {
        el.hidden = !settings.loyalty_enabled;
        el.href = root + (profile ? "profile/" : "register/");
        const label = el.querySelector<HTMLElement>("[data-auth-label]");
        if (label) {
          const name =
            profile?.code_name ?? (ar ? "انضم / دخول" : "Join / Sign In");
          label.textContent = name;
          label.dir = "auto";
          el.setAttribute("aria-label", name);
          el.toggleAttribute("data-member", !!profile);
        } else
          el.textContent =
            (profile
              ? ar
                ? "بطاقتي"
                : "My card"
              : ar
                ? "انضم للأخوّة"
                : "Join the Brotherhood") + " ↗";
      }
    } catch {
      if (tick === version) entries.forEach((a) => (a.hidden = true));
    }
  }
  api.watch(refresh);
  window.addEventListener("pageshow", () => void refresh());
  void refresh();
}
if (available)
  void init().catch(() => {
    /* Keep the static site usable offline. */
  });
