import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.trim() || "";
const supabasePublishableKey =
  (
    (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ??
    (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined)
  )?.trim() || "";

export const SUPABASE_CONFIGURED = Boolean(supabaseUrl && supabasePublishableKey);
export const SUPABASE_PROJECT_URL = supabaseUrl;

let singletonClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!SUPABASE_CONFIGURED) return null;
  if (!singletonClient) {
    singletonClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return singletonClient;
}
