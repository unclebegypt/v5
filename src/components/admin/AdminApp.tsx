import { useEffect, useState, useRef } from "react";
import { backend } from "../../lib/backend";
import type { AdminSession, Backend } from "../../lib/types";
import { isAdminBypassEnabled } from "../../lib/supabase";
import { message } from "../../lib/i18n";
import { Admin } from "./shared";
import { DeskIcon, deskArt } from "./DeskIcon";
import { AdminLogin } from "./AdminLogin";
import { CounterPanel } from "./CounterPanel";
import { EditingTextPanel } from "./EditingTextPanel";
import { EditingGalleryPanel } from "./EditingGalleryPanel";
import { OffersPanel } from "./OffersPanel";
import { AnalyticsPanel } from "./AnalyticsPanel";
import { StaffPanel, LogPanel } from "./StaffPanel";
import { SystemControlsPanel } from "./SystemControlsPanel";

const groups = [
  ["Counter", "Client Counter", "Counter Log"],
  ["Editing", "Site Text", "Gallery Photos"],
  ["Offers", "Manage Offers"],
  ["Analytics", "Brotherhood Overview"],
  ["Staff controls", "Team & Access", "Audit History"],
  ["System", "System Controls"],
];
const panels: Record<string, React.ReactNode> = {
  "Client Counter": <CounterPanel />,
  "Counter Log": <LogPanel />,
  "Site Text": <EditingTextPanel />,
  "Gallery Photos": <EditingGalleryPanel />,
  "Manage Offers": <OffersPanel />,
  "Brotherhood Overview": <AnalyticsPanel />,
  "Team & Access": <StaffPanel />,
  "Audit History": <LogPanel full />,
  "System Controls": <SystemControlsPanel />,
};
export default function AdminApp() {
  const [api, setApi] = useState<Backend>(),
    [user, setUser] = useState<AdminSession>(),
    [panel, setPanel] = useState("Client Counter"),
    [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0),
    [busy, setBusy] = useState(false),
    [error, report] = useState(""),
    [status, setStatus] = useState("");
  const locked = useRef(false);
  const unsaved = useRef(false);
  const canLeave = () =>
    !unsaved.current ||
    (!locked.current &&
      confirm("Discard unsaved changes and leave the editor?"));
  const bypass = isAdminBypassEnabled();
  useEffect(() => {
    backend()
      .then(setApi)
      .catch((e) => report(message(e)));
  }, []);
  useEffect(() => {
    if (!api) return;
    let sequence = 0;
    async function refresh() {
      const n = ++sequence;
      try {
        const current = await api!.admin();
        if (n !== sequence) return;
        setUser(current);
        setRevision((i) => i + 1);
      } catch (e) {
        if (n === sequence) {
          setUser(null);
          report(message(e));
        }
      }
    }
    const stop = api.watch(refresh);
    void refresh();
    return () => {
      sequence++;
      stop();
    };
  }, [api]);
  useEffect(() => {
    if (status) {
      const t = setTimeout(() => setStatus(""), 3400);
      return () => clearTimeout(t);
    }
  }, [status]);
  async function run(fn: () => Promise<void> | void, success = "") {
    if (!api || locked.current) return false;
    locked.current = true;
    setBusy(true);
    report("");
    setStatus("");
    try {
      await fn();
      setRevision((i) => i + 1);
      setStatus(success);
      setUser(await api.admin());
      return true;
    } catch (e) {
      report(message(e));
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  if (!api || user === undefined)
    return <main className="loading">{error || "UNCLE.B"}</main>;
  if (!user) return <AdminLogin api={api} run={run} error={error} />;
  const staff = user.role === "staff",
    active = staff && !groups[0].includes(panel) ? "Client Counter" : panel;
  function navigate(next: string) {
    setPanel(next);
    setOpen(false);
    report("");
    setStatus("");
    window.scrollTo(0, 0);
  }
  return (
    <Admin.Provider value={{ api, user, revision, busy, run, report, unsaved }}>
      <div
        className="office"
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        <div className="mobile-bar">
          <a href="/" className="brand">
            UNCLE.B
          </a>
          <button aria-expanded={open} onClick={() => setOpen(!open)}>
            Menu ☰
          </button>
        </div>
        {open && (
          <button
            className="scrim"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
        )}
        <aside className={open ? "open" : ""}>
          <a href="/" className="brand">
            <img src="/media/bandit.svg" width="42" alt="" />
            <img src="/media/word.svg" width="108" alt="UNCLE.B" />
          </a>
          <nav aria-label="Dashboard">
            {groups.slice(0, staff ? 1 : undefined).map(([name, ...items]) => (
              <div className="nav-group" key={name}>
                <small>{name}</small>
                {items.map((item) => (
                  <button
                    key={item}
                    aria-current={item === active ? "page" : undefined}
                    onClick={() => {
                      if (item === active || canLeave()) navigate(item);
                    }}
                  >
                    <DeskIcon name={item} />
                    {item}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <div className="identity">
            <small>{user.role}</small>
            {user.display_name}
            {!bypass && (
              <button
                className="bare"
                onClick={() => canLeave() && run(() => api.signOut())}
              >
                Sign out ↗
              </button>
            )}
          </div>
        </aside>
        <main>
          {bypass && (
            <div className="testing row">
              <small>Testing mode — Auth bypass active</small>
              <div className="row">
                {(["owner", "staff"] as const).map((role) => (
                  <button
                    key={role}
                    disabled={busy}
                    aria-pressed={user.role === role}
                    className={role === user.role ? "active" : ""}
                    onClick={() =>
                      canLeave() &&
                      run(() => {
                        api.preview(role);
                        navigate("Client Counter");
                      })
                    }
                  >
                    {role === "owner" ? "Owner View" : "Staff View"}
                  </button>
                ))}
              </div>
              <button
                className="bare"
                onClick={() => {
                  if (
                    confirm(
                      "Reset all local demo data, including members and uploads?",
                    )
                  )
                    void run(() => {
                      api.reset();
                      navigate("Client Counter");
                    }, "Demo reset");
                }}
              >
                Reset demo data
              </button>
            </div>
          )}
          <div className="desk">
            <header key={active} className="desk-heading">
              <img className="desk-art" src={deskArt(active)} alt="" />
              <div className="eyebrow">
                UNCLE.B &nbsp; / &nbsp;{" "}
                {groups.find((g) => g.includes(active))?.[0]}
              </div>
              <h1>{active}</h1>
            </header>
            <div key={active + user.id}>{panels[active]}</div>
          </div>
          {(error || status) && (
            <div className="notice" role={error ? "alert" : "status"}>
              {error || status}
              <button
                aria-label="Dismiss"
                className="bare"
                onClick={() => {
                  report("");
                  setStatus("");
                }}
              >
                ×
              </button>
            </div>
          )}
        </main>
      </div>
    </Admin.Provider>
  );
}
