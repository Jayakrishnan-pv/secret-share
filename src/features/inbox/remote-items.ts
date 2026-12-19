import { createClient } from "@/lib/supabase/client";
import { requestClipboardImage } from "@/features/inbox/clipboard-service";
import { isLink, type Item } from "@/features/inbox/items";

const bucket = "shared-images";
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export function validateImage(file: File) {
  if (!extensions[file.type]) return "Choose a PNG, JPEG, WebP or GIF image.";
  if (file.size > 10 * 1024 * 1024 || file.size === 0)
    return "Choose an image between 1 byte and 10 MB.";
  return null;
}

export async function fetchItems(): Promise<Item[]> {
  const { data, error } = await createClient()
    .from("shared_items")
    .select("id, content, kind, created_at, expires_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load shared items.");
  return data.map((row) => ({
    id: row.id,
    content: row.content,
    kind: row.kind as Item["kind"],
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  }));
}

export async function createItem(userId: string, content: string) {
  const { error } = await createClient()
    .from("shared_items")
    .insert({
      user_id: userId,
      content,
      kind: isLink(content) ? "link" : "text",
    });
  if (error) throw new Error("Could not save the item.");
}

export async function createImage(userId: string, file: File) {
  const validation = validateImage(file);
  if (validation) throw new Error(validation);
  const supabase = createClient();
  const path = `${userId}/${crypto.randomUUID()}.${extensions[file.type]}`;
  // Reserve the path first so Storage policies can check ownership and expiry.
  const { data: row, error: reserveError } = await supabase
    .from("shared_items")
    .insert({ user_id: userId, content: path, kind: "image" })
    .select("id")
    .single();
  if (reserveError) throw new Error("Could not prepare the image.");
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    // If cleanup fails, the scheduled worker will retry after expiry.
    const cleanup = await supabase.storage.from(bucket).remove([path]);
    if (!cleanup.error)
      await supabase.from("shared_items").delete().eq("id", row.id);
    throw new Error("Image upload failed. Please retry.");
  }
  void requestClipboardImage(row.id, false).catch(() => {});
}

export async function downloadImage(path: string) {
  const { data, error } = await createClient()
    .storage.from(bucket)
    .download(path);
  if (error) throw new Error("Could not load the image.");
  return data;
}

export async function deleteItem(item: Item) {
  const supabase = createClient();
  if (item.kind === "image") {
    const { error } = await supabase.storage
      .from(bucket)
      .remove([item.content, item.content + ".clipboard.png"]);
    if (error) throw new Error("Could not delete the image.");
  }
  const { error } = await supabase
    .from("shared_items")
    .delete()
    .eq("id", item.id);
  if (error) throw new Error("Could not delete the item.");
}
