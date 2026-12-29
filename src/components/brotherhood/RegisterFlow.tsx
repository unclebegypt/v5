import { useCallback, useEffect, useRef, useState } from "react";
import { backend } from "../../lib/backend";
import { demo, available } from "../../lib/supabase";
import { language, validAlias } from "../../lib/i18n";
import type {
  AuthSession,
  Backend,
  GoldTransaction,
  Offer,
  Provider,
  SiteSettings,
} from "../../lib/types";
import { ComingSoon } from "./ComingSoon";
import { Card } from "./Card";
import MemberProfile from "./MemberProfile";
interface View extends AuthSession {
  api: Backend;
  settings: SiteSettings;
  offers: Offer[];
  history: GoldTransaction[];
}
function Mark({ provider }: { provider: Provider }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        d={
          provider === "apple"
            ? "M17 1c0 3-2 5-5 5 0-2 2-5 5-5M20 8c-4 3-3 7 1 9-1 3-3 6-5 6-2 0-2-1-4-1s-3 1-4 1C4 23-1 11 5 7c3-2 5 0 7 0s5-3 8 1"
            : provider === "google"
              ? "M22 10H12v4h6c-1 5-9 7-12 1C3 8 10 2 16 7l3-3C12-2 1 3 1 12a10.7 10.7 0 1 0 21-2"
              : "M22 12a10 10 0 1 0-12 10v-7H8v-3h2V9c0-3 2-4 5-4h2v3h-2c-1 0-1.5.5-1.5 1.5V12H17l-.5 3h-3v7A10 10 0 0 0 22 12"
        }
      />
    </svg>
  );
}
export default function RegisterFlow({
  ar,
  page,
}: {
  ar: boolean;
  page: "register" | "profile";
}) {
  const l = language(ar),
    root = ar ? "/ar/" : "/";
  const [view, setView] = useState<View>(),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false),
    [name, setName] = useState(""),
    [welcome, setWelcome] = useState("");
  const sequence = useRef(0),
    joining = useRef(false);
  const refresh = useCallback(async () => {
    const n = ++sequence.current;
    try {
      const api = await backend();
      const [settings, session] = await Promise.all([
        api.settings(),
        api.session(),
      ]);
      if (n !== sequence.current || joining.current) return;
      const member = session.profile && settings.loyalty_enabled;
      if (
        settings.loyalty_enabled &&
        ((page === "profile" && !member) || (page === "register" && member))
      ) {
        location.replace(root + (member ? "profile/" : "register/"));
        return;
      }
      const [offers, history] = member
        ? await Promise.all([api.offers(), api.history()])
        : [[], []];
      if (n === sequence.current) {
        setView({ ...session, settings, api, offers, history });
        setError(false);
      }
    } catch {
      if (n === sequence.current) setError(true);
    }
  }, [page, root]);
  useEffect(() => {
    if (!available) return;
    let stop: (() => void) | undefined,
      alive = true;
    backend()
      .then((api) => {
        if (alive) {
          stop = api.watch(refresh);
          void refresh();
        }
      })
      .catch(() => setError(true));
    return () => {
      alive = false;
      stop?.();
      sequence.current++;
    };
  }, [refresh]);
  async function submit(provider?: Provider | "existing") {
    if (!view || busy) return;
    setBusy(true);
    setError(false);
    try {
      if (provider) {
        await view.api.login(provider);
        await refresh();
      } else {
        joining.current = true;
        const p = await view.api.createMemberProfile(name);
        setWelcome(p.client_id);
        setTimeout(() => location.replace(root + "profile/"), 1150);
      }
    } catch {
      joining.current = false;
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  const warning = error && (
    <p role="alert">
      {l(
        "Connection or sign-in failed. Please try again.",
        "تعذر الاتصال أو تسجيل الدخول. حاول تاني.",
      )}{" "}
      <button className="bare" onClick={refresh}>
        {l("Retry", "إعادة المحاولة")}
      </button>
    </p>
  );
  if (!available || (view && !view.settings.loyalty_enabled))
    return (
      <main className="stage">
        <ComingSoon ar={ar} />
      </main>
    );
  if (!view) return <main className="loading">{warning || "UNCLE.B"}</main>;
  if (view.profile)
    return (
      <main>
        {warning}
        <MemberProfile
          {...view}
          profile={view.profile}
          ar={ar}
          refresh={refresh}
        />
      </main>
    );
  if (!view.settings.registration_enabled)
    return (
      <main className="stage">
        <ComingSoon ar={ar} registration />
      </main>
    );
  return (
    <main className="stage enrollment">
      <div className="enrollment-art" aria-hidden="true">
        <img src="/media/press-outlaw.webp" alt="" fetchPriority="high" />
      </div>
      <section className="paper-panel center">
        <div className="seal">
          <img className="emblem" src="/media/bandana-emblem.webp" alt="" />
        </div>
        {welcome ? (
          <div role="status">
            <h1>{l("Welcome to the Brotherhood", "أهلاً بيك في الأخوّة")}</h1>
            <strong className="reveal" dir="ltr">
              #{welcome}
            </strong>
          </div>
        ) : view.authenticated ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (validAlias(name)) void submit();
            }}
          >
            <h1>{l("Choose your outlaw code name", "اختار اسمك المستعار")}</h1>
            <input
              aria-label={l("Outlaw code name", "الاسم المستعار")}
              autoComplete="off"
              autoFocus
              required
              minLength={2}
              maxLength={28}
              placeholder={l("DOC HOLLIDAY", "الصقر")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <small>
              {l(
                "Use a nickname only. Keep personal details private.",
                "استخدم لقب بس من غير بيانات شخصية.",
              )}
            </small>
            <Card ar={ar} name={name} />
            <button
              className="primary wide"
              disabled={busy || !validAlias(name)}
            >
              {l("Create my card", "أنشئ بطاقتي")} ↗
            </button>
            <button
              type="button"
              className="bare"
              disabled={busy}
              onClick={() =>
                void view.api
                  .logout()
                  .then(refresh)
                  .catch(() => setError(true))
              }
            >
              {l("Sign out", "تسجيل الخروج")}
            </button>
          </form>
        ) : (
          <>
            <h1 className="join-title">
              {ar ? (
                "انضم للأخوّة"
              ) : (
                <>
                  <span>Join the</span> Brotherhood
                </>
              )}
            </h1>
            <p>
              {l(
                "One tap. Your code name. Your Gold.",
                "ضغطة واحدة. اسمك المستعار. وذهبك.",
              )}
            </p>
            <div className="providers">
              {(["google", "apple", "facebook"] as const).map((p, i) => (
                <button key={p} disabled={busy} onClick={() => submit(p)}>
                  <Mark provider={p} />
                  {l("Continue with ", "المتابعة عبر ")}
                  {["Google", "Apple", "Facebook"][i]}
                </button>
              ))}
            </div>
            <p className="privacy">
              {l(
                "No phone numbers. No addresses. Just your code name and 5-digit Brotherhood ID.",
                "من غير رقم تليفون أو عنوان. اسمك المستعار ورقم عضويتك المكوّن من ٥ أرقام بس.",
              )}
            </p>
            {demo && (
              <div className="demo-note">
                <small>
                  {l(
                    "Demo mode · Try any provider",
                    "وضع تجريبي · اختار أي حساب لتجربة الدخول",
                  )}
                </small>
                <button
                  className="bare"
                  disabled={busy}
                  onClick={() => submit("existing")}
                >
                  {l("Try a sample card", "جرّب بطاقة جاهزة")} · 48291 ↗
                </button>
              </div>
            )}
          </>
        )}
        {warning}
      </section>
    </main>
  );
}
