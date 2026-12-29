# UNCLE.B v4 — Brotherhood Loyalty, Auth, Member Profiles & `/ub-admin` Engineering Specification

> **Audience**: Autonomous Coding Agent (Codex).  
> **Repository**: `v4/` (Astro 7.5 static site with bilingual EN + AR `/ar/` routes, deployed on Vercel).  
> **Mission**: Implement the complete **Uncle B Brotherhood Loyalty System**, **OAuth Member Authentication**, **Personal Member Profiles with Digital Brotherhood Cards**, **Live Website Content & Gallery CMS**, **`/ub-admin` Owner & Staff Dashboard**, and **Production Supabase Backend Schema + Local Demo Fallback** — while preserving 100% of Uncle B's Neo-Western editorial aesthetic and keeping existing public site tests passing.

---

## 1. Non-Negotiable Principles & Hard Constraints

1. **Zero Personal Information (Strict Privacy Rule)**
   - **NEVER** ask for, collect, store in custom tables, display, or expose phone numbers, physical addresses, birthdays, real legal names, or customer emails in the loyalty system or analytics.
   - Customer identity inside the app consists **strictly** of:
     - Supabase `auth.users.id` (internal UUID)
     - A randomly generated unique **5-digit Client ID** (`10000`–`99999`)
     - A user-chosen **Outlaw Code Name** (display handle, editable later)
   - `/ub-admin` Analytics and Counter Audit Logs must **never** display customer emails or PII — only 5-digit Client IDs, Outlaw Code Names, and aggregate metrics.

2. **Radical Simplicity for All Three Personas**
   - **Customer**: Tap bandana button → OAuth (Google / Apple / Facebook) → pick Outlaw Code Name → receive 5-digit Client ID & Digital Brotherhood Card. Show ID at counter.
   - **Salon Staff**: Open `/ub-admin` → type 5-digit Client ID → enter EGP paid OR tap an eligible Offer to redeem → done in under 10 seconds.
   - **Uncle B (Owner)**: Simple left-sidebar dashboard to edit site text & gallery photos, manage offers, view zero-PII analytics, add/remove staff, audit counter history, and flip system kill-switches.

3. **Match the Existing Uncle B Visual Identity — No Generic SaaS UI**
   - Every new page (`/register/`, `/profile/`, `/ub-admin/`) must feel unmistakably like Uncle B's *"Outlaw Gentlemen's Parlor"* aesthetic defined in `src/site.css` — dark ink backgrounds, warm parchment/chalk text, rust-crimson accents, Stint display headlines, Barlow Condensed uppercase labels, brushed-metal card textures, and crisp `1px` hairline borders.
   - **Do NOT** introduce Tailwind, Bootstrap, rounded neon SaaS pills, purple/blue admin themes, or bloated chart libraries.

4. **Preserve Existing Public Site & Playwright Tests**
   - Do **not** alter the visual choreography, scroll scenes, 6 chapters (`#arrival` → `#brotherhood`), revolver service dial, saloon tour, or territory map on `/` and `/ar/`.
   - **Critical test contract (`tests/public.cjs` line 27)**:
     ```js
     assert.equal(await page.locator("header .vip, header a[href*=brotherhood]").count(), 0);
     ```
     Therefore, the new header auth button **MUST NOT** use class `.vip` and **MUST NOT** have `href` containing `brotherhood` (link to `/register/` or `/profile/`, with class `.outlaw-entry`).
   - Existing `npm run build` and `npm test` (`tests/public.cjs` & `tests/services.cjs`) must continue to pass.

5. **Dual-Mode Backend (Production Supabase + Zero-Config Local Demo Mode)**
   - Ship the **complete production Supabase backend** (`supabase/schema.sql`, RLS policies, atomic RPCs, Storage bucket config, and `supabase/README.md`).
   - Also build a **persistent `localStorage` Demo Adapter** that activates automatically whenever `PUBLIC_SUPABASE_URL` or `PUBLIC_SUPABASE_ANON_KEY` is missing, pre-seeded with realistic demo data so every single customer, staff, and owner flow can be tested end-to-end in the browser immediately before pasting Supabase keys.

6. **Never Commit Secrets & Never Run `git push`**
   - Only read Supabase credentials from `import.meta.env.PUBLIC_*` and provide `.env.example`.

---

## 2. Existing Codebase Ground Truth (`v4/`)

Inspect these files before editing:
- `package.json` — Already includes `astro` (`^7.5.1`), `@astrojs/react` (`^7.1.10`), `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `@supabase/supabase-js` (`^2.120.0`), `sharp` (`^0.35.6`), and `@vite-pwa/astro` (`^2.0.5`). **Do not install unnecessary packages.**
- `astro.config.mjs` — Uses `trailingSlash: "always"` and `AstroPWAIntegration`.
  - Add `react()` from `@astrojs/react` to `integrations` so interactive pages (`/register/`, `/profile/`, `/ub-admin/`) can use React islands cleanly while `/` and `/gallery/` remain lightweight static Astro.
  - Ensure `generateSW` / Workbox does **not** hijack or stale-cache `/ub-admin/`, `/register/`, `/profile/`, `/ar/register/`, `/ar/profile/`, or Supabase API requests (configure `navigateFallbackDenylist` / `runtimeCaching` as needed; `navigateFallback` is already `null`).
- `src/pages/[...path].astro` — Renders `/`, `/ar/`, `/gallery/`, `/ar/gallery/`.
  - Header left `.cluster`: `.shop-mark`, `.navTrigger` (`Menu`), `.records` (`Gallery`).
  - Header right `.cluster.actions`: currently only `.switch` (`ع` / `EN`).
  - `#menu` dialog: chapter nav + `.links` (`Gallery`, `Get the app`).
  - `#brotherhood` section & `#perks` dialog: displays `.vip-card` + copy.
  - Gallery grid: renders 16 static photos (`/gallery/01-{480,960,1440}.webp` … `16-...`) with `#lightbox` modal (`[data-close]`, `[data-prev]`, `[data-next]`).
- `src/site.css` — Core design tokens & layout styles.
- `art/bandana-emblem.png` — Source outlaw bandana artwork (white illustration on solid dark background) placed in `art/` specifically for this feature.

---

## 3. Design System & Asset Preparation

