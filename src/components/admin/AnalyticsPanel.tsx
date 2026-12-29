import { number } from "../../lib/i18n";
import { useData, Wait } from "./shared";
import { ranks } from "../../lib/ranks";
export function AnalyticsPanel() {
  const s = useData((a) => a.analytics());
  if (!s) return <Wait />;
  const days = s.daily_activity_14d,
    max = Math.max(1, ...days.map((d) => d.egp_logged));
  return (
    <>
      <div className="metrics">
        {[
          ["Members", s.total_members],
          ["Spent · EGP", s.total_egp_spent],
          ["Gold issued", s.total_gold_issued],
          ["Gold redeemed", s.total_gold_redeemed],
          ["Gold outstanding", s.total_gold_outstanding],
        ].map(([label, value], i) => (
          <div className="panel" key={label}>
            <small>{label}</small>
            <strong>{number(+value)}</strong>
            {i === 0 && <small>+{s.new_members_30d} in 30 days</small>}
            {i === 3 && <small>{s.total_redemptions} redemptions</small>}
          </div>
        ))}
      </div>
      <p>
        {s.new_members_7d} new members this week · {s.active_members_30d} active
        members in 30 days
      </p>
      <div className="panel">
        <h2>14-day activity</h2>
        <small>EGP logged · Cairo time</small>
        <div className="scroll-table">
          <svg
            className="trend"
            viewBox="0 0 840 190"
            role="img"
            aria-label="Daily EGP logged"
          >
            {days.map((d, i) => {
              const h = (d.egp_logged / max) * 125;
              return (
                <g key={d.day} transform={"translate(" + (i * 60 + 30) + " 0)"}>
                  <title>
                    {d.day} · {d.visits} visits · {d.redemptions} redemptions
                  </title>
                  <rect
                    x="-17"
                    y={150 - h}
                    width="34"
                    height={Math.max(h, 1)}
                    fill={i === 13 ? "var(--accent)" : "var(--chalk)"}
                  />
                  <text y={140 - h}>{number(d.egp_logged)}</text>
                  <text y="175">{d.day.slice(5)}</text>
                </g>
              );
            })}
          </svg>
          <table>
            <tbody>
              {(["visits", "redemptions"] as const).map((k) => (
                <tr key={k}>
                  <th>{k}</th>
                  {days.map((d) => (
                    <td key={d.day} title={d.day}>
                      {d[k]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="pair">
        <div className="panel">
          <h2>Outlaw ranks</h2>
          {ranks.map((r) => {
            const n = s.rank_distribution[r.key],
              pct = s.total_members ? (100 * n) / s.total_members : 0;
            return (
              <div key={r.key}>
                <div className="split">
                  {r.en}
                  <small>
                    {n} · {pct.toFixed(1)}%
                  </small>
                </div>
                <progress value={pct} max={100} aria-label={r.en} />
              </div>
            );
          })}
        </div>
        <div className="panel">
          <h2>Top redeemed offers</h2>
          <div className="scroll-table">
            <table>
              <thead>
                <tr>
                  <th>Offer</th>
                  <th>Cost</th>
                  <th>Uses</th>
                  <th>Gold spent</th>
                </tr>
              </thead>
              <tbody>
                {s.top_offers.map((o, i) => (
                  <tr key={i}>
                    <td>{o.title_en}</td>
                    <td>{number(o.gold_cost)}</td>
                    <td>{o.redemptions_count}</td>
                    <td>{number(o.total_gold_spent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!s.top_offers.length && <p>No offers redeemed yet.</p>}
          </div>
        </div>
      </div>
    </>
  );
}
