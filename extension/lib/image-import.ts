export function imageOrigin(value: string) {
  const url = new URL(value);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new Error("Only HTTP and HTTPS images are supported.");
  return url.protocol + "//" + url.hostname + "/*";
}

export async function importImage(value: string): Promise<File> {
  const url = new URL(value);
  const response = await fetch(url.href, {
    credentials: "omit",
    redirect: "error",
  });
  if (!response.ok || !response.body)
    throw new Error("Could not fetch this image.");
  const type = response.headers.get("content-type")?.split(";")[0] || "";
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  if (!extensions[type]) {
    await response.body.cancel();
    throw new Error("Choose a PNG, JPEG, WebP or GIF image.");
  }
  const limit = 10 * 1024 * 1024;
  const reader = response.body.getReader();
  const chunks: ArrayBuffer[] = [];
  let size = 0;
  while (true) {
    const { value: chunk, done } = await reader.read();
    if (done) break;
    size += chunk.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Error("Image exceeds 10 MB.");
    }
    chunks.push(new Uint8Array(chunk).buffer);
  }
  if (!size) throw new Error("Image is empty.");
  return new File(chunks, "shared-image." + extensions[type], { type });
}