### 3.1 Exact Visual Tokens (Reuse from `src/site.css`)
```css
--ink: #101010;        /* Primary page background */
--paper: #f2efe7;      /* Primary light text */
--chalk: #e8e3d7;      /* Secondary warm cream copy, eyebrows, focus ring */
--red: #8b2424;        /* Deep crimson */
--accent: #bf4541;     /* Terracotta/rust red emphasis, eyebrow accents, active indicators */
--label: "Barlow Condensed", Almarai, sans-serif; /* 500 uppercase, letter-spacing: 0.16em */
--display: Stint, Almarai, serif;                 /* Preloaded from /media/stint.ttf */
```
- **Surfaces**: `#090909` deep stage, `#0f0f0f` / `#161616` panels, subtle radial highlight `radial-gradient(ellipse at 35% 0%, #242424, transparent 75%), #0f0f0f`.
- **Borders**: Hairline `1px solid #a2a2a266` / `#ffffff22` / `#8c8c8c77` (brightens to `var(--chalk)` or `var(--accent)` on hover/focus).
- **Digital Brotherhood Card**: Extend the existing `.vip-card` styling from `src/site.css` (brushed metallic gradient + `url(/media/grain.png)` + `border: 1px solid #a9a9a999` + inner `outline: 1px solid #a9a9a959; outline-offset: -7px` + `box-shadow: 0 12px 36px #0007`).
- **Typography Rules**:
  - English display headlines: `var(--display)`, uppercase, `-webkit-text-stroke: 0.015em`.
  - Labels / nav / buttons / metadata: `500 var(--label)`, uppercase, wide tracking (`0.14em–0.22em`).
  - Arabic (`html:lang(ar)`): `dir="rtl"`, `Almarai` for `--label` and `--display`, `letter-spacing: normal !important`, no text-stroke, comfortable line-height (`1.7`).
  - All interactive targets: minimum `44px` touch height, clear `:focus-visible` outline (`2px solid var(--chalk)`).

### 3.2 Bandana Emblem Asset Pipeline
1. Source image is at `art/bandana-emblem.png` (white outlaw bandana on a solid `#101010` dark background).
2. Write a small build/asset script using `sharp` (already in `package.json`) — e.g., `art/bandana.mjs` — that converts the dark background to clean alpha transparency (using luminance-based alpha extraction so the crisp off-white bandana has smooth anti-aliased edges and zero dark box around it) and outputs:
   - `public/media/bandana-emblem.png` (optimized transparent PNG, e.g., `256x256`)
   - `public/media/bandana-emblem.webp` (optimized transparent WebP, `256x256`)
3. Run the script and commit/keep the generated transparent assets in `public/media/`. Also include `media/bandana-emblem.{webp,png}` in `astro.config.mjs` PWA `globPatterns` if appropriate.

---

## 4. Locked-In Product Decisions (Complete Specification)

| Area | Decision |
|---|---|
| **Routes** | Public: `/`, `/ar/`, `/gallery/`, `/ar/gallery/` (existing). New: `/register/`, `/ar/register/`, `/profile/`, `/ar/profile/`, `/ub-admin/`. (All routes obey `trailingSlash: "always"`.) |
| **Language Scope** | All customer-facing UI (header button, `/register/`, `/profile/`, Coming Soon states, live text & gallery) is **bilingual EN + AR (RTL)**. `/ub-admin/` is **English-only** with side-by-side EN + AR input fields for editing site copy and offers. |
| **Customer Auth** | **OAuth ONLY** via Supabase: **Google**, **Apple**, **Facebook** (no email/password or magic-link form on `/register/`). In Demo Mode, clicking any of the 3 providers simulates OAuth login smoothly. |
| **Member Identity** | First-time user chooses any **Outlaw Code Name** (non-unique so signup never stalls; editable anytime from `/profile/`). System assigns a **random non-sequential unique 5-digit Client ID** (`10000`–`99999`). |
| **Currency & Spend** | Called **Gold** (`1 EGP spent = 1 Gold`). Track & display **Available Gold** (spendable on offers) AND **Lifetime Spent (EGP)** (cumulative total ever paid; never reduced by redemptions). |
| **Outlaw Ranks** | Visual rank badge on Brotherhood Card calculated strictly from **Lifetime Spent (EGP)**:<br>• `0 – 1,499 EGP`: **Prospect** / مبتدئ<br>• `1,500 – 4,999 EGP`: **Outlaw** / خارج عن القانون<br>• `5,000 – 11,999 EGP`: **Desperado** / ديسبيرادو<br>• `12,000+ EGP`: **Legend** / أسطورة |
| **Offer Redemption** | **Staff-executed at the counter ONLY**. Customers browse exclusive offers on `/profile/` (seeing which are unlocked vs. Gold needed) and give their 5-digit ID to staff. Staff executes the redemption in `/ub-admin`, deducting Gold and creating an audited ledger entry. |
| **Header Entry Point** | Inside `<header> .cluster.actions` to the left of `ع` / `EN`: `[Bandana Icon] JOIN / SIGN IN` (AR: `انضم / دخول`). When signed in: `[Bandana Icon] <OUTLAW CODE NAME>` linking to `/profile/` (or `/ar/profile/`). Also accessible in `#menu` drawer on mobile and inside `#perks` modal. |
| **`/ub-admin` Auth** | Full production **Email + Password via Supabase Auth** with `owner` and `staff` RBAC built and ready. Controlled by `PUBLIC_ADMIN_BYPASS_AUTH` (default `true` for testing): when `true`, `/ub-admin/` opens directly without login and provides an instant **`Owner View` / `Staff View`** preview switcher. |
| **Kill-Switches** | Two independent Owner toggles in `/ub-admin/`:<br>1. **Brotherhood / Loyalty System (`OFF`)**: Hides header bandana entry button & join CTAs; visiting `/register/` or `/profile/` shows an on-brand **"Coming Soon"** screen (`"The Brotherhood is coming soon."` / `"الأخوّة قادمة قريباً."`). Main website & `/gallery/` remain 100% normal.<br>2. **Registration & Sign-In (`OFF`)**: Disables signup/login on `/register/` with **"Coming Soon"** (`"Member registration is coming soon."` / `"التسجيل قادم قريباً."`), while already-signed-in members can still open `/profile/` and show their card at the counter. |
| **Live Site Editing** | Owner edits EN + AR text for **Arrival**, **The Code**, **Services (all 6)**, and **The Brotherhood** from `/ub-admin/` — reflected live on `/` and `/ar/` without rebuilding. Owner also manages `/gallery/` (upload new photos to Supabase Storage with EN/AR caption, reorder, hide/show, or remove both built-in 16 photos and uploaded photos). |
| **Zero-PII Analytics** | Aggregate metrics & anonymized activity only: total members, new joins (7d/30d), total EGP logged, Gold issued vs. redeemed, total redemptions, Outlaw Rank distribution, top redeemed offers, and 14-day trend. Zero emails/names/phones. |

---

## 5. Supabase Backend Architecture (`supabase/schema.sql`)

