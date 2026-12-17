"use client";
import { useState } from "react";
import { ChevronDown, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
export function AccountMenu({ email }: { email: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function signOut() {
    setPending(true);
    try {
      const { error } = await createClient().auth.signOut();
      if (error) throw error;
      queryClient.clear();
      router.replace("/login");
      router.refresh();
    } catch {
      setError("Could not sign out. Please try again.");
      setPending(false);
    }
  }
  return (
    <details
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape") event.currentTarget.open = false;
      }}
    >
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
          <UserRound size={17} />
        </span>
        <span className="max-w-32 truncate sm:max-w-44 lg:max-w-24">{email}</span>
        <ChevronDown size={15} className="shrink-0" aria-hidden="true" />
      </summary>
      <div className="absolute bottom-full left-0 z-20 mb-2 min-w-48 rounded-lg border border-border bg-surface p-2 shadow-lg max-lg:bottom-auto max-lg:left-auto max-lg:right-0 max-lg:top-full">
        <button
          type="button"
          onClick={signOut}
          disabled={pending}
          className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
        >
          {pending ? "Signing out..." : "Sign out"}
        </button>
        {error && (
          <p role="alert" className="px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
