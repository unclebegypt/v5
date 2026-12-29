import { createClient } from "@supabase/supabase-js";
import type { Backend, AdminUser, GoldTransaction, Offer } from "../types";
import { url, key } from "../supabase";

// Separate storage keys let a counter operator and a customer share one device.
const adminPage = location.pathname.startsWith("/ub-admin/");
const db = createClient(url, key, {
  auth: {
    storageKey: adminPage ? "ub-admin" : "ub-member",
    detectSessionInUrl: !adminPage,
    flowType: "pkce",
  },
});
function unwrap<
  T extends { data?: unknown; error: { message: string } | null },
>(r: T): NonNullable<T["data"]> {
  if (r.error) throw Error(r.error.message);
  return r.data as NonNullable<T["data"]>;
}
async function authId() {
  const { session } = unwrap(await db.auth.getSession());
  return session?.user.id;
}
async function admin() {
  const id = await authId();
  if (!id) return null;
  const user = unwrap(
    await db
      .from("admin_users")
      .select("id,email,role,display_name,is_active")
      .eq("auth_user_id", id)
      .maybeSingle(),
  ) as AdminUser | null;
  if (!user?.is_active) {
    await db.auth.signOut({ scope: "local" });
    throw Error("Unauthorized — Staff or Owner access required");
  }
  return user;
}
async function transactions(member?: string) {
  const rows: GoldTransaction[] = [];
  const chunk = 500;
  while (true) {
    let query = db
      .from("gold_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id");
    if (member) query = query.eq("member_id", member);
    const data = unwrap(
      await query.range(rows.length, rows.length + chunk - 1),
    );
    rows.push(...data);
    if (data.length < chunk) return rows;
  }
}
async function removeOfferPhoto(path: string) {
  const { error } = await db.storage.from("gallery").remove([path]);
  if (error)
    return "Offer updated. The previous photo still needs cleanup in Storage.";
}
export const supabaseAdapter: Backend = {
  watch(refresh) {
    const channel = db.channel("site-changes");
    for (const table of [
      "site_settings",
      "site_content",
      "gallery_items",
      "offers",
    ])
      channel.on(
        "postgres_changes",
        { schema: "public", event: "*", table },
        refresh,
      );
    channel.subscribe();
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" || event === "SIGNED_IN")
        setTimeout(refresh, 0);
    });
    const timer = setInterval(
      () => {
        if (!document.hidden) refresh();
      },
      adminPage
        ? 30000
        : location.pathname.includes("profile/")
          ? 12000
          : 60000,
    );
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      subscription.unsubscribe();
      void db.removeChannel(channel);
      window.removeEventListener("focus", refresh);
    };
  },
  async settings() {
    return unwrap(
      await db
        .from("site_settings")
        .select("loyalty_enabled,registration_enabled")
        .eq("id", 1)
        .single(),
    );
  },
  async session() {
    const id = await authId();
    return {
      authenticated: !!id,
      profile: id
        ? unwrap(
            await db
              .from("profiles")
              .select(
                "client_id,code_name,gold_balance,lifetime_spent_egp,created_at",
              )
              .eq("id", id)
              .maybeSingle(),
          )
        : null,
    };
  },
  async login(provider) {
    if (provider === "existing") throw Error("Demo only");
    const s = await this.settings();
    if (!s.registration_enabled || !s.loyalty_enabled)
      throw Error("Registration paused");
    unwrap(
      await db.auth.signInWithOAuth({
        provider,
        options: { redirectTo: location.origin + location.pathname },
      }),
    );
  },
  async logout() {
    unwrap(await db.auth.signOut({ scope: "local" }));
  },
  async createMemberProfile(name) {
    return unwrap(
      await db.rpc("create_member_profile", { p_code_name: name.trim() }),
    );
  },
  async rename(name) {
    unwrap(
      await db
        .from("profiles")
        .update({ code_name: name.trim() })
        .eq("id", (await authId())!)
        .select("client_id")
        .single(),
    );
  },
  async history() {
    const id = await authId();
    return id ? transactions(id) : [];
  },
  admin,
  async signIn(email, password) {
    unwrap(await db.auth.signInWithPassword({ email, password }));
    await admin();
  },
  async signOut() {
    await this.logout();
  },
  preview() {
    throw Error("Demo only");
  },
  reset() {
    throw Error("Demo only");
  },
  async lookup(id) {
    return unwrap(await db.rpc("lookup_member", { p_client_id: id }));
  },
  async post(r) {
    const args = {
      p_client_id: r.client_id,
      p_request_id: r.request_id,
      p_note: r.note,
    };
    if (r.type === "earn")
      unwrap(
        await db.rpc("record_member_spend", {
          ...args,
          p_egp_amount: r.amount,
        }),
      );
    else if (r.type === "adjustment")
      unwrap(
        await db.rpc("adjust_member_gold", { ...args, p_gold_delta: r.amount }),
      );
    else
      unwrap(
        await db.rpc("redeem_member_offer", {
          ...args,
          p_offer_id: r.offer_id,
        }),
      );
  },
  async log(full) {
    return full ? transactions() : unwrap(await db.rpc("counter_log"));
  },
  async analytics() {
    return unwrap(await db.rpc("get_brotherhood_analytics"));
  },
  async offers() {
    const rows: Offer[] = unwrap(
      await db.from("offers").select("*").order("sort_order").order("id"),
    );
    return rows.map((o) => ({
      ...o,
      photo_url: o.photo_path
        ? db.storage.from("gallery").getPublicUrl(o.photo_path).data.publicUrl
        : null,
    }));
  },
  async saveOffer(
    { photo_url: _preview, photo_path, updated_at, ...o },
    photo,
  ) {
    const bucket = db.storage.from("gallery");
    const next = photo
      ? `offers/${o.id}/${crypto.randomUUID()}.${photo.type.split("/")[1]}`
      : photo === null
        ? null
        : photo_path;
    if (photo && next)
      unwrap(await bucket.upload(next, photo, { contentType: photo.type }));
    const row = { ...o, photo_path: next };
    // A stale editor must never reinstate a file that another owner removed.
    const write = updated_at
      ? db
          .from("offers")
          .update(row)
          .eq("id", o.id)
          .eq("updated_at", updated_at)
      : db.from("offers").insert(row);
    const { data, error } = await write.select("id").maybeSingle();
    if (error || !data) {
      // A network failure may follow a commit. Only undo confirmed rejections.
      if (photo && next && (!error || error.code)) await bucket.remove([next]);
      throw Error(
        error?.message ??
          "Offer changed elsewhere. Reopen it to review the latest version.",
      );
    }
    if (photo_path && photo_path !== next) return removeOfferPhoto(photo_path);
  },
  async removeOffer(id) {
    const row = unwrap(
      await db
        .from("offers")
        .delete()
        .eq("id", id)
        .select("photo_path")
        .single(),
    );
    if (row.photo_path) return removeOfferPhoto(row.photo_path);
  },
  async content() {
    return unwrap(
      await db.from("site_content").select("key,section,value_en,value_ar"),
    );
  },
  async saveContent(items) {
    unwrap(await db.from("site_content").upsert(items));
  },
  async gallery() {
    return unwrap(
      await db
        .from("gallery_items")
        .select("*")
        .order("sort_order")
        .order("created_at"),
    );
  },
  async saveGallery(original, draft) {
    const bucket = db.storage.from("gallery");
    const added: string[] = [];
    const photos = [];
    const removed = original.flatMap((g) =>
      g.storage_path && !draft.some((item) => item.id === g.id)
        ? [g.storage_path]
        : [],
    );
    // Prepare uploads first. Only the catalog transaction makes them visible.
    try {
      for (const { file, ...photo } of draft) {
        if (file) {
          const path = crypto.randomUUID() + "." + file.type.split("/")[1];
          unwrap(await bucket.upload(path, file, { contentType: file.type }));
          added.push(path);
          photo.storage_path = path;
          photo.public_url = bucket.getPublicUrl(path).data.publicUrl;
        }
        photos.push(photo);
      }
    } catch (error) {
      if (added.length) await bucket.remove(added);
      throw error;
    }
    const { error } = await db.rpc("save_gallery", {
      p_original: original,
      p_items: photos,
    });
    if (error) {
      // A lost response can follow a committed transaction. Only clean up
      // new objects on a confirmed database rejection.
      if (added.length && error.code) await bucket.remove(added);
      throw Error(error.message);
    }
    if (removed.length) {
      const result = await bucket.remove(removed);
      if (result.error)
        return "Gallery saved. Some removed files still need cleanup in Storage.";
    }
  },
  async team() {
    return unwrap(
      await db
        .from("admin_users")
        .select("id,email,display_name,role,is_active")
        .order("created_at"),
    );
  },
  async addStaff(account, password) {
    const { error } = await db.functions.invoke("manage-staff", {
      body: { ...account, password },
    });
    if (error)
      throw Error(
        "Cannot create staff. Verify the email, password and manage-staff deployment. See supabase/README.md for manual setup.",
      );
  },
  async changeStaff(user, remove) {
    const table = db.from("admin_users");
    unwrap(
      await (
        remove ? table.delete() : table.update({ is_active: user.is_active })
      )
        .eq("id", user.id)
        .select("id")
        .single(),
    );
  },
  async setSettings(settings) {
    unwrap(
      await db
        .from("site_settings")
        .update(settings)
        .eq("id", 1)
        .select("id")
        .single(),
    );
  },
};
