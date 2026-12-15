import { createClient } from "@/lib/supabase/client";
import { isLink, type Item } from "@/features/inbox/items";

export async function fetchItems(): Promise<Item[]> {
  const { data, error } = await createClient()
    .from("shared_items")
    .select("id, content, kind, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load shared items.");
  return data.map((row) => ({
    id: row.id,
    content: row.content,
    kind: row.kind as Item["kind"],
    createdAt: row.created_at,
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

export async function deleteItem(id: string) {
  const { error } = await createClient()
    .from("shared_items")
    .delete()
    .eq("id", id);
  if (error) throw new Error("Could not delete the item.");
}
