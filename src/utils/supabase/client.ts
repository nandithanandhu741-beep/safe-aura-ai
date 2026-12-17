import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const createClient = () => {
  if (!supabaseUrl || !supabaseKey) {
    console.log("[Supabase Client] Config is missing. Falling back to high-fidelity offline mode.");
    return null;
  }
  try {
    return createBrowserClient(supabaseUrl, supabaseKey);
  } catch (err) {
    console.error("[Supabase Client] Failed to create browser client:", err);
    return null;
  }
};