Create `supabase/schema.sql` (idempotent, runnable directly in Supabase SQL Editor) and `supabase/README.md` (clear step-by-step setup instructions).

### 5.1 Database Tables

1. **`public.profiles`** (Brotherhood Members — ZERO PII)
   - `id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
   - `client_id char(5) UNIQUE NOT NULL CHECK (client_id ~ '^[1-9][0-9]{4}$')`
   - `code_name text NOT NULL CHECK (char_length(trim(code_name)) BETWEEN 2 AND 28)`
   - `gold_balance integer NOT NULL DEFAULT 0 CHECK (gold_balance >= 0)`
   - `lifetime_spent_egp integer NOT NULL DEFAULT 0 CHECK (lifetime_spent_egp >= 0)`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
   - *Indexes*: `idx_profiles_client_id` (unique), `idx_profiles_created_at`.

2. **`public.admin_users`** (Owner & Salon Staff RBAC)
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL`
   - `email text UNIQUE NOT NULL`
   - `display_name text NOT NULL`
   - `role text NOT NULL CHECK (role IN ('owner', 'staff'))`
   - `is_active boolean NOT NULL DEFAULT true`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`

3. **`public.offers`** (Exclusive Brotherhood Rewards)
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `title_en text NOT NULL`
   - `title_ar text NOT NULL`
   - `description_en text NOT NULL DEFAULT ''`
   - `description_ar text NOT NULL DEFAULT ''`
   - `gold_cost integer NOT NULL CHECK (gold_cost > 0)`
   - `is_active boolean NOT NULL DEFAULT true`
   - `sort_order integer NOT NULL DEFAULT 0`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`

4. **`public.gold_transactions`** (Immutable Audited Ledger)
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `member_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE`
   - `client_id char(5) NOT NULL`
   - `member_code_name_snapshot text NOT NULL`
   - `type text NOT NULL CHECK (type IN ('earn', 'redeem', 'adjustment'))`
   - `gold_delta integer NOT NULL CHECK (gold_delta <> 0)`
   - `egp_amount integer NOT NULL DEFAULT 0 CHECK (egp_amount >= 0)`
   - `offer_id uuid REFERENCES public.offers(id) ON DELETE SET NULL`
   - `offer_title_snapshot text`
   - `note text NOT NULL DEFAULT ''`
   - `performed_by_id uuid REFERENCES public.admin_users(id) ON DELETE SET NULL`
   - `performed_by_name text NOT NULL`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - *Indexes*: `idx_gold_tx_member_created (member_id, created_at DESC)`, `idx_gold_tx_client_id (client_id)`, `idx_gold_tx_created (created_at DESC)`.

5. **`public.site_settings`** (Singleton Kill-Switch Row)
   - `id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1)`
   - `loyalty_enabled boolean NOT NULL DEFAULT true`
   - `registration_enabled boolean NOT NULL DEFAULT true`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
   - Seed default row: `INSERT INTO public.site_settings (id, loyalty_enabled, registration_enabled) VALUES (1, true, true) ON CONFLICT (id) DO NOTHING;`

6. **`public.site_content`** (Live Editable Public Site Copy Overrides)
   - `key text PRIMARY KEY` (e.g., `arrival.slogan`, `code.title`, `code.accent`, `code.body`, `service.0.title`, `service.0.detail`, …, `brotherhood.title`, `brotherhood.accent`, `brotherhood.perks_title`, `brotherhood.perks_p1`, `brotherhood.perks_p2`)
   - `section text NOT NULL` (`arrival` | `code` | `services` | `brotherhood`)
   - `value_en text NOT NULL`
   - `value_ar text NOT NULL`
   - `updated_at timestamptz NOT NULL DEFAULT now()`

7. **`public.gallery_items`** (Unified Built-in + Uploaded Gallery Catalog)
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `source_type text NOT NULL CHECK (source_type IN ('builtin', 'uploaded'))`
   - `builtin_index integer UNIQUE` (`1..16` for built-in photos, `NULL` for uploaded)
   - `storage_path text` (Supabase Storage path for uploaded photos)
   - `public_url text NOT NULL`
   - `caption_en text NOT NULL DEFAULT ''`
   - `caption_ar text NOT NULL DEFAULT ''`
   - `sort_order integer NOT NULL DEFAULT 0`
   - `is_visible boolean NOT NULL DEFAULT true`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - Seed all 16 built-in photos in the exact existing order `[2, 4, 11, 1, 13, 5, 6, 8, 9, 10, 7, 3, 14, 15, 16, 12]` with their exact EN/AR captions from `src/pages/[...path].astro`.

### 5.2 Atomic Postgres Functions (`SECURITY DEFINER` RPCs)
Implement all critical state transitions atomically in SQL so concurrent counter requests can never race or go negative:

1. **`public.generate_unique_client_id() RETURNS char(5)`**
   - Loops generating random 5-digit numbers in `10000..99999` (`floor(random() * 90000 + 10000)::int::text`) until no collision exists in `public.profiles`.
2. **`public.create_member_profile(p_code_name text) RETURNS public.profiles`**
   - Verifies `auth.uid()` is authenticated.
   - Verifies `site_settings.loyalty_enabled = true` and `site_settings.registration_enabled = true`.
   - If profile already exists for `auth.uid()`, returns it; otherwise creates it with `generate_unique_client_id()` and sanitized `p_code_name`.
3. **`public.helper_admin_role() RETURNS text`**
   - Returns `'owner'` or `'staff'` for active `admin_users` matching `auth.uid()` (or `NULL` if not an active admin/staff).
4. **`public.record_member_spend(p_client_id char(5), p_egp_amount integer, p_note text DEFAULT '') RETURNS public.gold_transactions`**
   - Verifies caller is active `owner` or `staff` (when RLS/auth is enforced).
   - Validates `p_egp_amount > 0`.
   - Locks member row (`FOR UPDATE`), increments `gold_balance += p_egp_amount` and `lifetime_spent_egp += p_egp_amount`, inserts `'earn'` row into `gold_transactions` stamped with caller's `admin_users.id` and `display_name`.
5. **`public.redeem_member_offer(p_client_id char(5), p_offer_id uuid, p_note text DEFAULT '') RETURNS public.gold_transactions`**
   - Verifies caller is active `owner` or `staff`.
   - Locks member row (`FOR UPDATE`) and checks active offer.
   - Ensures `member.gold_balance >= offer.gold_cost` (raises clear exception `'INSUFFICIENT_GOLD'` otherwise).
   - Decrements `gold_balance -= offer.gold_cost` (**does NOT change `lifetime_spent_egp`**).
   - Inserts `'redeem'` row (`gold_delta = -offer.gold_cost`, `offer_id`, `offer_title_snapshot`) stamped with caller's `display_name`.
