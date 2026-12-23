import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Clipboard,
  Copy,
  ImagePlus,
  Link2,
  LogOut,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "./supabase";
import {
  inbox,
  copyItem,
  copyImage,
  isLink,
  shareImage,
  type Item,
} from "./api";
import { imageOrigin, importImage } from "./image-import";
import { validateImage } from "../../src/features/inbox/inbox-service";
import { readPastedImage } from "../../src/features/inbox/clipboard-paste";
import { config } from "../config";

type Pending = { kind: "text" | "link" | "image"; value: string };

function ImagePreview({ path }: { path: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let objectUrl = "";
    const load = async () => {
      try {
        let blob: Blob | undefined;
        for (let attempt = 0; attempt < 4; attempt++) {
          try {
            blob = await inbox.downloadImage(path + ".clipboard.png");
            break;
          } catch {
            if (disposed) return;
            if (attempt < 3)
              await new Promise((resolve) => window.setTimeout(resolve, 2000));
          }
        }
        if (!blob) throw new Error("Preview unavailable");
        if (disposed) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch {
        if (!disposed) setFailed(true);
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        observer.disconnect();
        void load();
      }
    });
    if (ref.current) observer.observe(ref.current);
    return () => {
      disposed = true;
      observer.disconnect();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);
  return (
    <div ref={ref} className="min-h-8">
      {url ? (
        <img
          src={url}
          alt="Shared image"
          className="max-h-72 w-full rounded-lg object-contain"
        />
      ) : (
        <span className="text-xs text-muted-foreground">
          {failed ? "Image unavailable" : "Loading image…"}
        </span>
      )}
    </div>
  );
}

function expiry(value?: string | null) {
  if (!value) return "";
  const minutes = Math.max(
    1,
    Math.ceil((Date.parse(value) - Date.now()) / 60000),
  );
  return "Expires in " + minutes + " min";
}

export function Panel() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [online, setOnline] = useState(navigator.onLine);
  const [status, setStatus] = useState("connecting");
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [copying, setCopying] = useState("");
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [windowId, setWindowId] = useState<number>();
  const [deleteId, setDeleteId] = useState("");
  const [, tick] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const userId = session?.user.id;

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setAuthLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => {
    const timer = window.setInterval(() => tick((n) => n + 1), 15000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let disposed = false;
    let key = "";
    const changed = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area === "session" && key && changes[key])
        setPending((changes[key]?.newValue as Pending | undefined) ?? null);
    };
    chrome.storage.onChanged.addListener(changed);
    void chrome.windows.getCurrent().then(async (win) => {
      if (disposed || win.id === undefined) return;
      key = "pending:" + win.id;
      setWindowId(win.id);
      const value = (await chrome.storage.session.get(key))[key] as
        Pending | undefined;
      if (!disposed) setPending(value ?? null);
    });
    return () => {
      disposed = true;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, []);
  const clearPending = () => {
    setPending(null);
    if (windowId !== undefined)
      void chrome.storage.session.remove("pending:" + windowId);
  };

  const refresh = useCallback(async () => {
    try {
      const rows = await inbox.fetchItems();
      setItems(rows);
      setError("");
    } catch {
      setError("Could not load your inbox. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    setItems([]);
    setError("");
    if (!userId) return;
    let disposed = false;
    setLoading(true);
    const sync = async () => {
      try {
        const rows = await inbox.fetchItems();
        if (!disposed) {
          setItems(rows);
          setError("");
        }
      } catch {
        if (!disposed)
          setError(
            "Could not load your inbox. Check your connection and retry.",
          );
      } finally {
        if (!disposed) setLoading(false);
      }
    };
    void sync();
    const channel = supabase
      .channel("extension-inbox:" + userId)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shared_items",
          filter: "user_id=eq." + userId,
        },
        () => void sync(),
      )
      .subscribe((state) => {
        if (!disposed) {
          setStatus(
            state === "SUBSCRIBED"
              ? "live"
              : state === "CHANNEL_ERROR" || state === "TIMED_OUT"
                ? "reconnecting"
                : "connecting",
          );
          if (state === "SUBSCRIBED") void sync();
        }
      });
    const timer = window.setInterval(() => void sync(), 30000);
    const focus = () => void sync();
    window.addEventListener("focus", focus);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", focus);
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      setPassword("");
    } catch {
      setError("Sign in failed. Check your email and password.");
    } finally {
      setBusy(false);
    }
  }
  function selectFile(file?: File) {
    if (!file) return;
    const problem = validateImage(file);
    if (problem) {
      setNotice(problem);
      return;
    }
    if (text.trim()) {
      setNotice("Clear the text before attaching an image.");
      return;
    }
    setImage(file);
    setPreview(URL.createObjectURL(file));
    setNotice("");
  }
  async function attachPendingImage() {
    if (!pending || pending.kind !== "image") return;
    try {
      const origin = imageOrigin(pending.value);
      // Permission is requested directly from this user gesture.
      const granted = await chrome.permissions.request({ origins: [origin] });
      if (!granted) {
        setNotice("Site access was not granted.");
        return;
      }
      const file = await importImage(pending.value);
      if (text.trim()) {
        setNotice("Clear the text before attaching an image.");
        return;
      }
      selectFile(file);
      clearPending();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not attach image.");
    }
  }
  async function share(event: React.FormEvent) {
    event.preventDefault();
    if (!userId || busy || (!text.trim() && !image)) return;
    setBusy(true);
    setNotice("");
    try {
      if (image) await shareImage(userId, image);
      else {
        if (text.trim().length > 100000) throw new Error("Text is too long.");
        await inbox.createItem(userId, text.trim());
      }
      setText("");
      setImage(null);
      setPreview("");
      setNotice("Shared.");
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not share.");
    } finally {
      setBusy(false);
    }
  }
  async function copy(item: Item) {
    if (copying) return;
    setCopying(item.id);
    setNotice("");
    try {
      if (item.kind === "image") await copyImage(item.id);
      else await copyItem(item.content);
      setNotice("Copied to clipboard.");
    } catch {
      setNotice("Copy failed. Check clipboard permission and try again.");
    } finally {
      setCopying("");
    }
  }
  async function remove(item: Item) {
    setBusy(true);
    try {
      await inbox.deleteItem(item);
      setDeleteId("");
      setNotice("Deleted.");
      await refresh();
    } catch {
      setNotice("Could not delete the item.");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) setNotice("Could not sign out. Try again.");
    else {
      setText("");
      setImage(null);
      setPreview("");
      setNotice("");
    }
    setBusy(false);
  }

  return (
    <main className="min-h-screen bg-background p-4 text-foreground">
      <header className="mb-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xl font-bold">
          <Clipboard className="text-primary" size={24} /> Secret Share
        </div>
        {session && (
          <button
            type="button"
            title="Sign out"
            aria-label="Sign out"
            disabled={busy}
            className="rounded-lg p-2 hover:bg-muted"
            onClick={() => void signOut()}
          >
            <LogOut size={18} />
          </button>
        )}
      </header>
      {!online && (
        <p role="status" className="mb-3 rounded-lg bg-muted p-3 text-sm">
          Offline. Reconnect to share or sync.
        </p>
      )}
      {authLoading ? (
        <p role="status">Loading session…</p>
      ) : !session ? (
        <form
          onSubmit={signIn}
          className="space-y-3 rounded-xl border border-border bg-surface p-4"
        >
          <h1 className="text-lg font-semibold">Sign in</h1>
          <p className="text-sm text-muted-foreground">
            Use your existing Secret Share account.
          </p>
          <label className="block text-sm">
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background p-2"
            />
          </label>
          <label className="block text-sm">
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background p-2"
            />
          </label>
          <button
            disabled={busy || !online}
            className="w-full rounded-lg bg-primary p-2 font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <a
            href={config.webUrl}
            target="_blank"
            rel="noreferrer"
            className="block text-sm text-primary"
          >
            Open web app
          </a>
        </form>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between">
            <h1 className="text-xl font-bold">Inbox</h1>
            <span className="text-xs text-muted-foreground" role="status">
              {!online
                ? "Offline"
                : status === "live"
                  ? "● Live"
                  : status === "reconnecting"
                    ? "Reconnecting…"
                    : "Connecting…"}
            </span>
          </div>
          {pending && (
            <section className="mb-3 space-y-2 rounded-lg border border-primary/50 bg-surface p-3">
              <p className="text-sm font-semibold">Share from page</p>
              <p className="break-all text-xs text-muted-foreground">
                {pending.value.slice(0, 200)}
              </p>
              <div className="flex gap-2">
                <button
                  className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
                  onClick={() => {
                    if (pending.kind === "image") {
                      void attachPendingImage();
                      return;
                    }
                    if (image) {
                      setNotice("Remove the attached image first.");
                      return;
                    }
                    if (text.trim()) {
                      setNotice(
                        "Clear the current draft before using this text.",
                      );
                      return;
                    }
                    if (pending.kind === "link" && !isLink(pending.value)) {
                      setNotice("Only HTTP and HTTPS links are supported.");
                      return;
                    }
                    setText(pending.value.slice(0, 100000));
                    clearPending();
                  }}
                >
                  {pending.kind === "image" ? "Attach image" : "Use text"}
                </button>
                <button
                  className="rounded-lg px-3 py-2 text-sm hover:bg-muted"
                  onClick={clearPending}
                >
                  Dismiss
                </button>
              </div>
            </section>
          )}
          <form
            onSubmit={share}
            onPaste={(event) => {
              const result = readPastedImage(event.clipboardData);
              if (!result) return;
              event.preventDefault();
              if (busy || image) {
                setNotice(
                  "Remove the current image or wait for the upload to finish.",
                );
              } else if (result.error) {
                setNotice(result.error);
              } else {
                selectFile(result.file);
              }
            }}
            className="rounded-xl border border-border bg-surface p-3"
          >
            <textarea
              aria-label="Text or link"
              placeholder="Paste text, a link or an image…"
              value={text}
              maxLength={100000}
              disabled={!!image || busy}
              onChange={(e) => setText(e.target.value)}
              className="min-h-24 w-full resize-y rounded-lg bg-background p-2 text-sm placeholder:text-muted-foreground"
            />
            {preview && (
              <div className="relative mb-2 inline-block">
                <img
                  src={preview}
                  alt="Selected image"
                  className="h-20 w-28 rounded-lg object-cover"
                />
                <button
                  type="button"
                  aria-label="Remove image"
                  disabled={busy}
                  className="absolute right-0 top-0 rounded-full bg-background p-1"
                  onClick={() => {
                    setImage(null);
                    setPreview("");
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border pt-2">
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  selectFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                aria-label="Attach image"
                title="Attach image"
                disabled={busy || !!image}
                className="rounded-lg p-2 hover:bg-muted disabled:opacity-50"
                onClick={() => fileInput.current?.click()}
              >
                <ImagePlus size={19} />
              </button>
              {image && (
                <span className="text-xs text-muted-foreground">
                  Temporary · 1 hour
                </span>
              )}
              <button
                disabled={busy || !online || (!text.trim() && !image)}
                className="ml-auto rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground"
              >
                {busy ? "Sharing…" : "Share"}
              </button>
            </div>
          </form>
          <section className="mt-6">
            <h2 className="mb-3 text-lg font-semibold">Recent items</h2>
            {loading ? (
              <p role="status" className="text-sm">
                Loading…
              </p>
            ) : null}
            {error && (
              <div role="alert" className="mb-3 text-sm text-danger">
                {error}{" "}
                <button className="underline" onClick={() => void refresh()}>
                  Retry
                </button>
              </div>
            )}
            {!loading &&
              !error &&
              items.filter(
                (i) => !i.expiresAt || Date.parse(i.expiresAt) > Date.now(),
              ).length === 0 && (
                <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                  No shared items yet.
                </p>
              )}
            <ul className="space-y-3">
              {items
                .filter(
                  (i) => !i.expiresAt || Date.parse(i.expiresAt) > Date.now(),
                )
                .map((item) => (
                  <li
                    key={item.id}
                    className="space-y-2 rounded-xl border border-border bg-surface p-3"
                  >
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {item.kind === "image" ? (
                        <ImagePlus size={15} />
                      ) : item.kind === "link" ? (
                        <Link2 size={15} />
                      ) : (
                        <Clipboard size={15} />
                      )}
                      <span>{item.kind}</span>
                      <span className="ml-auto">
                        {item.expiresAt
                          ? expiry(item.expiresAt)
                          : new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    {item.kind === "image" ? (
                      <ImagePreview path={item.content} />
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-sm">
                        {item.content}
                      </p>
                    )}
                    {deleteId === item.id ? (
                      <div className="flex gap-2 text-sm">
                        <button
                          className="text-danger"
                          disabled={busy}
                          onClick={() => void remove(item)}
                        >
                          Confirm delete
                        </button>
                        <button onClick={() => setDeleteId("")}>Cancel</button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          disabled={!!copying || !online}
                          onClick={() => void copy(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-50"
                        >
                          <Copy size={14} />
                          {copying === item.id
                            ? "Copying…"
                            : item.kind === "image"
                              ? "Copy image"
                              : "Copy"}
                        </button>
                        {item.kind === "link" && isLink(item.content) && (
                          <a
                            href={item.content}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-border px-2 py-1 text-xs"
                          >
                            Open
                          </a>
                        )}
                        {item.kind === "image" && (
                          <button
                            className="rounded-lg border border-border px-2 py-1 text-xs"
                            onClick={() => {
                              void inbox
                                .downloadImage(item.content)
                                .then((blob) => {
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement("a");
                                  a.href = url;
                                  a.download =
                                    item.content.split("/").pop() || "image";
                                  a.click();
                                  window.setTimeout(
                                    () => URL.revokeObjectURL(url),
                                    1000,
                                  );
                                })
                                .catch(() => setNotice("Download failed."));
                            }}
                          >
                            Download
                          </button>
                        )}
                        <button
                          aria-label="Delete item"
                          className="ml-auto rounded-lg p-1 text-danger hover:bg-muted"
                          onClick={() => setDeleteId(item.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        </>
      )}
      {(notice || (!session && error)) && (
        <p role="status" className="mt-3 rounded-lg bg-muted p-2 text-sm">
          {notice || error}
        </p>
      )}
    </main>
  );
}
