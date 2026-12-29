import { useState } from "react";
import { DEFAULT_SITE_CONTENT } from "../../lib/defaults";
import { SaveBar, useAdmin, useData, Wait } from "./shared";
import type { Content } from "../../lib/types";
const limits: Record<string, number> = {
  "arrival.slogan": 60,
  "code.title": 28,
  "code.accent": 28,
  "code.body": 200,
  "brotherhood.title": 28,
  "brotherhood.accent": 28,
};
export function EditingTextPanel() {
  const { api, run, busy, report } = useAdmin(),
    rows = useData((a) => a.content());
  const [section, setSection] = useState("arrival"),
    [drafts, setDrafts] = useState<Record<string, Content>>({});
  if (!rows) return <Wait />;
  const defaults = DEFAULT_SITE_CONTENT.filter((c) => c.section === section);
  const items = defaults.map(
    (c) => drafts[c.key] ?? rows.find((r) => r.key === c.key) ?? c,
  );
  const changes = Object.values(drafts).filter((row) => {
    const saved =
      rows.find((c) => c.key === row.key) ??
      DEFAULT_SITE_CONTENT.find((c) => c.key === row.key);
    return saved?.value_en !== row.value_en || saved?.value_ar !== row.value_ar;
  });
  async function save() {
    const incomplete = changes.find(
      (c) => !c.value_en.trim() || !c.value_ar.trim(),
    );
    if (incomplete) {
      setSection(incomplete.section);
      report(
        "Fill in both languages for " + incomplete.key + " before saving.",
      );
      return;
    }
    if (await run(() => api.saveContent(changes), "Site text saved"))
      setDrafts({});
  }
  return (
    <>
      <SaveBar
        dirty={changes.length > 0}
        save={save}
        discard={() => {
          setDrafts({});
          report("");
        }}
      />
      <div className="row tabs">
        {["arrival", "code", "services", "brotherhood"].map((s, i) => (
          <button
            key={s}
            className={section === s ? "active" : ""}
            onClick={() => setSection(s)}
          >
            {["Arrival", "The Code", "Services (6)", "The Brotherhood"][i]}
          </button>
        ))}
      </div>
      <div className="panel">
        {items.map((row) => {
          const title = row.key
            .replace(
              /^service\.(\d)\./,
              (_, n) => "Service " + (+n + 1) + " · ",
            )
            .replace(/^[a-z]+\./, "")
            .replaceAll("_", " ");
          const limit =
            limits[row.key] ?? (row.key.endsWith(".title") ? 32 : 210);
          return (
            <div key={row.key} className="pair">
              {(["value_en", "value_ar"] as const).map((field, i) => (
                <label key={field}>
                  {title} · {i ? "AR" : "EN"}
                  <textarea
                    disabled={busy}
                    data-key={row.key}
                    dir={i ? "auto" : "ltr"}
                    lang={i ? "ar" : "en"}
                    required
                    rows={limit > 80 ? 4 : 2}
                    maxLength={limit}
                    value={row[field]}
                    onChange={(e) =>
                      setDrafts({
                        ...drafts,
                        [row.key]: { ...row, [field]: e.target.value },
                      })
                    }
                  />
                </label>
              ))}
            </div>
          );
        })}
        <small>Mobile copy preview · 320 px</small>
        <div className="pair previews">
          {["en", "ar"].map((lang, i) => (
            <div key={lang} lang={lang} dir={i ? "rtl" : "ltr"}>
              {items.map((c) => (
                <p
                  key={c.key}
                  dir={i ? "auto" : "ltr"}
                  className={
                    /title|accent|slogan/.test(c.key) ? "preview-heading" : ""
                  }
                >
                  {i ? c.value_ar : c.value_en}
                </p>
              ))}
            </div>
          ))}
        </div>
        <div className="row">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Restore both languages in this draft? Click Save changes to publish.",
                )
              )
                setDrafts({
                  ...drafts,
                  ...Object.fromEntries(defaults.map((c) => [c.key, c])),
                });
            }}
          >
            Reset section to defaults
          </button>
        </div>
      </div>
    </>
  );
}