6. **`public.adjust_member_gold(p_client_id char(5), p_gold_delta integer, p_note text) RETURNS public.gold_transactions`**
   - Verifies caller is active `owner` or `staff` and `trim(p_note) <> ''` (mandatory audit reason).
   - Locks member row, checks resulting `gold_balance + p_gold_delta >= 0`, updates `gold_balance`, inserts `'adjustment'` ledger row.
7. **`public.get_brotherhood_analytics() RETURNS jsonb`**
   - Owner-only RPC returning strictly zero-PII JSON:
     - `total_members`, `new_members_7d`, `new_members_30d`, `active_members_30d`
     - `total_egp_spent`, `total_gold_issued`, `total_gold_redeemed`, `total_gold_outstanding`, `total_redemptions`
     - `rank_distribution` (`prospect`, `outlaw`, `desperado`, `legend`)
     - `top_offers` (array of `{ offer_id, title_en, redemptions_count, total_gold_spent }`)
     - `daily_activity_14d` (array of `{ day, visits, redemptions, egp_logged }`)

### 5.3 Row Level Security (RLS) Policies
Enable RLS on **every** table:
- `profiles`:
  - `SELECT`: member where `id = auth.uid()`, OR active `owner`/`staff`.
  - `UPDATE`: member where `id = auth.uid()` **restricted via trigger or column check so members can ONLY modify `code_name`**, NEVER `gold_balance`, `lifetime_spent_egp`, or `client_id`. (Include a `BEFORE UPDATE` trigger rejecting non-privileged changes to `gold_balance`, `lifetime_spent_egp`, or `client_id`.)
  - `INSERT`: handled via `create_member_profile` RPC (or `id = auth.uid()` with `gold_balance = 0 AND lifetime_spent_egp = 0`).
  - `DELETE`: denied for regular users.
- `gold_transactions`:
  - `SELECT`: member where `member_id = auth.uid()`, OR active `owner`/`staff`.
  - `INSERT`/`UPDATE`/`DELETE`: blocked directly for clients (only via `SECURITY DEFINER` RPCs — ledger is immutable).
- `offers`:
  - `SELECT`: authenticated members (active offers only), OR active `owner`/`staff` (all offers).
  - `INSERT`/`UPDATE`/`DELETE`: active `owner` only.
- `site_settings`, `site_content`, `gallery_items`:
  - `SELECT`: public (`anon` & `authenticated`).
  - `INSERT`/`UPDATE`/`DELETE`: active `owner` only.
- `admin_users`:
  - `SELECT`: active `owner` (all rows), OR `auth_user_id = auth.uid()` (own row only so staff can resolve their role).
  - `INSERT`/`UPDATE`/`DELETE`: active `owner` only.

### 5.4 Supabase Storage (`gallery` Bucket)
- Include SQL in `supabase/schema.sql` to create public bucket `gallery` (`public = true`, `file_size_limit = 5242880` [5 MB], allowed mime types `image/jpeg`, `image/png`, `image/webp`).
- Storage RLS policies: public `SELECT` on `bucket_id = 'gallery'`; active `owner` only for `INSERT`, `UPDATE`, `DELETE`.

### 5.5 Testing Mode vs. Production Lock-Down Note
- In `supabase/README.md`, clearly document:
  1. How to run `supabase/schema.sql` in the SQL Editor.
  2. How to enable Google, Apple, and Facebook providers in Supabase Auth → Providers and set Redirect URLs (`http://localhost:4321/register/`, `http://localhost:4321/ar/register/`, `https://uncleb.co/register/`, `https://uncleb.co/ar/register/`).
  3. How to create the initial Owner user in Supabase Auth (Email + Password) and insert their row into `public.admin_users` (`role = 'owner'`).
  4. How `PUBLIC_ADMIN_BYPASS_AUTH=true` works during local/staging testing vs. setting `PUBLIC_ADMIN_BYPASS_AUTH=false` before production launch on `uncleb.co`.
  5. Note on creating Staff auth accounts in production: explain both the immediate workflow (Owner adds staff record in `admin_users` + creates/invites user in Supabase Auth Dashboard or via an optional Supabase Edge Function `supabase/functions/manage-staff/index.ts` using `SUPABASE_SERVICE_ROLE_KEY`, which you should also scaffold cleanly!).

---

## 6. Frontend Data Layer & Demo Fallback Architecture

Create a clean, strongly typed service layer under `src/lib/`:

- `src/lib/types.ts` — Shared TypeScript interfaces (`MemberProfile`, `OutlawRank`, `Offer`, `GoldTransaction`, `AdminUser`, `SiteSettings`, `SiteContentMap`, `GalleryItem`, `AnalyticsSummary`, `AuthSession`, `AdminSession`).
- `src/lib/ranks.ts` — Deterministic Outlaw Rank calculator (`getOutlawRank(lifetimeSpentEgp)`) returning rank key, EN/AR label, current threshold, next rank, and progress percentage (`0–100`).
- `src/lib/defaults.ts` — Canonical default copy (`DEFAULT_SITE_CONTENT` matching exact EN/AR strings currently in `src/pages/[...path].astro`) and `DEFAULT_GALLERY_ITEMS` (exact 16 built-in gallery entries).
- `src/lib/supabase.ts` — Initializes `createClient(url, anonKey)` only when `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` are non-empty; exports `isSupabaseConfigured()` and `isAdminBypassEnabled()`.
- `src/lib/backend.ts` — Unified API facade that delegates cleanly to:
  - `src/lib/adapters/supabaseAdapter.ts` (when Supabase is configured)
  - `src/lib/adapters/demoAdapter.ts` (when Supabase env vars are absent)
