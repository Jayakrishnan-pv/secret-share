import { validateImage } from "./inbox-service";

type ImagePaste =
  { file: File; error?: never } | { error: string; file?: never };

// Leave ordinary text paste to the browser.
export function readPastedImage(clipboard: DataTransfer): ImagePaste | null {
  const files = Array.from(clipboard.items)
    .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);
  if (!files.length) {
    files.push(
      ...Array.from(clipboard.files).filter((file) =>
        file.type.startsWith("image/"),
      ),
    );
  }
  if (!files.length) return null;
  if (files.length > 1) return { error: "Paste one image at a time." };
  const file = files[0];
  if (!file) return null;
  const error = validateImage(file);
  return error ? { error } : { file };
}
