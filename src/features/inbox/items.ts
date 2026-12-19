export type Item = {
  id: string;
  content: string;
  kind: "text" | "link" | "image";
  expiresAt?: string | null;
  createdAt: string;
};
export function readItems(userId: string): Item[] {
  const saved = localStorage.getItem(`share-items:${userId}`);
  if (!saved) return [];
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed))
    throw new Error("Saved items could not be loaded.");
  return parsed as Item[];
}
export function writeItems(userId: string, items: Item[]) {
  localStorage.setItem(`share-items:${userId}`, JSON.stringify(items));
  return items;
}
export function isLink(value: string) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !/\s/.test(value)
    );
  } catch {
    return false;
  }
}

export function createItemId() {
  // randomUUID requires a secure context. getRandomValues also works over local HTTP.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export async function copyItem(content: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(content);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = content;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    if (!document.execCommand("copy")) throw new Error("Copy failed");
  } finally {
    textarea.remove();
  }
}