- **`demoAdapter.ts` Requirements** (stored in `localStorage` under a versioned key `uncleb_v4_demo_v1`, broadcasting `storage` / custom events across tabs so editing in `/ub-admin/` updates `/` and `/gallery/` immediately!):
  - Pre-seeded with:
    - 6 realistic demo members (with random 5-digit IDs like `48291`, `73104`, `19562`, `60418`, `82935`, `31740`, cool outlaw code names like `DOC HOLLIDAY`, `EL SHERIF`, `IRON HAND`, `THE BARON`, `SILVER SPUR`, `GHOST RIDER`, varied Gold balances & Lifetime Spend spanning all 4 Outlaw Ranks).
    - 4 realistic Uncle B exclusive offers (EN + AR), e.g., *Free Beard Trim & Lineup* (`600 Gold`), *Classic Haircut on the House* (`1,200 Gold`), *Hot Towel & Facial Ritual* (`2,000 Gold`), *The Full Outlaw Package* (`3,500 Gold`).
    - 12+ realistic `gold_transactions` across the last 14 days (mix of `earn` and `redeem` performed by demo staff).
    - 2 demo `admin_users`: 1 `owner` (`Uncle B`, `owner@uncleb.co`) + 2 `staff` (`Karim — Front Desk`, `Youssef — Counter`).
    - Default `site_settings` (`loyalty_enabled: true`, `registration_enabled: true`), `DEFAULT_SITE_CONTENT`, and `DEFAULT_GALLERY_ITEMS`.
  - Supports **every** operation identically to Supabase: simulated OAuth sign-in, onboarding with random 5-digit ID, profile code-name editing, counter ID lookup, adding EGP/Gold, redeeming offers, manual adjustment, creating/editing/deleting offers, editing EN/AR site text, uploading gallery photos (resized client-side canvas WebP/JPEG data URLs so `localStorage` stays small), reordering/hiding/deleting gallery photos, adding/deactivating/removing staff, computing real-time zero-PII analytics, toggling kill-switches, and a **"Reset Demo Data"** button inside `/ub-admin/` testing banner.

---

## 7. Detailed Page-by-Page Specifications

### 7.1 Public Site Enhancements (`src/pages/[...path].astro` + `src/lib/hydratePublic.ts`)

1. **Header Bandana Auth Button (`.outlaw-entry`)**
   - Placed inside `<header> .cluster.actions` right before `.switch` (`ع` / `EN`).
   - Markup:
     ```html
     <a class="outlaw-entry" data-auth-entry href={home + "register/"}>
       <img src="/media/bandana-emblem.webp" alt="" width="24" height="24" />
       <span data-auth-label>{l("Join / Sign In", "انضم / دخول")}</span>
     </a>
     ```
   - **Styling**: Matches `.cluster a` (`font: 500 clamp(13px, 1.04vw, 17px)/1.25 var(--label)`, `letter-spacing: 0.16em`, `text-transform: uppercase`, `min-height: 44px`, `text-shadow: 0 1px 7px #000`, subtle bottom hairline or quiet `1px solid #a9a9a955` hover accent). Bandana emblem `22–26px` height, crisp transparent white-on-dark.
   - **Mobile (`<= 1023px`)**: Keep a compact version (`[Bandana] SIGN IN` or icon + short label) cleanly spaced next to `ع` without colliding with `Menu`, **and** mirror the full button inside `#menu .links` alongside `Gallery` and `Get the app`.
   - **Dynamic Auth State (`hydratePublic.ts`)**:
     - If `site_settings.loyalty_enabled === false`: hide `[data-auth-entry]` and hide `#perks [data-perks-join]` (keep rest of site completely untouched).
     - If signed in as a member: update `href` to `/profile/` (or `/ar/profile/`) and label to the member's `code_name`.
     - If signed out & `loyalty_enabled === true`: `href` points to `/register/` (or `/ar/register/`).
2. **`#perks` Modal Upgrade**
   - Add a clean `.under` link button inside `#perks` (e.g., `Join the Brotherhood ↗` / `انضم للأخوّة ↗`, linking to `/register/` or `/profile/` when logged in, with `data-perks-join` so the kill-switch hides it when loyalty is OFF).
3. **Live Site Text Overrides (`data-cms-key`)**
   - Tag the editable text nodes in `src/pages/[...path].astro` with `data-cms-key="..."` (keeping the static built-in text rendered in HTML so SSR/SEO/tests work instantly with zero flash):
     - `arrival.slogan` (note: keep the default `"Better B Bold."` exact for `tests/public.cjs` line 59!)
     - `code.title`, `code.accent`, `code.body`
     - `service.0.title` / `service.0.detail` through `service.5.title` / `service.5.detail`
     - `brotherhood.title`, `brotherhood.accent`, `brotherhood.perks_title`, `brotherhood.perks_p1`, `brotherhood.perks_p2`
   - `hydratePublic.ts` fetches overrides from `backend.getSiteContent()` and updates only keys whose stored value differs from the default.
4. **Live `/gallery/` Hydration**
   - Keep the static 16 photos rendered in HTML as the fast default.
   - On `/gallery/` and `/ar/gallery/`, `hydratePublic.ts` fetches `backend.getGalleryItems()` and, if customized (hidden items, reordered items, edited captions, or newly uploaded photos), smoothly re-renders `.photos .grid` with the live visible items in `sort_order` and re-binds `#lightbox` navigation (`Prev`/`Next`/`Close`) so newly uploaded photos open in the full-screen lightbox cleanly.

---

### 7.2 Registration & Sign-In Page (`/register/` & `/ar/register/`)

Create `src/pages/register.astro` and `src/pages/ar/register.astro` mounting a shared React island (`src/components/brotherhood/RegisterFlow.tsx`) inside a clean Uncle B page shell (`src/layouts/BrotherhoodLayout.astro`) with matching top navigation (`UNCLE.B` mark back to home, `Gallery`, `ع`/`EN` toggle).

- **States handled cleanly**:
  1. **Kill-Switch (`loyalty_enabled === false`)**: Centered editorial card with bandana emblem, heading **"THE BROTHERHOOD"** / **"الأخوّة"**, badge/headline **"COMING SOON"** / **"قادماً قريباً"**, understated copy (*"The Brotherhood is coming soon. Ask at the chair on your next visit."*), and a hairline link back to the main site.
  2. **Kill-Switch (`registration_enabled === false` while `loyalty_enabled === true`)**:
     - If user already has an active member session → redirect straight to `/profile/` (or `/ar/profile/`).
     - Otherwise show **"COMING SOON"** enrollment paused screen (*"New registrations are coming soon. Already a member? Ask at the shop."*).
  3. **Already Signed In + Has Profile**: Redirect immediately to `/profile/` (or `/ar/profile/`).
  4. **Sign-In / Sign-Up View (Unauthenticated)**:
     - Centered narrow card (`max-width: 460px`), dark radial surface (`#0f0f0f` + `1px solid #a2a2a266`), bandana emblem on top, Stint display headline (`JOIN THE BROTHERHOOD` / `انضم للأخوّة`), concise 1-line outlaw subtitle (*"One tap. Your code name. Your Gold."*).
     - **Three OAuth buttons ONLY** (no email/password form, no phone/address inputs):
       - **Continue with Google** (with clean monochrome/minimal Google mark)
       - **Continue with Apple** (with Apple mark)
       - **Continue with Facebook** (with Facebook mark)
     - Subtle privacy reassurance footer: *"No phone numbers. No addresses. Just your code name and 5-digit Brotherhood ID."*
     - In Demo Mode, show a quiet footnote (*"Demo Mode active — choose any provider to simulate sign-in"*), and optionally a quick "Sign in as existing demo member (`48291`)" helper link for rapid testing.
  5. **Step 2 — Choose Your Outlaw Code Name (First-Time Authenticated User without Profile)**:
     - Clean single-input form: **"CHOOSE YOUR OUTLAW CODE NAME"** (placeholder e.g. `DOC HOLLIDAY`, 2–28 chars).
     - Live miniature preview of their upcoming Brotherhood Card updating as they type!
     - Submit calls `backend.createMemberProfile(codeName)` → generates unique random 5-digit Client ID (`10000`–`99999`) → shows brief reveal of their assigned 5-digit ID (`WELCOME TO THE BROTHERHOOD — ID #48291`) and takes them straight to `/profile/`.

