import { createClient } from "@supabase/supabase-js";
import { config } from "../config";

const storage = {
  async getItem(key: string) {
    return (
      ((await chrome.storage.local.get(key))[key] as string | undefined) ?? null
    );
  },
  async setItem(key: string, value: string) {
    await chrome.storage.local.set({ [key]: value });
  },
  async removeItem(key: string) {
    await chrome.storage.local.remove(key);
  },
};

export const supabase = createClient(
  config.supabaseUrl,
  config.publishableKey,
  {
    auth: {
      storage,
      storageKey: "secret-share-extension-auth",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);
