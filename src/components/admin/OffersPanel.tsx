import { useEffect, useRef, useState } from "react";
import { OfferArt } from "../OfferArt";
import type { Offer } from "../../lib/types";
import { number } from "../../lib/i18n";
import { useAdmin, useData, useUnsavedChanges, Wait } from "./shared";
export function OffersPanel() {
  const { api, run, busy, report } = useAdmin(),
    offers = useData((a) => a.offers());
  const [draft, setDraft] = useState<Offer>();
  const original = useRef<Offer | undefined>(undefined);
  const [photo, setPhoto] = useState<File | null>();
  const [preview, setPreview] = useState<string>();
  const [photoError, setPhotoError] = useState("");
  const checking = !!photo && !preview;
  const artwork = photo ? preview : photo === null ? null : draft?.photo_url;
  useUnsavedChanges(
    !!draft && (photo !== undefined || draft !== original.current),
  );
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    const image = new Image();
    image.src = url;
    let live = true;
    image
      .decode()
      .then(() => {
        if (live) setPreview(url);
      })
      .catch(() => {
        if (live) {
          setPhoto(undefined);
          setPhotoError("Cannot read this photo. Choose another image.");
        }
      });
    return () => {
      live = false;
      URL.revokeObjectURL(url);
    };
  }, [photo]);
  function choosePhoto(file?: File | null) {
    if (
      file &&
      (file.size > 5242880 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type))
    ) {
      setPhotoError("Choose a JPEG, PNG or WebP photo up to 5 MB.");
      return;
    }
    setPhotoError("");
    setPreview(undefined);
    setPhoto(file);
  }
  function closeEditor() {
    choosePhoto();
    setDraft(undefined);
  }
  async function update(action: () => Promise<void | string>, success: string) {
    return run(async () => {
      const warning = await action();
      if (warning) report(warning);
    }, success);
  }
  if (!offers) return <Wait />;
  function edit(o: Offer) {
    original.current = o;
    setDraft(o);
    window.scrollTo(0, 0);
  }
  return (
    <>
      {draft ? (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !checking &&
              (await update(() => api.saveOffer(draft, photo), "Offer saved"))
            )
              closeEditor();
          }}
        >
          <h2>Offer details</h2>
          <div className="offer-photo">
            <OfferArt id={draft.id} photo={artwork} />
            <div>
              <label htmlFor="offer-file">Offer photo · optional</label>
              <label className="offer-picker">
                {artwork ? "Replace photo" : "Choose photo"}
                <input
                  id="offer-file"
                  type="file"
                  disabled={busy || checking}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) choosePhoto(file);
                  }}
                />
              </label>
              <small role="status">
                {checking
                  ? "Checking photo…"
                  : (photo?.name ??
                    (artwork ? "Custom photo" : "Default artwork"))}{" "}
                · JPEG, PNG or WebP up to 5 MB
              </small>
              {photoError && <p role="alert">{photoError}</p>}
              {artwork && (
                <button
                  type="button"
                  disabled={busy}
                  className="bare"
                  onClick={() => choosePhoto(null)}
                >
                  Remove photo
                </button>
              )}
              {photo !== undefined && draft.photo_url && (
                <button
                  type="button"
                  disabled={busy}
                  className="bare"
                  onClick={() => choosePhoto()}
                >
                  Restore saved photo
                </button>
              )}
            </div>
          </div>
          <div className="pair">
            {(
              [
                "title_en",
                "title_ar",
                "description_en",
                "description_ar",
              ] as const
            ).map((field, i) => (
              <label key={field}>
                {field.replace("_", " · ")}
                <textarea
                  dir={i % 2 ? "rtl" : "ltr"}
                  lang={i % 2 ? "ar" : "en"}
                  required={i < 2}
                  maxLength={i < 2 ? 80 : 240}
                  value={draft[field]}
                  onChange={(e) =>
                    setDraft({ ...draft, [field]: e.target.value })
                  }
                />
              </label>
            ))}
            <label>
              Gold cost
              <input
                type="number"
                required
                min={1}
                value={draft.gold_cost || ""}
                onChange={(e) =>
                  setDraft({ ...draft, gold_cost: +e.target.value })
                }
              />
            </label>
            <label>
              Sort order
              <input
                type="number"
                required
                min={0}
                value={draft.sort_order}
                onChange={(e) =>
                  setDraft({ ...draft, sort_order: +e.target.value })
                }
              />
            </label>
          </div>
          <div className="row">
            <label className="row">
              <input
                type="checkbox"
                checked={draft.is_active}
                onChange={(e) =>
                  setDraft({ ...draft, is_active: e.target.checked })
                }
              />
              Active
            </label>
            <button className="primary" disabled={busy || checking}>
              Save offer
            </button>
            <button type="button" disabled={busy} onClick={closeEditor}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          className="primary"
          onClick={() =>
            edit({
              id: crypto.randomUUID(),
              title_en: "",
              title_ar: "",
              description_en: "",
              description_ar: "",
              gold_cost: 0,
              sort_order: (offers.at(-1)?.sort_order ?? -1) + 1,
              is_active: true,
            })
          }
        >
          + New offer
        </button>
      )}
      <div className="panel offer-list">
        {offers.map((o) => (
          <div className="reward-line split" key={o.id}>
            <OfferArt id={o.id} photo={o.photo_url} />
            <div className="offer-name">
              <small>
                {o.sort_order} · {o.is_active ? "Active" : "Paused"} ·{" "}
                {number(o.gold_cost)} Gold
              </small>
              <h3>{o.title_en}</h3>
              <bdi lang="ar">{o.title_ar}</bdi>
            </div>
            <div className="row">
              <button disabled={busy || !!draft} onClick={() => edit(o)}>
                Edit
              </button>
              <button
                disabled={busy || !!draft}
                onClick={() =>
                  update(
                    () => api.saveOffer({ ...o, is_active: !o.is_active }),
                    "Offer updated",
                  )
                }
              >
                {o.is_active ? "Pause" : "Activate"}
              </button>
              <button
                disabled={busy || !!draft}
                onClick={() => {
                  if (
                    confirm(
                      "Delete " +
                        o.title_en +
                        "? Past redemptions stay on the ledger.",
                    )
                  )
                    void update(() => api.removeOffer(o.id), "Offer deleted");
                }}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