---

### 7.3 Member Profile Page (`/profile/` & `/ar/profile/`)

Create `src/pages/profile.astro` and `src/pages/ar/profile.astro` mounting `src/components/brotherhood/MemberProfile.tsx`.

- **Access & Kill-Switch Guard**:
  - If `loyalty_enabled === false` → show the **"Coming Soon"** screen.
  - If not authenticated → redirect to `/register/` (or `/ar/register/`).
  - If authenticated without profile → redirect to `/register/` to pick Outlaw Code Name.
- **Layout (Clean, Scannable, Mobile-First for Counter Use)**:
  1. **Top Section — Digital Brotherhood Card (Hero)**:
     - Upgraded brushed-metal `.vip-card` (`max-width: 460px`, responsive, tactile):
       - Top row: Bandana emblem + `UNCLE.B / BROTHERHOOD` + **Outlaw Rank pill** (`PROSPECT` / `OUTLAW` / `DESPERADO` / `LEGEND` with subtle `--accent` indicator).
       - Center: **Outlaw Code Name** in crisp display/label type + subtle `Edit` trigger (inline edit + save with instant persistence).
       - Bottom focal area: **5-DIGIT CLIENT ID** in large, spaced tabular numerals (e.g., `4 8 2 9 1`) + one-tap **Copy ID** button (`Copied ✓`) + micro-caption *"Show this ID at the counter after your cut."*
     - Compact rank progression bar right below the card: e.g., `OUTLAW · 2,400 / 5,000 EGP to DESPERADO` (or `LEGEND — HIGHEST RANK`).
  2. **Balance Strip (2 Clean Hairline Stat Blocks)**:
     - **Available Gold**: `1,850 GOLD` (spendable on exclusive offers)
     - **Total Spent at Uncle B**: `3,050 EGP` (lifetime spend)
  3. **Exclusive Brotherhood Offers**:
     - Eyebrow: `BROTHERHOOD OFFERS` / `عروض الأخوّة` + subtle helper: *"Tell the front desk which offer you want to redeem."*
     - Clean 1–2 column editorial grid of active offers from `offers` table:
       - Offer Title (EN/AR), concise description (EN/AR), **Gold Cost** (`1,200 GOLD`).
       - Visual eligibility state:
         - If `gold_balance >= offer.gold_cost`: highlighted hairline border + `UNLOCKED · REDEEM AT COUNTER`
         - If `gold_balance < offer.gold_cost`: muted progress bar + `NEED 350 MORE GOLD`
     - **No customer "Redeem" button** (redemptions are executed by staff at the counter).
  4. **Transaction & Redemption History**:
     - Eyebrow: `LEDGER & HISTORY` / `السجل والعمليات`
     - Chronological list (newest first) showing each visit/earn (`+450 GOLD` · `450 EGP spent`), redemption (`-1,200 GOLD` · `Classic Haircut on the House`), or adjustment (`±X GOLD` + reason), formatted date, and optional note.
     - Clean empty state for brand-new members (*"No visits logged yet. Give your 5-digit ID at the counter after your next cut."*).
  5. **Footer Actions**: `Sign Out` button + `Back to UNCLE.B` link.

---

### 7.4 Admin & Staff Dashboard (`/ub-admin/`)

Create `src/pages/ub-admin/index.astro` mounting `src/components/admin/AdminApp.tsx` (English-only, dedicated Uncle B editorial admin stylesheet `src/styles/admin.css`).

#### A. Auth Gate & Testing Mode Infrastructure
- **When `PUBLIC_ADMIN_BYPASS_AUTH === "true"`** (default right now for testing):
  - Opens directly into the dashboard without requiring login.
  - Displays a slim top strip: `TESTING MODE — AUTH BYPASS ACTIVE` + instant **`Role Preview: [ Owner | Staff ]`** segmented switch + (if Demo Mode) `Reset Demo Data` button.
- **When `PUBLIC_ADMIN_BYPASS_AUTH !== "true"`** (production mode):
  - Renders a full Uncle B **Admin Sign-In** screen (Email + Password via Supabase Auth).
  - After sign-in, resolves `admin_users` row (`is_active === true`). Non-admin users are rejected cleanly (`"Unauthorized — Staff or Owner access required"`) and signed out.
  - Automatically restricts sidebar & views based on `role` (`owner` vs `staff`).

#### B. Left Sidebar Navigation (Branched Structure)
Fixed left sidebar (`~250px` on desktop, slide-out drawer on mobile) styled in `#0c0c0c` with `1px solid #ffffff1a` right border, `UNCLE.B` mark + bandana emblem at top, and clear collapsible/grouped sections:

1. **Counter** *(Visible to BOTH `owner` and `staff`; default landing screen for `staff`)*
   - `Client Counter` (5-digit ID lookup, log spend/Gold, redeem offer, manual adjustment)
   - `Counter Log` (recent salon counter transactions)
2. **Editing** *(Owner only)*
   - `Site Text` (EN + AR copy editor for Arrival, The Code, Services, The Brotherhood)
   - `Gallery Photos` (upload, reorder, caption, show/hide, delete built-in & uploaded photos)
3. **Offers** *(Owner only)*
   - `Manage Offers` (create, edit, set Gold cost, reorder, activate/deactivate, delete)
4. **Analytics** *(Owner only — strictly ZERO PII)*
   - `Brotherhood Overview` (KPIs, Rank Breakdown, Top Offers, 14-day activity)
5. **Staff Controls** *(Owner only)*
   - `Team & Access` (add/remove/deactivate staff members, role overview)
   - `Audit History` (complete filterable ledger of all Gold additions, adjustments & redemptions by staff member, type, or 5-digit Client ID)
