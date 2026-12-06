import { createBrowserClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const isConfigured = Boolean(url && key);

export function supabaseConfig() {
  if (!url || !key) throw new Error("Missing Supabase configuration");
  return { url, key };
}

export function browserClient() {
  const { url, key } = supabaseConfig();
  return createBrowserClient(url, key);
}
