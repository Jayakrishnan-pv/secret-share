"use client";
import { useState } from "react";
import Link from "next/link";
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

type Item = {
  id: string;
  content: string;
  kind: "text" | "link";
  createdAt: string;
};
const key = ["inbox"];
const initial: Item[] = [
  {
    id: "1",
    content: "Design system notes",
    kind: "text",
    createdAt: new Date().toISOString(),
  },
  {
    id: "2",
    content: "https://figma.com/file/abc123/Design-System",
    kind: "link",
    createdAt: new Date(Date.now() - 26 * 60000).toISOString(),
  },
  {
    id: "3",
    content: "Meeting notes for Friday",
    kind: "text",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];
function readItems(): Item[] {
  const saved = localStorage.getItem("share-items");
  if (!saved) return initial;
  try {
    return JSON.parse(saved) as Item[];
  } catch {
    throw new Error("Saved items could not be loaded.");
  }
}
function writeItems(items: Item[]) {
  localStorage.setItem("share-items", JSON.stringify(items));
  return items;
}
function isLink(value: string) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !/\s/.test(value)
    );
  } catch {
    return false;
  }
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
function Account() {
  return (
    <Link
      href="/auth"
      className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
    >
      Demo account <span aria-hidden="true">⌄</span>
    </Link>
  );
}
export default function InboxPage() {
  const client = useQueryClient();
  const [notice, setNotice] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const {
    data: items = [],
    isLoading,
    isError,
    error,
  } = useQuery({ queryKey: key, queryFn: readItems, retry: false });
  const create = useMutation({
    mutationFn: async (content: string) =>
      writeItems([
        {
          id: crypto.randomUUID(),
          content,
          kind: isLink(content) ? "link" : "text",
          createdAt: new Date().toISOString(),
        },
        ...readItems(),
      ]),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: key });
      setNotice("Item shared.");
    },
    onError: () => setNotice("Could not save the item. Please try again."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) =>
      writeItems(readItems().filter((item) => item.id !== id)),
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
  async function copy(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setNotice("Copied to clipboard.");
    } catch {
      setNotice("Copy failed. Please try again.");
    }
  }
  return (
    <div className="min-h-screen bg-background text-foreground lg:p-9">
      <div className="mx-auto min-h-screen max-w-[88rem] bg-surface shadow-sm lg:grid lg:min-h-[44rem] lg:grid-cols-[13.25rem_minmax(0,1fr)] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border">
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
            <Account />
          </div>
        </aside>
        <div className="min-w-0">
          <header className="flex items-center justify-between border-b border-border px-5 py-4 lg:hidden">
            <Logo />
            <Account />
          </header>
          <main className="mx-auto w-full max-w-[52rem] px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[clamp(1.5rem,3vw,2rem)] font-bold tracking-tight">
                Inbox
              </h1>
              <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-medium text-success">
                ● Demo mode
              </span>
            </div>
            <p className="mt-1 text-muted-foreground">
              Share text and links across your devices.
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
                      className="w-full rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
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
                        <p className="break-all font-semibold leading-snug">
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
                          onClick={() => copy(item.content)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <Copy size={16} />
                          Copy
                        </button>
                        <details className="relative">
                          <summary
                            aria-label="Item actions"
                            className="flex size-10 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            <EllipsisVertical size={19} />
                          </summary>
                          <div className="absolute right-0 z-10 mt-1 w-40 rounded-xl border border-border bg-surface p-1 shadow-lg">
                            {item.kind === "link" && (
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
              This removes it from this browser’s demo inbox.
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
                className="rounded-lg bg-danger px-4 py-2 text-white"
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