6. **System** *(Owner only)*
   - `System Controls` (Master kill-switches: Brotherhood Loyalty ON/OFF & Registration/Sign-In ON/OFF + live preview status)

#### C. Detailed Functionality per Dashboard View

1. **Counter Terminal (`Client Counter`)** — *Optimized for 10-second counter speed!*
   - Large auto-focused **5-Digit Client ID** search input (`placeholder="Enter 5-digit Client ID (e.g. 48291)"`, numeric keypad friendly, searches immediately on 5 digits or button click).
   - Quick-pick demo chips ONLY in Demo Mode so testers don't have to memorize IDs (e.g. `48291`, `73104`, `19562`).
   - Once found, displays a crisp **Member Summary Banner**: Outlaw Code Name, `#48291`, Outlaw Rank badge, **Available Gold**, and **Total Spent (EGP)**.
   - **Action Card 1 — Log Paid Visit (Add Gold)**:
     - Input: `Amount Paid (EGP)` → live preview `Adds +X Gold & +X EGP lifetime spend`.
     - Quick-tap EGP buttons (`+200`, `+350`, `+500`, `+800`) + free numeric entry.
     - Optional short note (e.g., `Fade + Beard`).
     - Primary hairline button: `ADD GOLD` → instant update + confirmation toast.
   - **Action Card 2 — Redeem Exclusive Offer**:
     - Lists all active offers with Gold cost & eligibility badge.
     - Eligible offers have a `REDEEM` button → opens a clean 1-step confirmation dialog (`Redeem "Free Beard Trim" for 600 Gold from DOC HOLLIDAY (#48291)?`) → executes `redeem_member_offer`, deducts Gold immediately, and adds audited record.
   - **Action Card 3 — Manual Adjustment (Collapsible/Secondary)**:
     - Positive or negative Gold delta + **mandatory reason note** (e.g., `Correction for double entry`) → executes `adjust_member_gold`.
   - **Member's Recent History**: Shows that customer's last 8 transactions right below so staff can immediately verify past visits or redemptions.

2. **Editing → Site Text**
   - Clean section tabs or stacked cards: `Arrival`, `The Code`, `Services (6)`, `The Brotherhood`.
   - Each field displays **English** and **Arabic (`dir="rtl"`)** inputs side-by-side.
   - `Save Section` button (persists to `site_content` + confirmation toast) and `Reset Section to Defaults` button.

3. **Editing → Gallery Photos**
   - Top **Upload New Photo** box: file picker (JPEG/PNG/WebP, max 5 MB), EN caption, AR caption, live thumbnail preview, `Upload to Gallery` button (uploads to Supabase Storage `gallery` bucket or compressed data URL in Demo Mode).
   - Ordered visual grid of all gallery items (both built-in 16 and uploaded):
     - Thumbnail, badge (`Built-in` vs `Uploaded`), editable EN/AR caption.
     - Controls: `← Move Earlier`, `Move Later →`, `Hide / Show` toggle, and `Remove` button (with confirmation; for built-in photos, removing hides/marks deleted cleanly; for uploaded photos, deletes DB row + Storage object).

4. **Offers → Manage Offers**
   - Clean list/table of all offers + `+ New Offer` button (opens slide-over or inline form).
   - Fields: `Title (EN)`, `Title (AR)`, `Description (EN)`, `Description (AR)`, `Gold Cost`, `Sort Order`, `Active` toggle.
   - Actions: Edit, Toggle Active/Paused, Delete (with confirmation; historical redemptions remain intact in `gold_transactions` via `offer_title_snapshot`).

5. **Analytics → Brotherhood Overview (ZERO PII)**
   - 5 clean hairline KPI cards:
     - `Total Brotherhood Members` (+ new in last 30d)
     - `Total Spent Logged (EGP)`
     - `Total Gold Issued`
     - `Total Gold Redeemed` (`X redemptions`)
     - `Outstanding Gold Balance`
   - **Outlaw Rank Breakdown**: Horizontal bar chart (pure CSS/SVG) showing member counts & percentages across `Prospect`, `Outlaw`, `Desperado`, `Legend`.
   - **Top Redeemed Offers**: Ranked table (`Offer Name`, `Gold Cost`, `Redemptions`, `Total Gold Spent`).
   - **14-Day Activity Chart**: Crisp minimal SVG bar chart (EGP logged / visits & redemptions per day) in Uncle B's `--chalk` and `--accent` palette.
   - **Zero-PII Guarantee**: Double-check that no email, phone, address, or real name appears anywhere on this screen.

