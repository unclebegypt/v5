import { useState, useEffect, useRef } from "react";
import type { GalleryDraft, GalleryItem } from "../../lib/types";
import { SaveBar, useAdmin, useData, Wait } from "./shared";

function Thumbnail({ item }: { item: GalleryDraft }) {
  const [preview, setPreview] = useState<string>();
  useEffect(() => {
    if (!item.file) return;
    const url = URL.createObjectURL(item.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [item.file]);
  return (
    <img
      loading="lazy"
      alt={item.caption_en || "New photo preview"}
      src={
        item.file
          ? preview
          : item.builtin_index
            ? item.public_url.replace("-1440", "-480")
            : item.public_url
      }
    />
  );
}

type Draft = { original: GalleryItem[]; items: GalleryDraft[] };

export function EditingGalleryPanel() {
  const { api, run, busy, report } = useAdmin();
  const live = useData((a) => a.gallery());
  const [draft, setDraft] = useState<Draft>();
  const form = useRef<HTMLFormElement>(null);
  const original = draft?.original ?? live;
  if (!original) return <Wait />;
  const items: GalleryDraft[] = draft?.items ?? original;

  function stage(next: GalleryDraft[]) {
    const unchanged =
      next.length === original!.length &&
      next.every((item, i) => {
        const saved = original![i];
        return (
          item.id === saved.id &&
          item.is_visible === saved.is_visible &&
          item.caption_en === saved.caption_en &&
          item.caption_ar === saved.caption_ar
        );
      });
    setDraft(unchanged ? undefined : { original: original!, items: next });
    report("");
  }
  function edit(index: number, changes: Partial<GalleryItem>) {
    stage(
      items.map((item, i) => (i === index ? { ...item, ...changes } : item)),
    );
  }
  function add(files: File[]) {
    if (!files.length) return;
    if (
      files.some(
        (f) =>
          f.size > 5242880 ||
          !["image/jpeg", "image/png", "image/webp"].includes(f.type),
      )
    ) {
      report("Choose JPEG, PNG or WebP photos up to 5 MB each.");
      return;
    }
    const pending = files.map((file): GalleryDraft => ({
      id: crypto.randomUUID(),
      source_type: "uploaded",
      builtin_index: null,
      storage_path: null,
      public_url: "",
      caption_en: "",
      caption_ar: "",
      sort_order: 0,
      is_visible: true,
      file,
    }));
    stage([...pending, ...items]);
  }
  async function save() {
    if (!draft || !form.current?.reportValidity()) return;
    const rows = items.map((item, sort_order) => ({
      ...item,
      sort_order,
      caption_en: item.caption_en.trim(),
      caption_ar: item.caption_ar.trim(),
    }));
    await run(async () => {
      const warning = await api.saveGallery(draft.original, rows);
      setDraft(undefined);
      if (warning) report(warning);
    }, "Gallery changes saved");
  }
  return (
    <>
      <SaveBar
        dirty={!!draft}
        save={save}
        discard={() => {
          setDraft(undefined);
          report("");
        }}
      />
      <div className="panel">
        <h2>Add photos</h2>
        <label>
          JPEG, PNG or WebP · up to 5 MB each
          <input
            type="file"
            multiple
            disabled={busy}
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              add(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </label>
        <p>
          New photos appear first. Enter both captions, then save changes to
          update the public gallery.
        </p>
      </div>
      <form
        ref={form}
        className="photo-grid"
        onSubmit={(e) => e.preventDefault()}
      >
        {items.map((item, i) => (
          <article className="panel" key={item.id}>
            <Thumbnail item={item} />
            <div className="split">
              <small>
                {i + 1} /{" "}
                {item.file
                  ? "New"
                  : item.builtin_index
                    ? "Built-in"
                    : "Uploaded"}{" "}
                · {item.is_visible ? "Visible" : "Hidden"}
              </small>
              <div className="row">
                {[-1, 1].map((step) => (
                  <button
                    type="button"
                    key={step}
                    aria-label={step < 0 ? "Move earlier" : "Move later"}
                    disabled={busy || !items[i + step]}
                    onClick={() => {
                      const next = items.slice();
                      [next[i], next[i + step]] = [next[i + step], next[i]];
                      stage(next);
                    }}
                  >
                    {step < 0 ? "←" : "→"}
                  </button>
                ))}
              </div>
            </div>
            <div className="pair">
              {(["en", "ar"] as const).map((lang) => {
                const field = lang === "en" ? "caption_en" : "caption_ar";
                return (
                  <label key={lang}>
                    Caption · {lang.toUpperCase()}
                    <input
                      name={lang}
                      lang={lang}
                      dir={lang === "ar" ? "rtl" : "ltr"}
                      required
                      pattern=".*\S.*"
                      value={item[field]}
                      maxLength={140}
                      disabled={busy}
                      onChange={(e) => edit(i, { [field]: e.target.value })}
                    />
                  </label>
                );
              })}
            </div>
            <div className="row">
              <button
                type="button"
                disabled={busy}
                onClick={() => edit(i, { is_visible: !item.is_visible })}
              >
                {item.is_visible ? "Hide" : "Show"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    item.file ||
                    confirm(
                      "Remove this photo from the draft? It will stay on the site until you save changes.",
                    )
                  )
                    stage(items.filter((g) => g.id !== item.id));
                }}
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </form>
      {!items.length && <p>No photos in the gallery.</p>}
    </>
  );
}
