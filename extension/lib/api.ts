import { inboxService } from "../../src/features/inbox/inbox-service";
import { copyItem, isLink, type Item } from "../../src/features/inbox/items";
import { config } from "../config";
import { supabase } from "./supabase";

export { copyItem, isLink };
export type { Item };
export const inbox = inboxService(supabase);

export async function prepareClipboard(id: string, wait: boolean) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Sign in again to continue.");
  const response = await fetch(config.webUrl + "/api/clipboard-image", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + session.access_token,
    },
    body: JSON.stringify({ id, wait }),
    credentials: "omit",
  });
  if (!response.ok) throw new Error("Could not prepare the clipboard image.");
  if (!wait) return;
  const result: { path?: string } = await response.json();
  if (!result.path) throw new Error("Could not prepare the clipboard image.");
  return result.path;
}

export async function shareImage(userId: string, file: File) {
  const id = await inbox.createImage(userId, file);
  void prepareClipboard(id, false).catch(() => {});
}

export function copyImage(id: string) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Image clipboard is unavailable in this browser.");
  }
  const png = prepareClipboard(id, true).then(async (path) => {
    if (!path) throw new Error("Image unavailable.");
    return inbox.downloadImage(path);
  });
  return navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}
