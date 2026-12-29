# UNCLE.B v4 engineering review

**Recommendation** — Keep the static Astro storefront, the existing visual system and the proposed React islands for registration, profiles and admin. Keep Supabase, the local demo and the five-digit counter workflow. Revise the following parts of [guidelines.md](guidelines.md) before implementing them.

## What exists today

At commit `5e4b1d7`, the production build generates four pages. The [Astro template](src/pages/%5B...path%5D.astro) owns both languages, all six chapters and the gallery. The 16 built-in photos have all 48 expected image variants. React and Supabase are installed dependencies. The member routes, admin panel and database schema are proposed work.

The existing build and both Playwright suites passed against a local production preview in Edge. They cover the current public site, including offline navigation, touch controls and English and Arabic layouts. They do not exercise authentication or database permissions.

## Changes to make before building

### 1. Separate demo access from real authorization

Sections 1, 4 and 7.4 allow a browser flag to skip login while the live database requires an authenticated role. Keep the instant role switcher entirely inside the local adapter.

| Environment | Expected behavior |
| --- | --- |
| Local development or an explicit demo build, both keys absent | Use seeded local data and show a visible demo banner. |
| Both Supabase values present | Require an authenticated, active staff or owner account. Ignore any bypass flag. |
| Partial configuration, or missing keys on the live site | Keep the public site available. Hide member entry points and make admin unavailable. Never show a simulated successful transaction. |

Keep privileged database functions in a private schema with a fixed search path and explicit execution grants. Check the caller's active role on every operation. Staff need exact ID lookup, recent member activity and the counter log. Reserve unrestricted exports and full audit filters for owners. Test access directly through the API with each role, including a disabled staff account. See [Supabase function privileges](https://supabase.com/docs/guides/database/functions) and [row security guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

### 2. Make counter retries safe

Keep the row locks in section 5.2. Add one request UUID per confirmed spend, redemption or adjustment. Reuse it on retries and enforce uniqueness in the database. Return the recorded result for an identical retry and reject reusing that UUID with different inputs. Commit the balance and ledger entry together.

**Acceptance test** — Submit the same 1,500 EGP visit twice after a simulated timeout. Expect one entry, 1,500 Gold and 1,500 EGP lifetime spend. Retry a 600 Gold redemption the same way. Expect two entries in total, 900 Gold and unchanged lifetime spend. Separately, submit two different redemptions against a balance that only covers one and confirm only one succeeds.

Keep the five-digit ID for lookup. Confirm the member's displayed card and code name before spending Gold. Enforce ID uniqueness on insert and retry collisions, including when two people enroll concurrently.

### 3. Resolve the audit and privacy conflict

Section 5.1 cascades deletion from an Auth account to its profile and then to every transaction. That erases the audit trail and changes historical totals. Separate account removal from transaction retention. Keep a stable internal ledger reference, detach the login on closure, and define which identifying fields to erase. Test that removing an account preserves historical spend and redemption totals.

Keep customer email and provider metadata inside [Supabase Auth](https://supabase.com/docs/guides/auth/users). Only use the UUID, ID and alias for member identity in the loyalty app. Prefer preset adjustment reasons and service labels. Unrestricted notes and aliases can contain personal details, so avoid promising absolute anonymity. Exclude free text from analytics.

### 4. Preserve the public experience under live editing

Two temporary browser checks exposed cases to add to section 9. Neither required changing the storefront.

| Browser check | Observed behavior | Recommended change |
| --- | --- | --- |
| Remove photo 04 from the grid, open 02 and press Next | Both languages still opened 04 instead of 11. [The lightbox](src/site.ts#L38) captures the original photo list once. | Delegate clicks to the grid and read the current visible order on navigation. Close the lightbox if its photo disappears. Test uploaded images and an empty gallery. |
| Replace the slogan with “Your Cut. Your Style. Your Brotherhood.” at 320 px | The text reached x=352 px. [The heading](src/site.css#L754) uses a single line. | Preview EN and AR copy at mobile width before saving. Add a wrapping or sizing rule for overrides and preserve the original emphasis on reset. |

Share one set of bilingual defaults between Astro and the editor. Update both the service selector and its description heading. Keep a separate locale root for member links because the local `/color/` and `/station/` previews have no matching registration routes.

### 5. Strengthen the release checks

- Add [`astro check`](https://docs.astro.build/en/guides/typescript/) alongside the production build. The build alone does not establish type correctness.
- Test registration paused with two browser sessions. A signed-out visitor sees Coming Soon. An existing member goes to their card. This reconciles sections 7.2 and 9.
- Run the proposed demo tests plus database tests for duplicate requests, unauthorized balance edits, disabled staff, last-owner protection and account removal. Confirm that private pages and API responses stay out of the service worker cache.

**First implementation milestone** — Register a member, log a visit, redeem an offer and reconcile the card with the audit log in both adapters. This validates identity, authorization and Gold accounting before building the rest of the dashboard.
