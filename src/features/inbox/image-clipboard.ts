import { createClient } from "@/lib/supabase/client";
import { requestClipboardImage } from "@/features/inbox/clipboard-service";

export async function copyImage(id: string) {
  if (
    !window.isSecureContext ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === "undefined"
  ) {
    throw new Error("Image copying is unavailable in this browser.");
  }
  const png = requestClipboardImage(id, true).then(async (path) => {
    const { data, error } = await createClient()
      .storage.from("shared-images")
      .download(path);
    if (error || !data) throw new Error("Could not load the clipboard image.");
    return data;
  });
  // Keep the clipboard write inside the original click gesture.
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}
