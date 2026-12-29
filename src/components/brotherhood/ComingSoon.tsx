import { language } from "../../lib/i18n";
export function ComingSoon({
  ar,
  registration = false,
}: {
  ar: boolean;
  registration?: boolean;
}) {
  const l = language(ar);
  return (
    <div className="paper-panel center">
      <img className="emblem" src="/media/bandana-emblem.webp" alt="" />
      <div className="eyebrow">{l("The Brotherhood", "الأخوّة")}</div>
      <h1>{l("Coming Soon", "قريباً")}</h1>
      <p>
        {registration
          ? l("Member registration is coming soon.", "التسجيل قادم قريباً.")
          : l("The Brotherhood is coming soon.", "الأخوّة قادمة قريباً.")}
      </p>
      <a className="line-link" href={ar ? "/ar/" : "/"}>
        {l("Back to UNCLE.B", "العودة لأنكل بي")} ↗
      </a>
    </div>
  );
}
