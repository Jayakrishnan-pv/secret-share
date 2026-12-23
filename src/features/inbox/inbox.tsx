"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import {
  fetchItems,
  createItem,
  deleteItem,
  createImage,
  downloadImage,
  validateImage,
} from "@/features/inbox/remote-items";
import { AccountMenu } from "@/features/auth/account-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "@tanstack/react-form";
import {
  Copy,
  EllipsisVertical,
  ExternalLink,
  Inbox,
  ImagePlus,
  Image as ImageIcon,
  Download,
  Clock,
  X,
  Link2,
  Trash2,
  Type,
} from "lucide-react";

import { isLink, copyItem } from "@/features/inbox/items";
import { copyImage } from "@/features/inbox/image-clipboard";
import { readPastedImage } from "@/features/inbox/clipboard-paste";
function SharedImage({ path }: { path: string }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let objectUrl = "";
    let timer: number | undefined;
    let attempts = 0;
    async function load() {
      try {
        const blob = await downloadImage(path);
        if (disposed) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
        setFailed(false);
      } catch {
        if (disposed) return;
        if (++attempts < 4) timer = window.setTimeout(load, 2000);
        else setFailed(true);
      }
    }
    void load();
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);
  if (failed)
    return <p className="text-sm text-muted-foreground">Image unavailable.</p>;
  if (!url)
    return <p className="text-sm text-muted-foreground">Loading image...</p>;
  return (
    <Image
      src={url}
      width={800}
      height={600}
      unoptimized
      alt="Shared image"
      className="max-h-80 max-w-full rounded-lg object-contain"
    />
  );
}

function remainingTime(expiresAt: string, now: number) {
  const minutes = Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 60000));
  return minutes <= 1 ? "Expires in <1 min" : `Expires in ${minutes} min`;
}

