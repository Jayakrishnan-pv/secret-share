import "server-only";
import sharp from "sharp";
import type { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export async function prepareImage(supabase: ServerClient, path: string) {
  const storage = supabase.storage.from("shared-images");
  const pngPath = path + ".clipboard.png";
  const existing = await storage.exists(pngPath);
  if (existing.data) return pngPath;

  const { data, error } = await storage.download(path);
  if (error || !data) throw new Error("Image unavailable");

  const source = sharp(Buffer.from(await data.arrayBuffer()), {
    limitInputPixels: 40_000_000,
    animated: false,
  });
  const metadata = await source.metadata();
  if (
    !metadata.format ||
    !["jpeg", "png", "webp", "gif"].includes(metadata.format)
  ) {
    throw new Error("Unsupported image");
  }
  // Bound clipboard memory usage. The original remains available for download.
  const png = await source
    .rotate()
    .resize({
      width: 1536,
      height: 1536,
      fit: "inside",
      withoutEnlargement: true,
    })
    .png()
    .toBuffer();
  const { error: uploadError } = await storage.upload(pngPath, png, {
    contentType: "image/png",
    upsert: false,
  });
  if (uploadError && !(await storage.exists(pngPath)).data) throw uploadError;
  return pngPath;
}
