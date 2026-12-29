import type { Backend } from "./types";
import { demo, isSupabaseConfigured } from "./supabase";
let adapter: Promise<Backend> | undefined;
export function backend(): Promise<Backend> {
  if (!adapter) {
    if (demo)
      adapter = import("./adapters/demoAdapter").then((m) => m.demoAdapter);
    else if (isSupabaseConfigured())
      adapter = import("./adapters/supabaseAdapter").then(
        (m) => m.supabaseAdapter,
      );
    else
      return Promise.reject(new Error("Membership is currently unavailable."));
  }
  return adapter;
}
