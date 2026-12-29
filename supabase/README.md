# UNCLE.B Brotherhood

## Local preview

Use Node 24. Run `npm ci`, `npm run build` and `npm run preview -- --host 127.0.0.1`. Open the printed origin. Use the same host and port in each tab. The default test origin is http://127.0.0.1:4321/.

- Open `/register/` or `/ar/register/`. Each demo provider has a separate local identity. Use the sample card for member 48291 or pick a new alias. The demo never contacts a real OAuth provider.
- Open `/ub-admin/` in another tab. Select Staff View, enter the member ID and add 1,500 EGP. Redeem the 600 Gold beard trim. The member now has 900 Gold, 1,500 EGP lifetime spend and Outlaw rank. Switch to Owner View to inspect the audit and edit the site.
- Reset demo data clears the sample state for this browser origin only. Browser data is editable. Use synthetic accounts only. The local adapter compresses uploads to WebP and is limited by browser storage quota.
- With both credentials empty, the demo runs on localhost and loopback, or on an explicitly designated demo build with `PUBLIC_DEMO_MODE=true`. Never enable that setting on the live site. Set `PUBLIC_ADMIN_BYPASS_AUTH=false` to test the demo sign-in screen with `owner@uncleb.co` or `karim@uncleb.co` and `demo-only`. No demo passwords are stored.
- A missing key in a partially configured build, or both keys missing on a normal public host, leaves the static site online with membership unavailable. A backend error never switches to sample data. Both real credentials always require authenticated dashboard access, even if the preview flag is true.

## Prepare a Supabase project

These steps affect the selected remote project. Local builds and tests do not apply them.

1. Review existing tables, permissions and policies and take a backup before installing on a populated project. Run the entire [schema.sql](schema.sql) in the Supabase SQL Editor as the database owner. It creates seven application tables, the gallery bucket, access rules, RPCs, 16 gallery entries and four offers. Re-running preserves edits. Use explicit migrations for later schema changes. Keep `ub_private` outside exposed schemas. The public wrappers run with caller privileges and the private implementations verify identity and role. See [Supabase database functions](https://supabase.com/docs/guides/database/functions).
2. In Authentication → Providers, configure Google, Apple and Facebook with provider credentials. Use the callback shown by Supabase in each provider's console, normally `https://<project-ref>.supabase.co/auth/v1/callback`. Keep password authentication for staff. Disable public email/password signup where the provider settings allow it without disabling new OAuth users. The member UI only offers the three social providers.
3. Set the production Site URL to `https://uncleb.co`. In the [redirect allow list](https://supabase.com/docs/guides/auth/redirect-urls), register each exact return path including its trailing slash.

   - `http://localhost:4321/register/`
   - `http://localhost:4321/ar/register/`
   - `http://127.0.0.1:4321/register/`
   - `http://127.0.0.1:4321/ar/register/`
   - `https://uncleb.co/register/`
   - `https://uncleb.co/ar/register/`

4. Create a confirmed email/password account for the owner in Authentication → Users. Substitute its Auth UUID below, then run this once in the SQL Editor. Only link verified team accounts.

```sql
insert into public.admin_users(auth_user_id,email,display_name,role)
select id,email,'Uncle B','owner' from auth.users
where id = '<owner-auth-uuid>'::uuid and email_confirmed_at is not null;
```

5. Copy [.env.example](../.env.example) to an ignored local file named `.env.supabase.local`. Set `PUBLIC_SUPABASE_URL` to the project API URL and `PUBLIC_SUPABASE_ANON_KEY` to the publishable key. Set both demo flags to false. Run `npm run dev:supabase` to opt into that project locally. Configure the same four values in the production build environment and rebuild when they change. Never place a database password, provider secret or service role key in a public variable.
6. To provision staff manually, create or invite the account in Authentication, confirm it, then repeat the SQL above using the staff UUID, staff display label and role `'staff'`. Alternatively, deploy [manage-staff](functions/manage-staff/index.ts) through the Supabase Edge Functions dashboard or with `supabase functions deploy manage-staff --project-ref <project-ref>` from an authenticated CLI. Keep [user JWT verification](https://supabase.com/docs/guides/functions/auth) enabled. The function uses the hosted runtime's server-only credentials, rechecks the owner's access and accepts an initial password of at least 12 characters. Team & Access removes dashboard access while preserving audit attribution. Remove an unused Auth login separately in the Auth console if appropriate.
7. Confirm public reads work with the publishable key and only owners can change settings, gallery, offers or team access. Check the Realtime publication includes site_settings, site_content, gallery_items and offers. Public pages refresh on focus and periodically as a fallback. Member balances refresh on focus and every 12 seconds while visible. No client subscribes to the private ledger.

## Operational rules

- **Gallery Photos** and **Site Text** hold edits in the open tab until **Save changes** is clicked. Discard clears the current editor's draft. Choosing photos creates local previews. A save uploads new files, publishes the gallery in a single `save_gallery` transaction and then removes unused files. If a second owner saved first, review the newer gallery before reapplying the edits. Projects installed before this change need the updated schema before using the new gallery editor.
- **Manage Offers** lets owners preview, replace or remove an optional JPEG, PNG or WebP up to 5 MB. **Save offer** publishes the change. The updated schema adds `offers.photo_path`. Uploaded offer photos live under `offers/<offer-id>/` in the public gallery bucket and do not appear in the gallery catalog. Pausing an offer leaves the file in place. Replacement or deletion removes the old file after the database update succeeds.
- Lifetime EGP increases with paid visits. Gold issued includes positive adjustments. Gold redeemed counts offer redemptions only. The chart groups activity by Cairo date. A correction changes Gold only.
- The five-digit number supports lookup. Staff should check the displayed card and alias before redeeming. One UUID identifies one confirmed action. Retry the identical action after a timeout. Check history before entering a separate correction.
- Turning registration off stops enrollment in the app and blocks new profile creation in the database. Existing members keep access. The loyalty switch also suspends counter writes. These controls do not disable the external Auth providers themselves.
- Keep customer contact details in neither aliases nor notes. Supabase Auth processes provider identities separately. The app checks for obvious contact patterns but cannot recognize every real name or address. Use service labels and concise correction reasons. Staff email belongs only in team management. Account deletion removes the profile and clears the ID, alias and note on its transactions. A separate ledger reference and monetary history remain. The gallery bucket is public. Hiding removes a photo from navigation, while previously shared public file URLs can still work. Removing an upload deletes its object. Built-in images remain part of the static distribution.
- Browser tests use the local demo only. Run `npm run check`, `npm run build` and `npm run test:db`. With the production preview running, run `npm test` and `npm run test:brotherhood` in separate terminals or in sequence. Set `PREVIEW_URL` to override the origin, including a trailing slash. Playwright uses installed Microsoft Edge.
- The database tests run PostgreSQL in PGlite with minimal Auth and Storage fixtures. It serializes commands on one connection. Before a live launch, test two independent clients concurrently redeeming the last available reward, real provider callbacks, owner creation and removal, Storage uploads, staff provisioning and Realtime across devices on a staging project.
- Run `npm run test:config` for isolated builds that check missing configuration, simulated Auth failures and demo sign-in. Run `npm run test:staff` to exercise the Edge handler with the installed Supabase client and a local fake transport, including the rollback after an access record fails to save.
- With the demo preview running, `npm run test:race` checks two browser tabs confirming the same reward against a balance that covers only one redemption.
