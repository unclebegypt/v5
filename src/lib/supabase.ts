export const url = import.meta.env.PUBLIC_SUPABASE_URL?.trim();
export const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY?.trim();
export const isSupabaseConfigured = () => !!(url && key);
export const demo =
  !url &&
  !key &&
  typeof location !== "undefined" &&
  (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) ||
    import.meta.env.PUBLIC_DEMO_MODE !== "false");
export const isAdminBypassEnabled = () =>
  demo && import.meta.env.PUBLIC_ADMIN_BYPASS_AUTH !== "false";
export const available = demo || isSupabaseConfigured();