6. **Staff Controls → Team & Access + Audit History**
   - **Team & Access**:
     - List of all `admin_users` showing Display Name, Email, Role (`Owner` / `Staff`), Status (`Active` / `Disabled`), and Actions (`Disable/Enable`, `Remove` — cannot remove the last active Owner!).
     - `+ Add Staff Member` form: Display Name, Email, Role (`Staff` default, optional `Owner`), and Password (used when Edge Function / Supabase Auth invite is configured, or creates the active staff record directly in Demo Mode with clear guidance if Edge Function isn't deployed yet).
   - **Audit History**:
     - Full searchable & filterable audit table across all counter activity:
       - Filters: Search by 5-digit Client ID, filter by Type (`All` / `Earn` / `Redeem` / `Adjustment`), filter by Staff Member.
       - Columns: `Date & Time`, `Client ID`, `Outlaw Code Name`, `Type`, `Gold Δ`, `EGP`, `Offer / Note`, `Performed By`.

7. **System Controls (Kill-Switches)**
   - Two large, unmistakable toggle cards with live status badges (`ACTIVE` in chalk vs `COMING SOON` in crimson):
     1. **Brotherhood Loyalty System** (`loyalty_enabled`): Explains clearly that turning OFF hides the header bandana button and shows *"Coming Soon"* on `/register/` and `/profile/`, while leaving the main barbershop site and `/gallery/` completely intact.
     2. **Member Registration & Sign-In** (`registration_enabled`): Explains clearly that turning OFF shows *"Coming Soon"* on `/register/` while already-signed-in members can still view their Brotherhood Card on `/profile/`.
   - Changes take effect immediately on the public site & customer pages.

---

## 8. Recommended File Structure inside `v4/`

```text
v4/
├── .env.example
├── astro.config.mjs                     # Add @astrojs/react integration; keep PWA safe for dynamic routes
├── art/
│   ├── bandana-emblem.png               # Already present — source white-on-black bandana emblem
│   └── bandana.mjs                      # Sharp script generating transparent public/media/bandana-emblem.{webp,png}
├── public/
│   └── media/
│       ├── bandana-emblem.png           # Generated transparent PNG
│       └── bandana-emblem.webp          # Generated transparent WebP
├── supabase/
│   ├── schema.sql                       # Complete tables, constraints, triggers, RPCs, RLS, Storage, seed data
│   ├── README.md                        # Step-by-step Supabase + OAuth + Production Auth Lock-down guide
│   └── functions/
│       └── manage-staff/
│           └── index.ts                 # Optional Edge Function for owner-initiated Supabase Auth staff creation/removal
└── src/
    ├── layouts/
    │   └── BrotherhoodLayout.astro      # Shared dark neo-Western layout for /register & /profile (EN/AR)
    ├── styles/
    │   ├── brotherhood.css              # Shared styling for /register, /profile, Digital Card, Coming Soon states
    │   └── admin.css                    # Uncle B editorial styling for /ub-admin sidebar, counter, CMS, analytics
    ├── lib/
    │   ├── types.ts
    │   ├── ranks.ts
    │   ├── defaults.ts
    │   ├── i18n.ts                      # Clean EN/AR dictionary for /register, /profile, header, Coming Soon states
    │   ├── supabase.ts
    │   ├── backend.ts
    │   ├── hydratePublic.ts             # Client-side hydration for header auth button, live text CMS, live gallery, kill-switches
    │   └── adapters/
    │       ├── supabaseAdapter.ts
    │       └── demoAdapter.ts
    ├── components/
    │   ├── brotherhood/
    │   │   ├── ComingSoon.tsx
    │   │   ├── RegisterFlow.tsx
    │   │   └── MemberProfile.tsx
    │   └── admin/
    │       ├── AdminApp.tsx             # Sidebar shell, Auth Gate, Testing Mode Role Switcher
    │       ├── AdminLogin.tsx           # Production Email + Password Supabase Auth login
    │       ├── CounterPanel.tsx         # 5-digit Client ID lookup, Add Gold, Redeem Offer, Manual Adjust
    │       ├── EditingTextPanel.tsx     # EN + AR live site text editor
    │       ├── EditingGalleryPanel.tsx  # Gallery upload, reorder, caption, hide/delete
    │       ├── OffersPanel.tsx          # CRUD for Brotherhood offers
    │       ├── AnalyticsPanel.tsx       # Strictly zero-PII KPIs, Rank chart, Top offers, 14d activity SVG
    │       ├── StaffPanel.tsx           # Add/deactivate/remove staff + filterable Audit History
    │       └── SystemControlsPanel.tsx  # Loyalty & Registration ON/OFF kill-switches
    └── pages/
        ├── [...path].astro              # Existing public site + bandana header entry + data-cms-key hooks + hydratePublic
        ├── register.astro               # EN /register/
        ├── ar/
        │   ├── register.astro           # AR /ar/register/
        │   └── profile.astro            # AR /ar/profile/
        ├── profile.astro                # EN /profile/
        └── ub-admin/
            └── index.astro              # /ub-admin/
```

---

## 9. Implementation Order & Verification Checklist

Execute in this order so every dependency builds cleanly on the previous layer:
1. **Asset & Config Prep**: Generate transparent `public/media/bandana-emblem.{webp,png}` via `art/bandana.mjs`; enable `@astrojs/react` in `astro.config.mjs`; create `.env.example`.
2. **Supabase Backend**: Write `supabase/schema.sql`, `supabase/functions/manage-staff/index.ts`, and `supabase/README.md`. Double-check SQL syntax, RLS completeness, trigger protection on `profiles`, and zero-PII compliance.
3. **Data Layer**: Build `src/lib/{types,ranks,defaults,i18n,supabase,backend}.ts` + `supabaseAdapter.ts` + `demoAdapter.ts`.
4. **Public Site Integration**: Add `.outlaw-entry` bandana button in `src/pages/[...path].astro` (desktop header + mobile `#menu` + `#perks` modal), add `data-cms-key` attributes, and wire `src/lib/hydratePublic.ts` for live text, live gallery + lightbox rebinding, auth label state, and kill-switches.
5. **Customer Pages (EN + AR)**: Build `BrotherhoodLayout.astro`, `brotherhood.css`, `ComingSoon.tsx`, `RegisterFlow.tsx`, `MemberProfile.tsx`, and the 4 Astro routes (`/register/`, `/ar/register/`, `/profile/`, `/ar/profile/`).
6. **`/ub-admin/` Dashboard**: Build `admin.css` and all modular admin panels (`AdminApp`, `AdminLogin`, `CounterPanel`, `EditingTextPanel`, `EditingGalleryPanel`, `OffersPanel`, `AnalyticsPanel`, `StaffPanel`, `SystemControlsPanel`) + `/ub-admin/index.astro`.
7. **Verification (Mandatory Before Finishing)**:
   - Run `npm run build` — must succeed with **zero TypeScript or Astro errors**.
   - Run existing `npm test` (`tests/public.cjs` & `tests/services.cjs`) against the preview server — **must pass 100%** (specifically verifying header constraints, `#arrival` text, and zero console/HTTP errors).
   - Write and run a new Playwright verification script `tests/brotherhood.cjs` testing in Demo Mode (desktop `1440x900` + mobile `390x844`):
     1. Bandana header button renders cleanly with transparent emblem and links to `/register/` (and `/ar/register/` on Arabic).
     2. Complete customer flow: `/register/` → OAuth click → pick Outlaw Code Name → receives unique 5-digit Client ID → lands on `/profile/` showing Digital Card, Rank, `0 Gold`, `0 EGP`, offers, and editable Code Name.
     3. Complete `/ub-admin/` Counter flow (both `Owner View` and `Staff View` via testing switcher): look up newly created 5-digit ID → log `1,500 EGP` visit → verify member's `/profile/` updates to `1,500 Gold`, `1,500 EGP`, and rank promotes to `OUTLAW` → redeem a `600 Gold` offer at counter → verify balance becomes `900 Gold`, Lifetime Spent stays `1,500 EGP`, and both transactions appear in member history and Staff Audit Log.
     4. Verify `Staff View` hides Editing, Offers, Analytics, Staff Controls, and System Controls — showing only Counter & Counter Log.
     5. Editing flow: update a Site Text field and hide/add a Gallery item in `/ub-admin/` → confirm live update appears on `/` and `/gallery/` without rebuild.
     6. Kill-switch flow: toggle `registration_enabled = false` → `/register/` shows **"Coming Soon"** while logged-in member can still open `/profile/`; toggle `loyalty_enabled = false` → header bandana button hides and `/profile/` shows **"Coming Soon"** while `/` and `/gallery/` stay normal.
     7. Verify zero console errors, zero uncaught page errors, zero broken images, and clean RTL layout on `/ar/register/` and `/ar/profile/`.