async function saveImage(path: string) {
  const blob = await downloadImage(path);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = path.split("/").pop() || "image";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Logo() {
  return (
    <span className="inline-flex items-center gap-3 text-xl font-bold tracking-tight">
      <span className="relative block size-7">
        <span className="absolute left-0 bottom-0 size-4 rounded-[0.2rem] bg-primary" />
        <span className="absolute right-0 top-0 size-4 rounded-[0.2rem] bg-primary/85" />
      </span>
      Share
    </span>
  );
}
export default function InboxPage({
  userId,
  email,
}: {
  userId: string;
  email: string;
}) {
  const key = ["inbox", userId];
  const client = useQueryClient();
  const [notice, setNotice] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyingId, setCopyingId] = useState<string | null>(null);

  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedId]);
  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "connected" | "offline"
  >("connecting");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [uploadFailed, setUploadFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  function selectImage(file?: File) {
    if (!file) return;
    const error = validateImage(file);
    if (error) {
      setNotice(error);
      return;
    }
    if (form.state.values.content.trim()) {
      setNotice("Clear the text before attaching an image.");
      return;
    }
    setImage(file);
    setPreview(URL.createObjectURL(file));
    setUploadFailed(false);
    setNotice("");
  }
  const {
    data: items = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: key,
    queryFn: fetchItems,
    retry: false,
  });

  useEffect(() => {
    const supabase = createClient();
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    const refresh = () => {
      void client.invalidateQueries({ queryKey: ["inbox", userId] });
    };

    async function subscribe() {
      // Wait for the browser auth client to restore its session before joining.
      const { data, error } = await supabase.auth.getSession();
      if (disposed) return;
      if (error || !data.session) {
        setRealtimeStatus("offline");
        return;
      }

      channel = supabase
        .channel(`inbox:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "shared_items",
            filter: `user_id=eq.${userId}`,
          },
          refresh,
        )
        .subscribe((status) => {
          if (disposed) return;
          if (status === "SUBSCRIBED") {
            setRealtimeStatus("connected");
            // Catch changes missed while disconnected or joining.
            refresh();
          } else if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT" ||
            status === "CLOSED"
          ) {
            setRealtimeStatus("offline");
          }
        });
    }

    void subscribe().catch(() => {
      if (!disposed) setRealtimeStatus("offline");
    });

    // Reconcile missed events, including deletes, after returning to the tab.
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [client, userId]);
  const create = useMutation({
    mutationFn: (content: string | File) =>
      typeof content === "string"
        ? createItem(userId, content)
        : createImage(userId, content),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: key });
      setNotice("Item shared.");
    },
    onError: () => setNotice("Could not save the item. Please try again."),
  });
  const remove = useMutation({
    mutationFn: deleteItem,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: key });
      setDeleteId(null);
      setNotice("Item deleted.");
    },
    onError: () => setNotice("Could not delete the item. Please try again."),
  });
  const form = useForm({
    defaultValues: { content: "" },
    onSubmit: async ({ value }) => {
      const content = value.content.trim();
      if (!content && !image) return;
      setUploadFailed(false);
      try {
        if (image) await create.mutateAsync(image);
        else await create.mutateAsync(content);
        form.reset();
        setImage(null);
        setPreview("");
      } catch {
        if (image) setUploadFailed(true);
      }
    },
  });
  async function copySharedImage(id: string) {
    if (copyingId) return;
    setCopyingId(id);
    try {
      await copyImage(id);
      setCopiedId(id);
      setNotice("Image copied to clipboard.");
    } catch (error) {
      setNotice(
        error instanceof Error &&
          error.message === "Image copying is unavailable in this browser."
          ? error.message
          : "Could not copy the image. Check clipboard permissions and try again.",
      );
    } finally {
      setCopyingId(null);
    }
  }
  async function copy(id: string, content: string) {
    try {
      await copyItem(content);
      setCopiedId(id);
      setNotice("Copied to clipboard.");
    } catch {
      setNotice("Copy failed. Please try again.");
    }
  }
  return (
    <div className="min-h-screen bg-surface text-foreground">
      <div className="min-h-screen lg:grid lg:grid-cols-[11rem_minmax(0,1fr)]">
        <aside className="hidden border-r border-border p-5 lg:flex lg:flex-col">
          <Logo />
          <nav className="mt-10">
            <span
              aria-current="page"
              className="flex items-center gap-3 rounded-lg bg-primary/10 px-3 py-2 font-semibold"
            >
              <Inbox className="size-5 text-primary" />
              Inbox
            </span>
          </nav>
          <div className="mt-auto">
            <AccountMenu email={email} />
          </div>
        </aside>
        <div className="min-w-0">
          <header className="flex items-center justify-between border-b border-border px-5 py-4 lg:hidden">
            <Logo />
            <AccountMenu email={email} />
          </header>
          <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[clamp(1.5rem,3vw,2rem)] font-bold tracking-tight">
                Inbox
              </h1>
              <span
                role="status"
                className={`rounded-full px-3 py-1 text-xs font-medium ${realtimeStatus === "connected" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
              >
                {realtimeStatus === "connected"
                  ? "● Live"
                  : realtimeStatus === "connecting"
                    ? "Connecting..."
                    : "Live updates unavailable"}
              </span>
            </div>
            <p className="mt-1 text-muted-foreground">
              Your items are available on devices signed into this account.
            </p>
            <form
              className="mt-6 rounded-xl border border-border p-3 shadow-sm focus-within:ring-2 focus-within:ring-ring/50"
              onPaste={(event) => {
                const result = readPastedImage(event.clipboardData);
                if (!result) return;
                event.preventDefault();
                if (create.isPending || image) {
                  setNotice(
                    "Remove the current image or wait for the upload to finish.",
                  );
                } else if (result.error) {
                  setNotice(result.error);
                } else {
                  selectImage(result.file);
                }
              }}
              onSubmit={(event) => {
                event.preventDefault();
                form.handleSubmit();
              }}
            >
              <form.Field name="content">
                {(field) => (
                  <textarea
                    aria-label="Text or link to share"
                    disabled={!!image || create.isPending}
                    className="min-h-24 w-full resize-y bg-transparent px-1 py-1 outline-none placeholder:text-muted-foreground disabled:opacity-60"
                    placeholder="Paste text, a link or an image..."
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                )}
              </form.Field>
              {preview && (
                <div className="relative mb-3 inline-flex">
                  <Image
                    src={preview}
                    width={112}
                    height={80}
                    unoptimized
                    alt="Selected image"
                    className="h-20 w-28 rounded-lg object-cover"
                  />
                  <button
                    type="button"
                    aria-label="Remove image"
                    disabled={create.isPending}
                    onClick={() => {
                      setImage(null);
                      setPreview("");
                      setUploadFailed(false);
                      if (fileInput.current) fileInput.current.value = "";
                    }}
                    className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full border border-border bg-surface"
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
              {create.isPending && image && (
                <p role="status" className="mb-2 text-sm text-muted-foreground">
                  Uploading image...
                </p>
              )}
              {uploadFailed && (
                <p role="alert" className="mb-2 text-sm text-danger">
                  Upload failed. Retry or remove the image.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(event) => {
                    selectImage(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <button
                  type="button"
                  aria-label="Attach image"
                  title="Attach image"
                  disabled={create.isPending || !!image}
                  onClick={() => fileInput.current?.click()}
                  className="inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
                >
                  <ImagePlus size={20} />
                </button>
                {image && (
                  <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Clock size={16} /> Temporary · 1 hour
                  </span>
                )}
                <form.Subscribe
                  selector={(state) => ({
                    content: state.values.content,
                    submitting: state.isSubmitting,
                  })}
                >
                  {({ content, submitting }) => (
                    <button
                      type="submit"
                      disabled={
                        (!content?.trim() && !image) ||
                        submitting ||
                        create.isPending
                      }
                      className="ml-auto inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-5 py-2 font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                    >
                      {submitting || create.isPending
                        ? "Sharing..."
                        : uploadFailed
                          ? "Retry"
                          : "Share"}
                    </button>
                  )}
                </form.Subscribe>
              </div>
            </form>
            {notice && (
              <p role="status" className="mt-3 text-sm text-muted-foreground">
                {notice}
              </p>
            )}
            <section aria-labelledby="recent-heading" className="mt-8">
              <h2 id="recent-heading" className="mb-4 text-xl font-semibold">
                Recent items
              </h2>
              {isLoading ? (
                <p role="status">Loading items...</p>
              ) : isError ? (
                <p role="alert" className="text-danger">
                  {error.message}
                </p>
              ) : items.length === 0 ? (
                <p className="rounded-xl border border-border p-6 text-muted-foreground">
                  No shared items yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {items
                    .filter(
                      (item) =>
                        !item.expiresAt || Date.parse(item.expiresAt) > now,
                    )
                    .map((item) => (
                      <li
                        key={item.id}
                        className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-border p-3.5 sm:flex-nowrap"
                      >
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
                          {item.kind === "image" ? (
                            <ImageIcon size={20} />
                          ) : item.kind === "link" ? (
                            <Link2 size={20} />
                          ) : (
                            <Type size={20} />
                          )}
                        </span>
                        <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-auto">
                          {item.kind === "image" ? (
                            <div className="space-y-2">
                              <p className="font-medium">Image</p>
                              {item.expiresAt && (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary">
                                  <Clock size={14} />{" "}
                                  {remainingTime(item.expiresAt, now)}
                                </span>
                              )}
                              <SharedImage path={item.content} />
                            </div>
                          ) : (
                            <p className="[overflow-wrap:anywhere] whitespace-pre-wrap font-medium leading-snug">
                              {item.content}
                            </p>
                          )}
                          <p className="mt-1 text-sm text-muted-foreground">
                            {new Date(item.createdAt).toLocaleString(
                              undefined,
                              {
                                dateStyle: "medium",
                                timeStyle: "short",
                              },
                            )}
                          </p>
                        </div>
                        <div className="ml-auto flex shrink-0 items-center gap-1">
                          {item.kind !== "image" && (
                            <button
                              onClick={() => copy(item.id, item.content)}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              <Copy size={16} />
                              {copiedId === item.id ? "Copied" : "Copy"}
                            </button>
                          )}
                          {item.kind === "image" && (
                            <button
                              disabled={!!copyingId}
                              onClick={() => void copySharedImage(item.id)}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              <Copy size={16} />
                              {copyingId === item.id
                                ? "Preparing…"
                                : copiedId === item.id
                                  ? "Copied"
                                  : "Copy image"}
                            </button>
                          )}
                          <details className="relative">
                            <summary
                              aria-label="Item actions"
                              className="flex size-10 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              <EllipsisVertical size={19} />
                            </summary>
                            <div className="absolute right-0 z-10 mt-1 w-40 rounded-xl border border-border bg-surface p-1 shadow-lg">
                              {item.kind === "image" && (
                                <button
                                  onClick={() => {
                                    void saveImage(item.content).catch(() =>
                                      setNotice(
                                        "Could not download the image.",
                                      ),
                                    );
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                                >
                                  <Download size={16} /> Download
                                </button>
                              )}
                              {item.kind === "link" && isLink(item.content) && (
                                <a
                                  href={item.content}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted"
                                >
                                  <ExternalLink size={16} />
                                  Open in new tab
                                </a>
                              )}
                              <button
                                onClick={() => setDeleteId(item.id)}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-muted"
                              >
                                <Trash2 size={16} />
                                Delete
                              </button>
                            </div>
                          </details>
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          </main>
        </div>
      </div>
      {deleteId && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="w-full max-w-sm rounded-xl bg-surface p-6 shadow-xl"
          >
            <h2 id="delete-title" className="text-lg font-semibold">
              Delete this item?
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              This removes it from your account on all devices.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setDeleteId(null)}
                className="rounded-lg border border-border px-4 py-2"
              >
                Cancel
              </button>
              <button
                disabled={remove.isPending}
                onClick={() => {
                  const item = items.find((entry) => entry.id === deleteId);
                  if (item) remove.mutate(item);
                }}
                className="rounded-lg bg-danger px-4 py-2 text-background"
              >
                {remove.isPending ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
