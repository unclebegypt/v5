import type { Backend } from "../../lib/types";
import { demo } from "../../lib/supabase";
import { useState } from "react";
export function AdminLogin({
  api,
  run,
  error,
}: {
  api: Backend;
  run: (action: () => Promise<void>) => Promise<boolean>;
  error: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <main className="stage">
      <form
        className="paper-panel"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const data = new FormData(e.currentTarget);
          await run(() =>
            api.signIn(String(data.get("email")), String(data.get("password"))),
          );
          setBusy(false);
        }}
      >
        <img className="emblem" src="/media/bandana-emblem.webp" alt="" />
        <div className="eyebrow">UNCLE.B / Staff entrance</div>
        <h1>Admin sign-in</h1>
        <label>
          Team email
          <input type="email" name="email" required autoComplete="username" />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            required
            autoComplete="current-password"
          />
        </label>
        <button className="primary wide" disabled={busy}>
          Sign in ↗
        </button>
        {demo && (
          <p>
            Demo access · owner@uncleb.co or karim@uncleb.co with password
            demo-only
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}
