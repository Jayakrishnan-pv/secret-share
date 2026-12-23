import { createClient } from "@/lib/supabase/client";
import { inboxService } from "./inbox-service";
import { requestClipboardImage } from "./clipboard-service";
import type { Item } from "./items";

export { validateImage } from "./inbox-service";
const service = () => inboxService(createClient());
export const fetchItems = () => service().fetchItems();
export const createItem = (userId: string, content: string) =>
  service().createItem(userId, content);
export async function createImage(userId: string, file: File) {
  const id = await service().createImage(userId, file);
  void requestClipboardImage(id, false).catch(() => {});
}
export const downloadImage = (path: string) => service().downloadImage(path);
export const deleteItem = (item: Item) => service().deleteItem(item);
