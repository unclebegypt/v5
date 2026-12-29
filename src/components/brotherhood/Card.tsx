import { useState } from "react";
import { getOutlawRank } from "../../lib/ranks";
import { language } from "../../lib/i18n";
export function Card({
  name,
  id,
  spent = 0,
  ar,
  edit,
}: {
  name: string;
  id?: string;
  spent?: number;
  ar: boolean;
  edit?: () => void;
}) {
  const l = language(ar),
    rank = getOutlawRank(spent);
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(id!);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt(l("Copy ID", "انسخ الرقم"), id);
    }
  }
  return (
    <article
      className={"vip-card " + (id ? "" : "mini")}
      onPointerMove={(e) => {
        if (
          e.pointerType !== "mouse" ||
          matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty(
          "--glint",
          ((e.clientX - box.left) / box.width) * 100 + "%",
        );
      }}
      onPointerLeave={(e) => e.currentTarget.style.removeProperty("--glint")}
    >
      <img className="card-etching" src="/media/press-rider.webp" alt="" />
      <div className="card-top">
        <img src="/media/bandana-emblem.webp" alt="" />
        <div>
          <b dir="ltr">UNCLE.B</b>
          <small>{l("Brotherhood", "الأخوّة")}</small>
        </div>
        <span className="badge" data-rank={rank.key}>
          {l(rank.en, rank.ar)}
        </span>
      </div>
      <div className="code-name">
        <bdi>{name || l("Your code name", "اسمك المستعار")}</bdi>
        {edit && (
          <button className="bare" onClick={edit}>
            {l("Edit", "تعديل")} ↗
          </button>
        )}
      </div>
      <div className="serial">
        <strong dir="ltr" data-client-id>
          {id || "•••••"}
        </strong>
        {id && (
          <button className="bare" onClick={copy}>
            {copied ? l("Copied ✓", "تم النسخ ✓") : l("Copy ID", "انسخ الرقم")}
          </button>
        )}
      </div>
      {id && (
        <small>
          {l(
            "Show this ID at the counter after your cut.",
            "ورّي الرقم ده للكاشير بعد الحلاقة.",
          )}
        </small>
      )}
    </article>
  );
}
