"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  fetchItems,
  createItem,
  deleteItem,
} from "@/features/inbox/remote-items";
import { AccountMenu } from "@/features/auth/account-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "@tanstack/react-form";
import {
  Copy,
  EllipsisVertical,
  ExternalLink,
  Inbox,
  Link2,
  Trash2,
  Type,
} from "lucide-react";

import { isLink, copyItem } from "@/features/inbox/items";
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

  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedId]);
  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "connected" | "offline"
  >("connecting");
  const [deleteId, setDeleteId] = useState<string | null>(null);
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
    mutationFn: (content: string) => createItem(userId, content),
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
      if (!content) return;
      try {
        await create.mutateAsync(content);
        form.reset();
      } catch {
        /* Mutation feedback is shown above. */
      }
    },
  });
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
              <span role="status"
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
              onSubmit={(event) => {
                event.preventDefault();
                form.handleSubmit();
              }}
            >
              <form.Field name="content">
                {(field) => (
                  <textarea
                    aria-label="Text or link to share"
                    className="min-h-28 w-full resize-y bg-transparent px-1 py-1 outline-none placeholder:text-muted-foreground"
                    placeholder="Paste text or link..."
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                )}
              </form.Field>
              <div className="flex justify-end">
                <form.Subscribe
                  selector={(state) => ({
                    content: state.values.content,
                    submitting: state.isSubmitting,
                  })}
                >
                  {({ content, submitting }) => (
                    <button
                      disabled={!content?.trim() || submitting}
                      className="w-full rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:w-auto"
                    >
                      {submitting ? "Sharing..." : "Share item"}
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
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-border p-3.5 sm:flex-nowrap"
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
                        {item.kind === "link" ? (
                          <Link2 size={20} />
                        ) : (
                          <Type size={20} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-auto">
                        <p className="[overflow-wrap:anywhere] whitespace-pre-wrap font-medium leading-snug">
                          {item.content}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {new Date(item.createdAt).toLocaleString(undefined, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </p>
                      </div>
                      <div className="ml-auto flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => copy(item.id, item.content)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <Copy size={16} />
                          {copiedId === item.id ? "Copied" : "Copy"}
                        </button>
                        <details className="relative">
                          <summary
                            aria-label="Item actions"
                            className="flex size-10 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            <EllipsisVertical size={19} />
                          </summary>
                          <div className="absolute right-0 z-10 mt-1 w-40 rounded-xl border border-border bg-surface p-1 shadow-lg">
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
                onClick={() => remove.mutate(deleteId)}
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
