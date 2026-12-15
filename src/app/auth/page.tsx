"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

const schema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
});
export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [visible, setVisible] = useState(false);
  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onBlur: schema },
    onSubmit: async ({ value }) => {
      sessionStorage.setItem("share-demo-user", value.email);
      router.push("/");
    },
  });
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-lg sm:p-9">
        <div className="text-center">
          <span className="text-2xl font-bold">
            <span className="text-primary">◧</span> Share
          </span>
          <h1 className="mt-5 text-xl font-semibold">
            {mode === "signin" ? "Sign in" : "Create account"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Share text and links across your devices.
          </p>
        </div>
        <form
          className="mt-6 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit();
          }}
        >
          <form.Field name="email">
            {(field) => (
              <div>
                <label htmlFor="email" className="sr-only">
                  Email
                </label>
                <div className="flex items-center gap-3 rounded-lg border border-border px-3 focus-within:ring-2 focus-within:ring-ring">
                  <Mail size={18} />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="Email"
                    className="min-h-11 w-full outline-none"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </div>
                {field.state.meta.errors.map((error, i) => (
                  <p key={i} role="alert" className="mt-1 text-sm text-danger">
                    {String(error?.message ?? error)}
                  </p>
                ))}
              </div>
            )}
          </form.Field>
          <form.Field name="password">
            {(field) => (
              <div>
                <label htmlFor="password" className="sr-only">
                  Password
                </label>
                <div className="flex items-center gap-3 rounded-lg border border-border px-3 focus-within:ring-2 focus-within:ring-ring">
                  <LockKeyhole size={18} />
                  <input
                    id="password"
                    type={visible ? "text" : "password"}
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    placeholder="Password"
                    className="min-h-11 w-full outline-none"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Hide password" : "Show password"}
                    onClick={() => setVisible(!visible)}
                    className="p-2"
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {field.state.meta.errors.map((error, i) => (
                  <p key={i} role="alert" className="mt-1 text-sm text-danger">
                    {String(error?.message ?? error)}
                  </p>
                ))}
              </div>
            )}
          </form.Field>
          <form.Subscribe
            selector={(state) => [state.canSubmit, state.isSubmitting]}
          >
            {([canSubmit, submitting]) => (
              <button
                disabled={!canSubmit || submitting}
                className="min-h-11 w-full rounded-lg bg-primary font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {submitting
                  ? "Please wait..."
                  : mode === "signin"
                    ? "Sign in"
                    : "Sign up"}
              </button>
            )}
          </form.Subscribe>
        </form>
        <button
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="mt-5 w-full text-center text-sm text-primary underline-offset-4 hover:underline"
        >
          {mode === "signin"
            ? "Need an account? Sign up"
            : "Have an account? Sign in"}
        </button>
        <p className="mt-5 text-center text-xs text-muted-foreground">
          Demo access only. No account is created.
        </p>
      </div>
    </main>
  );
}
