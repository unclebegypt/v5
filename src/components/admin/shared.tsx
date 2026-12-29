import { createContext, useContext, useEffect, useState } from "react";
import type { AdminUser, Backend, GoldTransaction } from "../../lib/types";
import { date, number, message } from "../../lib/i18n";
interface AdminContext {
  api: Backend;
  user: AdminUser;
  revision: number;
  busy: boolean;
  unsaved: React.RefObject<boolean>;
  run: (fn: () => Promise<void> | void, success?: string) => Promise<boolean>;
  report: (error: string) => void;
}
export const Admin = createContext<AdminContext>(null!);
export const useAdmin = () => useContext(Admin);
export function useData<T>(fetch: (api: Backend) => Promise<T>, key = "") {
  const { api, revision, report } = useAdmin();
  const [data, setData] = useState<{ key: string; value: T }>();
  useEffect(() => {
    let live = true;
    fetch(api)
      .then((value) => {
        if (live) setData({ key, value });
      })
      .catch((e) => {
        if (live) {
          setData(undefined);
          report(message(e));
        }
      });
    return () => {
      live = false;
    };
  }, [api, revision, key]);
  return data?.key === key ? data.value : undefined;
}
export function History({ rows }: { rows: GoldTransaction[] }) {
  return (
    <div className="scroll-table">
      <table>
        <thead>
          <tr>
            {[
              "Date & time",
              "Client ID",
              "Outlaw code name",
              "Type",
              "Gold Δ",
              "Offer / note",
              "Performed by",
            ].map((s) => (
              <th key={s}>{s}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id}>
              <td>{date(t.created_at)}</td>
              <td>{t.client_id ?? "—"}</td>
              <td>
                <bdi>{t.member_code_name_snapshot ?? "Closed account"}</bdi>
              </td>
              <td>
                <span className={"activity " + t.type}>{t.type}</span>
              </td>
              <td className="delta">
                {t.gold_delta > 0 ? "+" : ""}
                {number(t.gold_delta)}
              </td>
              <td>
                {[t.offer_title_snapshot, t.note].filter(Boolean).join(" · ") ||
                  "—"}
              </td>
              <td>{t.performed_by_name}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No transactions found.</p>}
    </div>
  );
}
export function Wait() {
  return <p role="status">Loading…</p>;
}

export function useUnsavedChanges(dirty: boolean) {
  const { unsaved } = useAdmin();
  useEffect(() => {
    if (!dirty) return;
    unsaved.current = true;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      unsaved.current = false;
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty, unsaved]);
}

export function SaveBar({
  dirty,
  save,
  discard,
}: {
  dirty: boolean;
  save: () => void;
  discard: () => void;
}) {
  const { busy } = useAdmin();
  useUnsavedChanges(dirty);
  return (
    <div className="save-bar row">
      <small aria-live="polite">
        {busy ? "Saving…" : dirty ? "Unsaved changes" : "No pending changes"}
      </small>
      {dirty && (
        <button
          type="button"
          className="bare"
          disabled={busy}
          onClick={discard}
        >
          Discard
        </button>
      )}
      <button
        type="button"
        className="primary"
        disabled={!dirty || busy}
        onClick={save}
      >
        Save changes
      </button>
    </div>
  );
}
