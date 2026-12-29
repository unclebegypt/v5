import { useAdmin, useData, Wait } from "./shared";
export function SystemControlsPanel() {
  const { api, run, busy } = useAdmin(),
    settings = useData((a) => a.settings());
  if (!settings) return <Wait />;
  return (
    <>
      {(["loyalty_enabled", "registration_enabled"] as const).map((key, i) => (
        <div className="panel split" key={key}>
          <div>
            <small>{settings[key] ? "Active" : "Coming soon"}</small>
            <h2>
              {i
                ? "Member registration & sign-in"
                : "Brotherhood loyalty system"}
            </h2>
            <p>
              {i
                ? "Pausing enrollment keeps existing members signed in with access to their cards."
                : "Pausing loyalty hides join links, closes member pages and stops counter entries. The main site and gallery stay open."}
            </p>
          </div>
          <button
            className={settings[key] ? "active" : ""}
            role="switch"
            aria-checked={settings[key]}
            aria-label={i ? "Registration" : "Loyalty"}
            disabled={busy}
            onClick={() =>
              run(
                () => api.setSettings({ ...settings, [key]: !settings[key] }),
                "System controls saved",
              )
            }
          >
            {settings[key] ? "ON" : "OFF"}
          </button>
        </div>
      ))}
      <div className="row">
        <small>Public preview</small>
        <a href="/" target="_blank">
          Home ↗
        </a>
        <a href="/register/" target="_blank">
          Registration ↗
        </a>
        <a href="/profile/" target="_blank">
          Profile ↗
        </a>
      </div>
    </>
  );
}
