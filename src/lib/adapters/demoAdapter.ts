import {
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_OFFERS,
  DEFAULT_SITE_CONTENT,
} from "../defaults";
import { getOutlawRank } from "../ranks";
import { safeText, validAlias } from "../i18n";
import { isAdminBypassEnabled } from "../supabase";
import type {
  AdminUser,
  AnalyticsSummary,
  Backend,
  Content,
  CounterRequest,
  GalleryItem,
  GoldTransaction,
  MemberProfile,
  Offer,
  SiteSettings,
} from "../types";

const key = "uncleb_v4_demo_v1";
const adminKey = key + "_role";
const uuid = () => crypto.randomUUID();
const ago = (days: number) =>
  new Date(Date.now() - 86400000 * days).toISOString();
type State = {
  members: MemberProfile[];
  team: AdminUser[];
  transactions: GoldTransaction[];
  settings: SiteSettings;
  content: Content[];
  gallery: GalleryItem[];
  offers: Offer[];
  account: string;
  links: Record<string, string>;
};
function seed(): State {
  const members = ["48291", "73104", "19562", "60418", "82935", "31740"].map(
    (client_id, i) => ({
      client_id,
      code_name: [
        "DOC HOLLIDAY",
        "EL SHERIF",
        "IRON HAND",
        "THE BARON",
        "SILVER SPUR",
        "GHOST RIDER",
      ][i],
      gold_balance: 0,
      lifetime_spent_egp: 0,
      created_at: ago([40, 36, 17, 60, 25, 6][i]),
    }),
  );
  const team: AdminUser[] = [
    "Uncle B",
    "Karim — Front Desk",
    "Youssef — Counter",
  ].map((display_name, i) => ({
    id: uuid(),
    email: ["owner", "karim", "youssef"][i] + "@uncleb.co",
    display_name,
    role: i ? "staff" : "owner",
    is_active: true,
  }));
  const db: State = {
    members,
    team,
    transactions: [],
    settings: { loyalty_enabled: true, registration_enabled: true },
    content: DEFAULT_SITE_CONTENT,
    gallery: DEFAULT_GALLERY_ITEMS,
    offers: DEFAULT_OFFERS,
    account: "",
    links: { existing: "48291" },
  };
  members.forEach((m, i) => {
    const spend = [3050, 850, 7200, 13100, 2400, 450][i];
    const actions: CounterRequest[] = [
      Math.floor(spend * 0.6),
      spend - Math.floor(spend * 0.6),
    ].map((amount) => ({
      client_id: m.client_id,
      type: "earn",
      amount,
      note: "Hair & Styling",
      request_id: uuid(),
    }));
    if (i % 2 === 0 || i === 3)
      actions.push({
        client_id: m.client_id,
        type: "redeem",
        offer_id: db.offers[i === 3 ? 3 : i % 3].id,
        note: "",
        request_id: uuid(),
      });
    actions.forEach((action, n) => {
      record(db, team[1 + ((n + i) % 2)], action);
      db.transactions[0].created_at = ago(13 - 2 * i - n);
    });
  });
  db.transactions.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return db;
}
function read(): State {
  const raw = localStorage.getItem(key);
  if (raw) return JSON.parse(raw);
  const db = seed();
  localStorage.setItem(key, JSON.stringify(db));
  return db;
}
function persist(db: State) {
  localStorage.setItem(key, JSON.stringify(db));
  window.dispatchEvent(new Event(key));
}
function actor(db: State) {
  const chosen = sessionStorage.getItem(adminKey);
  return (
    db.team.find(
      (a) =>
        a.is_active &&
        (chosen
          ? a.id === chosen
          : isAdminBypassEnabled() && a.role === "owner"),
    ) ?? null
  );
}
function update<T>(
  fn: (db: State) => T,
  access: "owner" | "staff" | "member" = "owner",
): Promise<T> {
  return navigator.locks.request(key, () => {
    const db = read(),
      a = actor(db);
    if (
      access !== "member" &&
      (!a || (access === "owner" && a.role !== "owner"))
    )
      throw Error("Unauthorized");
    const result = fn(db);
    persist(db);
    return result;
  });
}
function record(db: State, a: AdminUser, r: CounterRequest) {
  if (!db.settings.loyalty_enabled) throw Error("Loyalty is paused");
  const m = db.members.find((m) => m.client_id === r.client_id);
  if (!m) throw Error("Member not found");
  const previous = db.transactions.find((t) => t.request_id === r.request_id);
  if (previous) {
    if (
      previous.type !== r.type ||
      previous.client_id !== r.client_id ||
      previous.performed_by_id !== a.id ||
      previous.offer_id !== r.offer_id ||
      previous.note !== r.note ||
      (r.type !== "redeem" && previous.gold_delta !== r.amount)
    )
      throw Error("Request conflict");
    return;
  }
  const offer = db.offers.find((o) => o.id === r.offer_id && o.is_active);
  if (r.type === "redeem" && !offer) throw Error("Offer unavailable");
  if (r.type === "adjustment" && !r.note.trim()) throw Error("Enter a reason");
  if (!safeText(r.note) || r.note.length > 100)
    throw Error("Use a short service note without personal details.");
  const delta = offer ? -offer.gold_cost : (r.amount ?? 0),
    paid = r.type === "earn" ? delta : 0;
  if (
    !Number.isSafeInteger(delta) ||
    !delta ||
    paid < 0 ||
    Math.max(m.gold_balance + delta, m.lifetime_spent_egp + paid) > 2147483647
  )
    throw Error("Invalid amount");
  if (m.gold_balance + delta < 0) throw Error("Insufficient Gold");
  m.gold_balance += delta;
  m.lifetime_spent_egp += paid;
  db.transactions.unshift({
    id: uuid(),
    request_id: r.request_id,
    created_at: ago(0),
    type: r.type,
    client_id: m.client_id,
    member_code_name_snapshot: m.code_name,
    gold_delta: delta,
    egp_amount: paid,
    offer_id: offer?.id,
    offer_title_snapshot: offer?.title_en,
    offer_title_ar: offer?.title_ar,
    note: r.note,
    performed_by_name: a.display_name,
    performed_by_id: a.id,
  });
}
function analytics(db: State): AnalyticsSummary {
  const rows = db.transactions;
  const recent = (days: number) =>
    db.members.filter((m) => m.created_at >= ago(days)).length;
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Africa/Cairo" });
  const top = new Map<string, AnalyticsSummary["top_offers"][number]>();
  const stats: AnalyticsSummary = {
    total_members: db.members.length,
    new_members_7d: recent(7),
    new_members_30d: recent(30),
    active_members_30d: new Set(
      rows.filter((t) => t.created_at >= ago(30)).map((t) => t.client_id),
    ).size,
    total_egp_spent: 0,
    total_gold_issued: 0,
    total_gold_redeemed: 0,
    total_gold_outstanding: 0,
    total_redemptions: 0,
    rank_distribution: { prospect: 0, outlaw: 0, desperado: 0, legend: 0 },
    top_offers: [],
    daily_activity_14d: Array.from({ length: 14 }, (_, i) => ({
      day: day(ago(13 - i)),
      visits: 0,
      redemptions: 0,
      egp_logged: 0,
    })),
  };
  for (const m of db.members) {
    stats.rank_distribution[getOutlawRank(m.lifetime_spent_egp).key]++;
    stats.total_gold_outstanding += m.gold_balance;
  }
  for (const tx of rows) {
    const d = day(tx.created_at),
      point = stats.daily_activity_14d.find((p) => p.day === d);
    stats.total_egp_spent += tx.egp_amount;
    stats.total_gold_issued += Math.max(0, tx.gold_delta);
    if (tx.type === "earn" && point) {
      point.visits++;
      point.egp_logged += tx.egp_amount;
    }
    if (tx.type !== "redeem") continue;
    if (point) point.redemptions++;
    stats.total_redemptions++;
    stats.total_gold_redeemed -= tx.gold_delta;
    const id =
      tx.offer_id + ":" + tx.gold_delta + ":" + tx.offer_title_snapshot;
    const o = top.get(id) ?? {
      offer_id: tx.offer_id!,
      title_en: tx.offer_title_snapshot!,
      gold_cost: -tx.gold_delta,
      redemptions_count: 0,
      total_gold_spent: 0,
    };
    o.redemptions_count++;
    o.total_gold_spent -= tx.gold_delta;
    top.set(id, o);
  }
  stats.top_offers = [...top.values()]
    .sort((a, b) => b.redemptions_count - a.redemptions_count)
    .slice(0, 10);
  return stats;
}
async function compress(file: File) {
  const image = await createImageBitmap(file);
  const ratio = Math.min(1, 1080 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = image.width * ratio;
  canvas.height = image.height * ratio;
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL("image/webp", 0.76);
}
const member = (db: State) =>
  db.members.find((m) => m.client_id === db.links[db.account]);
const order = <T extends { sort_order: number }>(items: T[]) =>
  items.sort((a, b) => a.sort_order - b.sort_order);
function requireAdmin(db: State, owner = false) {
  const a = actor(db);
  if (!a || (owner && a.role !== "owner")) throw Error("Unauthorized");
  return a;
}
export const demoAdapter: Backend = {
  watch(refresh) {
    const sync = (e: StorageEvent) => {
      if (e.key === key) refresh();
    };
    window.addEventListener("storage", sync);
    window.addEventListener(key, refresh);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(key, refresh);
    };
  },
  async settings() {
    return read().settings;
  },
  async session() {
    const db = read();
    return { authenticated: !!db.account, profile: member(db) ?? null };
  },
  login: (provider) =>
    update((db) => {
      if (!db.settings.loyalty_enabled || !db.settings.registration_enabled)
        throw Error("Registration paused");
      db.account = provider;
    }, "member"),
  logout: () =>
    update((db) => {
      db.account = "";
    }, "member"),
  createMemberProfile: (name) =>
    update((db) => {
      if (
        !db.account ||
        !db.settings.loyalty_enabled ||
        !db.settings.registration_enabled ||
        !validAlias(name)
      )
        throw Error("Invalid enrollment");
      const existing = member(db);
      if (existing) return existing;
      if (db.members.length >= 90000) throw Error("No IDs available");
      let client_id: string;
      do {
        client_id = String(Math.floor(Math.random() * 90000) + 10000);
      } while (db.members.some((m) => m.client_id === client_id));
      const profile = {
        client_id,
        code_name: name.trim(),
        gold_balance: 0,
        lifetime_spent_egp: 0,
        created_at: ago(0),
      };
      db.members.push(profile);
      db.links[db.account] = client_id;
      return profile;
    }, "member"),
  rename: (name) =>
    update((db) => {
      if (!validAlias(name)) throw Error("Invalid name");
      member(db)!.code_name = name.trim();
    }, "member"),
  async history() {
    const db = read();
    return db.transactions.filter((t) => t.client_id === member(db)?.client_id);
  },
  async admin() {
    return actor(read());
  },
  async signIn(email, password) {
    const user = read().team.find((a) => a.is_active && a.email === email);
    if (!user || password !== "demo-only")
      throw Error("Use an active demo staff email and demo-only");
    sessionStorage.setItem(adminKey, user.id);
  },
  async signOut() {
    sessionStorage.removeItem(adminKey);
  },
  preview(role) {
    if (!isAdminBypassEnabled()) return;
    const a = read().team.find((a) => a.role === role && a.is_active);
    if (!a) throw Error("No active " + role);
    sessionStorage.setItem(adminKey, a.id);
  },
  reset() {
    sessionStorage.removeItem(adminKey);
    persist(seed());
  },
  async lookup(id) {
    const db = read();
    requireAdmin(db);
    const profile = db.members.find((m) => m.client_id === id);
    return profile
      ? {
          profile,
          history: db.transactions
            .filter((t) => t.client_id === id)
            .slice(0, 8),
        }
      : null;
  },
  post: (r) => update((db) => record(db, requireAdmin(db), r), "staff"),
  async log(full) {
    const db = read();
    requireAdmin(db, full);
    return full ? db.transactions : db.transactions.slice(0, 50);
  },
  async analytics() {
    const db = read();
    requireAdmin(db, true);
    return analytics(db);
  },
  async offers() {
    return order(read().offers);
  },
  async saveOffer(o, photo) {
    const photo_url = photo
      ? await compress(photo)
      : photo === null
        ? null
        : o.photo_url;
    await update((db) => {
      const existing = db.offers.find((x) => x.id === o.id);
      if (existing?.updated_at !== o.updated_at)
        throw Error(
          "Offer changed elsewhere. Reopen it to review the latest version.",
        );
      db.offers = [
        ...db.offers.filter((x) => x.id !== o.id),
        {
          ...o,
          photo_url,
          updated_at: new Date().toISOString(),
        },
      ];
    });
  },
  removeOffer: (id) =>
    update((db) => {
      db.offers = db.offers.filter((o) => o.id !== id);
    }),
  async content() {
    return read().content;
  },
  saveContent: (items) =>
    update((db) => {
      db.content = db.content.map(
        (c) => items.find((i) => i.key === c.key) ?? c,
      );
    }),
  async gallery() {
    return order(read().gallery);
  },
  async saveGallery(original, draft) {
    // Prepare every image before the single, locked localStorage write.
    const photos: GalleryItem[] = [];
    for (const { file, ...photo } of draft) {
      if (file) photo.public_url = await compress(file);
      photos.push(photo);
    }
    await update((db) => {
      if (JSON.stringify(order(db.gallery)) !== JSON.stringify(original))
        throw Error(
          "The gallery changed in another tab. Discard this draft and review the latest version.",
        );
      db.gallery = photos;
    });
  },
  async team() {
    const db = read();
    requireAdmin(db, true);
    return db.team;
  },
  addStaff: (user) =>
    update((db) => {
      if (db.team.some((u) => u.email === user.email))
        throw Error("Email already in use");
      db.team.push(user);
    }),
  changeStaff: (user, remove) =>
    update((db) => {
      db.team = remove
        ? db.team.filter((a) => a.id !== user.id)
        : db.team.map((a) => (a.id === user.id ? user : a));
      if (!db.team.some((a) => a.role === "owner" && a.is_active))
        throw Error("Keep at least one active owner");
    }),
  setSettings: (s) =>
    update((db) => {
      db.settings = s;
    }),
};
