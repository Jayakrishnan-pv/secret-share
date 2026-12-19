export async function requestClipboardImage(
  id: string,
  wait: true,
): Promise<string>;
export async function requestClipboardImage(
  id: string,
  wait: false,
): Promise<void>;
export async function requestClipboardImage(
  id: string,
  wait: boolean,
): Promise<string | void> {
  const response = await fetch("/api/clipboard-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, wait }),
    keepalive: !wait,
  });
  if (!response.ok) throw new Error("Could not prepare the image.");
  if (wait) {
    const result: { path?: string } = await response.json();
    if (!result.path) throw new Error("Could not prepare the image.");
    return result.path;
  }
}
