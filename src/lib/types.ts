export type Provider = "google" | "apple" | "facebook";
export type Role = "owner" | "staff";
export interface MemberProfile {
  client_id: string;
  code_name: string;
  gold_balance: number;
  lifetime_spent_egp: number;
  created_at: string;
}
export interface Offer {
  id: string;
  photo_url?: string | null;
  photo_path?: string | null;
  updated_at?: string;
  title_en: string;
  title_ar: string;
  description_en: string;
  description_ar: string;
  gold_cost: number;
  sort_order: number;
  is_active: boolean;
}
export interface AdminUser {
  id: string;
  email: string;
  display_name: string;
  role: Role;
  is_active: boolean;
}
export type AdminSession = AdminUser | null;
export interface SiteSettings {
  loyalty_enabled: boolean;
  registration_enabled: boolean;
}
export interface Content {
  key: string;
  section: string;
  value_en: string;
  value_ar: string;
}
export type SiteContentMap = Record<string, Content>;
export interface GalleryItem {
  id: string;
  source_type: "builtin" | "uploaded";
  builtin_index: number | null;
  storage_path: string | null;
  public_url: string;
  caption_en: string;
  caption_ar: string;
  sort_order: number;
  is_visible: boolean;
}
export type GalleryDraft = GalleryItem & { file?: File };
export type Operation = "earn" | "redeem" | "adjustment";
export interface CounterRequest {
  request_id: string;
  client_id: string;
  type: Operation;
  amount?: number;
  offer_id?: string;
  note: string;
}
export interface GoldTransaction {
  id: string;
  created_at: string;
  client_id: string | null;
  member_code_name_snapshot: string | null;
  gold_delta: number;
  egp_amount: number;
  type: Operation;
  note: string;
  performed_by_id: string | null;
  performed_by_name: string;
  offer_title_snapshot?: string;
  offer_title_ar?: string;
  offer_id?: string;
  request_id?: string;
}
export interface MemberData {
  profile: MemberProfile;
  history: GoldTransaction[];
}
export interface AuthSession {
  authenticated: boolean;
  profile: MemberProfile | null;
}
export type OutlawRank = "prospect" | "outlaw" | "desperado" | "legend";
export interface AnalyticsSummary {
  total_members: number;
  new_members_7d: number;
  new_members_30d: number;
  active_members_30d: number;
  total_egp_spent: number;
  total_gold_issued: number;
  total_gold_redeemed: number;
  total_gold_outstanding: number;
  total_redemptions: number;
  rank_distribution: Record<OutlawRank, number>;
  top_offers: {
    offer_id: string;
    title_en: string;
    gold_cost: number;
    redemptions_count: number;
    total_gold_spent: number;
  }[];
  daily_activity_14d: {
    day: string;
    visits: number;
    redemptions: number;
    egp_logged: number;
  }[];
}
export interface Backend {
  watch: (refresh: () => void) => () => void;
  settings: () => Promise<SiteSettings>;
  session: () => Promise<AuthSession>;
  login: (provider: Provider | "existing") => Promise<void>;
  logout: () => Promise<void>;
  createMemberProfile: (name: string) => Promise<MemberProfile>;
  rename: (name: string) => Promise<void>;
  history: () => Promise<GoldTransaction[]>;
  admin: () => Promise<AdminSession>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  preview: (role: Role) => void;
  reset: () => void;
  lookup: (id: string) => Promise<MemberData | null>;
  post: (action: CounterRequest) => Promise<void>;
  log: (full: boolean) => Promise<GoldTransaction[]>;
  analytics: () => Promise<AnalyticsSummary>;
  offers: () => Promise<Offer[]>;
  // Omit the file to retain the photo, or pass null to restore default artwork.
  saveOffer: (offer: Offer, photo?: File | null) => Promise<void | string>;
  removeOffer: (id: string) => Promise<void | string>;
  content: () => Promise<Content[]>;
  saveContent: (items: Content[]) => Promise<void>;
  gallery: () => Promise<GalleryItem[]>;
  saveGallery: (
    original: GalleryItem[],
    draft: GalleryDraft[],
  ) => Promise<void | string>;
  team: () => Promise<AdminUser[]>;
  addStaff: (account: AdminUser, password: string) => Promise<void>;
  changeStaff: (user: AdminUser, remove: boolean) => Promise<void>;
  setSettings: (settings: SiteSettings) => Promise<void>;
}
