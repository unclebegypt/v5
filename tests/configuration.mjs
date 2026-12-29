// Build with fake settings and serve only local files through Playwright.
// No real Supabase project, OAuth provider or network connection is required.
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const origin = "http://127.0.0.1:44221";
try {
  for (const mode of ["partial", "configured", "demo-login"]) {
    const out = join("work", "test-" + mode);
    const env = {
      ...process.env,
      ASTRO_TELEMETRY_DISABLED: "1",
      PUBLIC_SUPABASE_URL: mode === "demo-login" ? "" : "https://stub.invalid",
      PUBLIC_SUPABASE_ANON_KEY: mode === "configured" ? "local-test-key" : "",
      PUBLIC_ADMIN_BYPASS_AUTH: mode === "demo-login" ? "false" : "true",
      PUBLIC_DEMO_MODE: "false",
    };
    execFileSync(
      process.execPath,
      ["node_modules/astro/bin/astro.mjs", "build", "--outDir", out],
      { env },
    );
    const sw = readFileSync(join(out, "sw.js"), "utf8");
    assert.doesNotMatch(sw, /ub-admin\/|register\/|profile\/|stub\.invalid/);
    const p = await browser.newPage({ serviceWorkers: "block" });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.routeWebSocket("**/*", () => {});
    await p.route("**/*", async (r) => {
      const u = new URL(r.request().url());
      if (u.origin === origin) {
        const path = join(
          out,
          u.pathname,
          u.pathname.endsWith("/") ? "index.html" : "",
        );
        return r.fulfill({ path });
      }
      if (u.hostname !== "stub.invalid") return r.abort();
      if (u.pathname.endsWith("/site_settings"))
        return r.fulfill({
          json: { registration_enabled: true, loyalty_enabled: true },
        });
      if (u.pathname.endsWith("/token"))
        return r.fulfill({
          status: 400,
          json: {
            error: "invalid_grant",
            error_description: "Invalid credentials",
          },
        });
      return r.fulfill({ json: [] });
    });
    await p.goto(origin + "/ub-admin/");
    if (mode === "partial") {
      await p.getByText(/unavailable/i).waitFor();
      await p.goto(origin + "/profile/");
      await p.getByText("Coming Soon", { exact: true }).waitFor();
    } else {
      await p.locator("input[type=email]").fill("karim@uncleb.co");
      await p.locator("input[type=password]").fill("demo-only");
      assert.equal(await p.locator(".testing").count(), 0);
      await p.locator("form button").click();
      if (mode === "demo-login") {
        await p.locator("#lookup").waitFor();
        assert.equal(await p.locator("aside nav button").count(), 2);
        await p.getByText("Sign out").click();
        await p.locator("input[type=password]").waitFor();
      } else {
        await p.locator("[role=alert]").waitFor();
        assert.equal(await p.locator("aside").count(), 0);
        await p.goto(origin + "/register/");
        await p.locator(".providers").waitFor();
        assert.equal(await p.locator(".providers button").count(), 3);
        assert.equal(await p.locator(".demo-note").count(), 0);
        assert.equal(
          await p.evaluate(() => localStorage.getItem("uncleb_v4_demo_v1")),
          null,
        );
      }
    }
    assert.deepEqual(errors, []);
    await p.close();
    console.log(mode, "configuration and cache checks passed");
  }
} finally {
  await browser.close();
}
