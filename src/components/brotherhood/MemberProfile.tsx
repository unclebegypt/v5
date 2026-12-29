import { useState } from "react";
import type {
  Backend,
  MemberProfile as Profile,
  Offer,
  GoldTransaction,
} from "../../lib/types";
import { getOutlawRank } from "../../lib/ranks";
import {
  language,
  localizeNote,
  number,
  date,
  validAlias,
} from "../../lib/i18n";
import { Card } from "./Card";
import { OfferArt } from "../OfferArt";
export default function MemberProfile({
  profile: m,
  offers,
  history,
  api,
  ar,
  refresh,
}: {
  profile: Profile;
  offers: Offer[];
  history: GoldTransaction[];
  api: Backend;
  ar: boolean;
  refresh: () => void;
}) {
  const l = language(ar),
    rank = getOutlawRank(m.lifetime_spent_egp),
    gold = l("Gold", "ذهب"),
    egp = l("EGP", "ج.م");
  const [name, setName] = useState<string | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function perform(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      setName(null);
      refresh();
    } catch {
      setError(l("Could not save. Try again.", "تعذر الحفظ. حاول تاني."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="member-shell">
      <section className="wallet">
        <div className="eyebrow">{l("Your membership", "عضويتك")}</div>
        <Card
          name={m.code_name}
          ar={ar}
          id={m.client_id}
          spent={m.lifetime_spent_egp}
          edit={() => setName(m.code_name)}
        />
        {name !== null && (
          <form
            className="rename"
            onSubmit={(e) => {
              e.preventDefault();
              if (validAlias(name)) void perform(() => api.rename(name));
            }}
          >
            <label>
              {l("Outlaw code name", "الاسم المستعار")}
              <input
                autoFocus
                value={name}
                minLength={2}
                maxLength={28}
                required
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="row">
              <button disabled={busy || !validAlias(name)}>
                {l("Save", "حفظ")}
              </button>
              <button type="button" onClick={() => setName(null)}>
                {l("Cancel", "إلغاء")}
              </button>
            </div>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="rank-progress">
          <div className="split">
            <span>{l(rank.en, rank.ar)}</span>
            <span>
              {rank.next ? (
                <>
                  <bdi>
                    {number(m.lifetime_spent_egp)} / {number(rank.next.min)}
                  </bdi>{" "}
                  {egp} {l("to", "لرتبة")} {l(rank.next.en, rank.next.ar)}
                </>
              ) : (
                l("Highest rank", "أعلى رتبة")
              )}
            </span>
          </div>
          <progress
            max="100"
            value={rank.progress}
            aria-label={l("Rank progress", "تقدّم الرتبة")}
          />
        </div>
        <div className="balances">
          <div>
            {l("Available Gold", "الذهب المتاح")}
            <strong data-gold>
              {number(m.gold_balance)} {gold}
            </strong>
          </div>
          <div>
            {l("Lifetime spent", "إجمالي المدفوع")}
            <strong data-spent>
              {number(m.lifetime_spent_egp)} {egp}
            </strong>
          </div>
        </div>
      </section>
      <div className="member-details">
        <section>
          <h1>{l("Brotherhood offers", "عروض الأخوّة")}</h1>
          <p>
            {l(
              "Tell the front desk which offer you want to redeem.",
              "قول للكاشير عايز تستبدل الذهب بأي عرض.",
            )}
          </p>
          <div className="rewards">
            {offers
              .filter((o) => o.is_active)
              .map((o) => {
                const need = o.gold_cost - m.gold_balance;
                return (
                  <article
                    key={o.id}
                    className={need > 0 ? "locked" : "unlocked"}
                  >
                    <div className="reward-photo">
                      <OfferArt id={o.id} photo={o.photo_url} />
                      <div className="eyebrow">
                        {number(o.gold_cost)} {gold}
                      </div>
                    </div>
                    <h2>{l(o.title_en, o.title_ar)}</h2>
                    <p>{l(o.description_en, o.description_ar)}</p>
                    {need > 0 && (
                      <progress
                        aria-label={l("Gold earned", "الذهب المكتسب")}
                        max={o.gold_cost}
                        value={m.gold_balance}
                      />
                    )}
                    <small>
                      {need > 0
                        ? l(
                            "Need " + number(need) + " more Gold",
                            "ناقصك " + number(need) + " ذهب",
                          )
                        : l(
                            "Unlocked · Redeem at counter",
                            "متاح · استبدل عند الكاشير",
                          )}
                    </small>
                  </article>
                );
              })}
          </div>
          {!offers.some((o) => o.is_active) && (
            <p>{l("More offers coming soon.", "عروض جديدة قريباً.")}</p>
          )}
        </section>
        <section className="ledger">
          <h2>{l("Ledger & history", "السجل والعمليات")}</h2>
          {!history.length && (
            <p>
              {l(
                "No visits logged yet. Give your 5-digit ID at the counter after your next cut.",
                "لسه مفيش زيارات. قول رقمك المكوّن من ٥ أرقام للكاشير بعد الحلاقة الجاية.",
              )}
            </p>
          )}
          {history.map((t) => (
            <div key={t.id} className="split ledger-row">
              <div>
                {t.type === "earn"
                  ? number(t.egp_amount) + " " + egp + l(" spent", " مدفوعة")
                  : t.type === "redeem"
                    ? l(t.offer_title_snapshot!, t.offer_title_ar!)
                    : l("Adjustment", "تعديل")}
                {t.note && (
                  <div>
                    <bdi>{localizeNote(t.note, ar)}</bdi>
                  </div>
                )}
                <small>{date(t.created_at, ar)}</small>
              </div>
              <strong
                dir="ltr"
                className={t.gold_delta < 0 ? "debit" : "credit"}
              >
                {t.gold_delta > 0 ? "+" : ""}
                {number(t.gold_delta)} {gold}
              </strong>
            </div>
          ))}
        </section>
      </div>
      <footer className="split">
        <a href={ar ? "/ar/" : "/"}>
          {l("Back to UNCLE.B", "العودة لأنكل بي")} ↗
        </a>
        <button
          className="bare"
          disabled={busy}
          onClick={() => perform(() => api.logout())}
        >
          {l("Sign out", "تسجيل الخروج")}
        </button>
      </footer>
    </div>
  );
}
