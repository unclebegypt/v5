// Real PostgreSQL engine. Minimal Auth and Storage contracts stand in for hosted services.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const sql = readFileSync("supabase/schema.sql", "utf8");
const run = (q) => db.exec(q);
const val = async (q) => Object.values((await db.query(q)).rows[0])[0];
const id = (n) => "10000000-0000-4000-8000-" + String(n).padStart(12, "0");
const login = (n) =>
  run("reset role; set role authenticated; set app.uid='" + id(n) + "'");
const fail = (q, re) => assert.rejects(run(q), re);
try {
  await run(`create role anon; create role authenticated;
create schema auth;create schema storage;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid stable language sql as $$ select nullif(current_setting('app.uid',true),'')::uuid $$;
grant usage on schema auth,storage to authenticated,anon;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(bucket_id text);
alter table storage.objects enable row level security;
grant all on storage.objects to authenticated,anon;
`);
  await run(sql);
  await run(sql);
  assert.equal(await val("select count(*) from gallery_items"), 16);
  await run(`insert into auth.users values ${[1, 2, 3, 4].map((i) => "('" + id(i) + "')").join(",")};
insert into admin_users(auth_user_id,email,display_name,role) values
('${id(1)}','owner@example.test','Owner','owner'),('${id(2)}','staff@example.test','Counter','staff');
set role anon;`);
  await fail("select public.get_brotherhood_analytics()", /permission denied/);
  await fail("select * from public.profiles", /permission denied/);
  await login(3);
  const client = await val(
    "select client_id from public.create_member_profile('SILVER')",
  );
  assert.match(client, /^[1-9]\d{4}$/);
  assert.equal(
    await val("select client_id from public.create_member_profile('AGAIN')"),
    client,
  );
  await fail("update profiles set gold_balance=99", /permission denied/);
  await fail("update profiles set lifetime_spent_egp=99", /permission denied/);
  await fail("update profiles set client_id='99999'", /permission denied/);
  await fail(
    "update profiles set code_name='a@example.com'",
    /check constraint/,
  );
  await run("update profiles set code_name='RED'");
  await fail(
    "insert into storage.objects values('gallery')",
    /row-level security/,
  );
  await fail(
    "select * from public.lookup_member('" + client + "')",
    /STAFF_REQUIRED/,
  );
  const earn = (n, amt = 1500) =>
    `select * from public.record_member_spend('${client}',${amt},'${id(n)}')`;
  await fail(earn(10), /STAFF_REQUIRED/);
  await login(2);
  assert.equal(await val("select count(*) from profiles"), 0);
  await fail("select public.get_brotherhood_analytics()", /OWNER_REQUIRED/);
  await fail("select public.save_gallery('[]','[]')", /OWNER_REQUIRED/);
  await fail(
    "insert into offers(title_en,title_ar,gold_cost) values ('x','y',3)",
    /row-level security/,
  );
  await run(earn(10));
  await run(earn(10));
  await fail(earn(10, 200), /REQUEST_CONFLICT/);
  const offer = await val("select id from offers where gold_cost=600");
  const redeem = (n) =>
    `select * from public.redeem_member_offer('${client}','${offer}','${id(n)}')`;
  await run(redeem(11));
  await run(redeem(11));
  const summary = () => val(`select lookup_member('${client}')`);
  let s = await summary();
  assert.equal(s.profile.gold_balance, 900);
  assert.equal(s.profile.lifetime_spent_egp, 1500);
  assert.equal(s.history.length, 2);
  await fail(
    `select adjust_member_gold('${client}',-99,'${id(12)}',' ')`,
    /REASON_REQUIRED/,
  );
  const results = await Promise.allSettled([run(redeem(13)), run(redeem(14))]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal((await summary()).profile.gold_balance, 300);
  await run(
    `select adjust_member_gold('${client}',-100,'${id(15)}','Correction')`,
  );
  await fail("delete from gold_transactions", /permission denied/);
  assert.equal(await val("select count(*) from counter_log()"), 4);
  await login(1);
  await fail("delete from admin_users where role='owner'", /LAST_ACTIVE_OWNER/);
  await fail(
    "update admin_users set is_active=false where role='owner'",
    /LAST_ACTIVE_OWNER/,
  );
  await run(
    "insert into storage.objects values('gallery');select move_gallery((select id from gallery_items where builtin_index=2),1)",
  );
  await fail(
    "update offers set photo_path='gallery-photo.png'",
    /check constraint/,
  );
  await run(
    "update offers set photo_path='offers/' || id || '/' || gen_random_uuid() || '.webp'",
  );
  assert.equal(
    await val("select count(*) from offers where photo_path is not null"),
    4,
  );
  const catalog = () =>
    val("select jsonb_agg(g order by sort_order) from gallery_items g");
  const original = await catalog();
  const saveGallery = (before, after) =>
    db.query("select public.save_gallery($1::jsonb,$2::jsonb)", [
      JSON.stringify(before),
      JSON.stringify(after),
    ]);
  const edited = original.slice(1);
  edited[0] = { ...edited[0], caption_en: "New caption", is_visible: false };
  edited.unshift({
    id: id(650),
    storage_path: "test.webp",
    public_url: "https://example.test/test.webp",
    source_type: "uploaded",
    caption_en: "New photo",
    caption_ar: "صورة",
    sort_order: 0,
    is_visible: true,
  });
  await assert.rejects(
    saveGallery(original, [{ ...edited[0], public_url: null }]),
    /not-null/,
  );
  assert.deepEqual(await catalog(), original);
  await saveGallery(original, edited);
  const saved = await catalog();
  assert.equal(saved.length, 16);
  assert.equal(saved[0].id, id(650));
  assert.equal(saved[1].caption_en, "New caption");
  assert.equal(saved[1].is_visible, false);
  await assert.rejects(saveGallery(original, []), /changed elsewhere/);
  assert.deepEqual(await catalog(), saved);
  await saveGallery(saved, []);
  assert.equal(await catalog(), null);
  await run(
    "update site_settings set registration_enabled=false; update admin_users set is_active=false where role='staff'",
  );
  await login(2);
  await fail(earn(16), /STAFF_REQUIRED/);
  await login(4);
  await fail("select create_member_profile('NEW')", /REGISTRATION_DISABLED/);
  assert.equal(await val("select count(*) from gold_transactions"), 0);
  await login(1);
  await run("update site_settings set loyalty_enabled=false");
  await fail(earn(17), /LOYALTY_DISABLED/);
  await run(
    "delete from offers where gold_cost=600; reset role; delete from auth.users where id='" +
      id(3) +
      "'",
  );
  await login(1);
  const stats = await val("select get_brotherhood_analytics()");
  assert.equal(stats.total_members, 0);
  assert.equal(stats.total_egp_spent, 1500);
  assert.equal(stats.total_gold_redeemed, 1200);
  assert.equal(stats.top_offers[0].redemptions_count, 2);
  assert.equal(stats.daily_activity_14d.length, 14);
  assert.equal(
    await val(
      "select count(*) from gold_transactions where client_id is null and member_code_name_snapshot is null and note=''",
    ),
    4,
  );
  console.log(
    "Database passed: repeat install, access roles, owner lock, storage, retries, overdraft, controls, analytics and account closure",
  );
} finally {
  await db.close();
}
