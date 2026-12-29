import { useRef, useState } from "react";
import { History, useAdmin, useData, Wait } from "./shared";
import { demo } from "../../lib/supabase";
import { getOutlawRank } from "../../lib/ranks";
import { number, safeText } from "../../lib/i18n";
import type { CounterRequest, Offer } from "../../lib/types";
export function CounterPanel() {
  const [id, setId] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const settings = useData((api) => api.settings());
  return (
    <>
      <div className="panel search">
        <label htmlFor="lookup">5-digit Client ID</label>
        <form
          className="lookup"
          onSubmit={(e) => {
            e.preventDefault();
            field.current?.focus();
          }}
        >
          <input
            id="lookup"
            ref={field}
            autoFocus
            autoComplete="off"
            placeholder="Enter 5-digit Client ID (e.g. 48291)"
            inputMode="numeric"
            maxLength={5}
            pattern="[1-9][0-9]{4}"
            value={id}
            onChange={(e) => setId(e.target.value.replace(/\D/g, ""))}
            required
          />
          <button className="primary">Look up ↗</button>
        </form>
        {demo && (
          <div className="row">
            <small>Demo IDs</small>
            {["48291", "73104", "19562"].map((n) => (
              <button className="bare" key={n} onClick={() => setId(n)}>
                #{n}
              </button>
            ))}
          </div>
        )}
      </div>
      {settings && !settings.loyalty_enabled ? (
        <p role="alert">Loyalty is paused. Counter entries are disabled.</p>
      ) : id.length === 5 ? (
        <Terminal key={id} id={id} />
      ) : (
        <div className="counter-empty">
          <img src="/media/bandana-emblem.webp" alt="" />
          <h2>Ready for the next visit</h2>
          <p>
            Enter the number on a Brotherhood card to log a visit or redeem
            Gold.
          </p>
        </div>
      )}
    </>
  );
}
function Terminal({ id }: { id: string }) {
  const { api, run, busy, report, user } = useAdmin();
  const data = useData((api) => api.lookup(id), id),
    offers = useData((api) => api.offers());
  const [amount, setAmount] = useState(""),
    [note, setNote] = useState(""),
    [delta, setDelta] = useState(""),
    [reason, setReason] = useState(""),
    [offer, setOffer] = useState<Offer>();
  const dialog = useRef<HTMLDialogElement>(null);
  if (data === undefined || !offers) return <Wait />;
  if (!data)
    return <p role="alert">No member found for #{id}. Check their card.</p>;
  const m = data.profile;
  async function post(
    values: Omit<CounterRequest, "client_id" | "request_id">,
  ) {
    if (!safeText(values.note)) {
      report("Use a service or correction note without contact information.");
      return;
    }
    const request = { client_id: id, ...values };
    const key = "ub:pending:" + user.id + ":" + id + ":" + values.type;
    const signature = JSON.stringify(request);
    const pending = JSON.parse(sessionStorage.getItem(key) || "null");
    const request_id =
      pending?.signature === signature ? pending.id : crypto.randomUUID();
    sessionStorage.setItem(key, JSON.stringify({ signature, id: request_id }));
    const done = await run(
      async () => {
        await api.post({ ...request, request_id });
        sessionStorage.removeItem(key);
      },
      values.type === "redeem"
        ? "Offer redeemed"
        : values.type === "earn"
          ? "Visit recorded · +" + number(values.amount!) + " Gold"
          : "Balance adjusted",
    );
    if (done) {
      if (values.type === "earn") {
        setAmount("");
        setNote("");
      }
      if (values.type === "adjustment") {
        setDelta("");
        setReason("");
      }
    }
  }
  return (
    <>
      <div className="panel summary split">
        <div>
          <small>
            #{id} · {getOutlawRank(m.lifetime_spent_egp).en}
          </small>
          <h2>
            <bdi>{m.code_name}</bdi>
          </h2>
        </div>
        <div>
          <small>Available Gold</small>
          <strong data-counter-gold>{number(m.gold_balance)}</strong>
        </div>
        <div>
          <small>Lifetime EGP</small>
          <strong>{number(m.lifetime_spent_egp)}</strong>
        </div>
      </div>
      <div className="pair">
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            void post({ type: "earn", amount: Number(amount), note });
          }}
        >
          <h2>Log paid visit</h2>
          <label>
            Amount paid (EGP)
            <input
              type="number"
              inputMode="numeric"
              required
              min="1"
              max="2147483647"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <div className="row quick">
            {[200, 350, 500, 800].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setAmount(String(Number(amount) + n))}
              >
                +{n}
              </button>
            ))}
          </div>
          <p>
            Adds +{number(+amount)} Gold &amp; +{number(+amount)} EGP lifetime
            spend
          </p>
          <label>
            Service note · optional
            <input
              list="services"
              maxLength={100}
              placeholder="Fade + Beard"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <datalist id="services">
            <option>Fade + Beard</option>
            <option>Hair &amp; Styling</option>
            <option>Beard Trim</option>
          </datalist>
          <button className="wide primary" disabled={busy || !(+amount > 0)}>
            Add Gold
          </button>
        </form>
        <div className="panel">
          <h2>Redeem exclusive offer</h2>
          {offers
            .filter((o) => o.is_active)
            .map((o) => (
              <div key={o.id} className="reward-line split">
                <div>
                  {o.title_en}
                  <small>{number(o.gold_cost)} Gold</small>
                </div>
                {m.gold_balance >= o.gold_cost ? (
                  <button
                    disabled={busy}
                    onClick={() => {
                      setOffer(o);
                      dialog.current?.showModal();
                    }}
                  >
                    Redeem
                  </button>
                ) : (
                  <small>
                    Need {number(o.gold_cost - m.gold_balance)} more
                  </small>
                )}
              </div>
            ))}
          {!offers.some((o) => o.is_active) && <p>No active offers.</p>}
        </div>
      </div>
      <dialog ref={dialog} className="paper-panel">
        <h2>Confirm redemption</h2>
        <p>
          Check the member’s card. Redeem “{offer?.title_en}” for{" "}
          {offer && number(offer.gold_cost)} Gold from <bdi>{m.code_name}</bdi>{" "}
          (#{id})?
        </p>
        <div className="row">
          <button autoFocus onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={
              busy ||
              !offer ||
              !offers.some(
                (o) =>
                  o.id === offer.id &&
                  o.is_active &&
                  offer.gold_cost === o.gold_cost &&
                  m.gold_balance >= o.gold_cost,
              )
            }
            onClick={() => {
              dialog.current?.close();
              void post({ type: "redeem", offer_id: offer!.id, note: "" });
            }}
          >
            Confirm redemption
          </button>
        </div>
      </dialog>
      <details>
        <summary>Manual adjustment ±</summary>
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            void post({
              type: "adjustment",
              amount: +delta,
              note: reason.trim(),
            });
          }}
        >
          <div className="pair">
            <label>
              Gold change
              <input
                type="number"
                required
                min={-m.gold_balance}
                placeholder="-200"
                value={delta}
                onChange={(e) => setDelta(e.target.value)}
              />
            </label>
            <label>
              Reason · required
              <input
                list="reasons"
                required
                maxLength={100}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          </div>
          <datalist id="reasons">
            <option>Correction for double entry</option>
            <option>Missed visit</option>
            <option>Refund correction</option>
          </datalist>
          <button disabled={busy || !+delta || !reason.trim()}>
            Adjust Gold
          </button>
        </form>
      </details>
      <h2>Recent history</h2>
      <History rows={data.history} />
    </>
  );
}
