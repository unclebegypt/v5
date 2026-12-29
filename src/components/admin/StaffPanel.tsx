import { useState } from "react";
import { History, useData, useAdmin, Wait } from "./shared";
import { demo } from "../../lib/supabase";
import type { Role } from "../../lib/types";
export function LogPanel({ full = false }: { full?: boolean }) {
  const rows = useData((api) => api.log(full), String(full));
  const [id, setId] = useState(""),
    [type, setType] = useState(""),
    [staff, setStaff] = useState("");
  if (!rows) return <Wait />;
  return (
    <>
      {full ? (
        <div className="filters panel">
          <label>
            Client ID
            <input
              placeholder="5-digit ID"
              value={id}
              maxLength={5}
              inputMode="numeric"
              onChange={(e) => setId(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          <label>
            Type
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All activity</option>
              {["earn", "redeem", "adjustment"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Performed by
            <select value={staff} onChange={(e) => setStaff(e.target.value)}>
              <option value="">All team members</option>
              {[
                ...new Map(
                  rows.map((r) => [
                    r.performed_by_id ?? r.performed_by_name,
                    r.performed_by_name,
                  ]),
                ),
              ].map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <p>Last 50 counter transactions · Cairo time</p>
      )}
      <History
        rows={rows.filter(
          (t) =>
            (!id || t.client_id?.includes(id)) &&
            (!type || type === t.type) &&
            (!staff || staff === (t.performed_by_id ?? t.performed_by_name)),
        )}
      />
    </>
  );
}
export function StaffPanel() {
  const { api, user, run, busy } = useAdmin(),
    team = useData((a) => a.team());
  if (!team) return <Wait />;
  return (
    <>
      <div className="panel">
        <h2>Team members</h2>
        {team.map((u) => (
          <div key={u.id} className="split reward-line">
            <div>
              <b>{u.display_name}</b> · {u.email}
              <small>
                {u.role} · {u.is_active ? "Active" : "Disabled"}
              </small>
            </div>
            {user.id === u.id ? (
              <small>Your account</small>
            ) : (
              <div className="row">
                <button
                  disabled={busy}
                  onClick={() =>
                    run(
                      () =>
                        api.changeStaff(
                          { ...u, is_active: !u.is_active },
                          false,
                        ),
                      "Access updated",
                    )
                  }
                >
                  {u.is_active ? "Disable" : "Enable"}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Remove dashboard access for " +
                          u.display_name +
                          "? Their audit records will stay.",
                      )
                    )
                      void run(
                        () => api.changeStaff(u, true),
                        "Access removed",
                      );
                  }}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget,
            d = new FormData(f);
          if (
            await run(
              () =>
                api.addStaff(
                  {
                    id: crypto.randomUUID(),
                    display_name: String(d.get("name")).trim(),
                    email: String(d.get("email")).trim().toLowerCase(),
                    role: d.get("role") as Role,
                    is_active: true,
                  },
                  String(d.get("password") ?? ""),
                ),
              "Team member added",
            )
          )
            f.reset();
        }}
      >
        <h2>Add staff member</h2>
        <p>
          {demo
            ? "Use sample accounts only. Demo accounts use demo-only for sign-in."
            : "Requires the manage-staff Edge Function. For existing Auth users, link their account in Supabase."}
        </p>
        <div className="pair">
          <label>
            Display name
            <input name="name" required maxLength={48} pattern=".*\S.*" />
          </label>
          <label>
            Staff email
            <input type="email" name="email" required />
          </label>
          <label>
            Role
            <select name="role">
              <option value="staff">Staff</option>
              <option value="owner">Owner</option>
            </select>
          </label>
          {!demo && (
            <label>
              Initial password
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                name="password"
              />
            </label>
          )}
        </div>
        <button className="primary" disabled={busy}>
          Add staff member
        </button>
      </form>
    </>
  );
}
