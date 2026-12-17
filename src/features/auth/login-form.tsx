"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

const signUpSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
});
const signInSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
export default function AuthPage({
  confirmationError = false,
}: {
  confirmationError?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState(
    confirmationError
      ? "The confirmation link is invalid or expired. Request a new confirmation email."
      : "",
  );
  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onSubmit: mode === "signin" ? signInSchema : signUpSchema },
    onSubmit: async ({ value }) => {
      setMessage("");
      try {
        const supabase = createClient();
        const result =
          mode === "signin"
            ? await supabase.auth.signInWithPassword(value)
            : await supabase.auth.signUp({
                ...value,
                options: {
                  emailRedirectTo: `${window.location.origin}/auth/callback`,
                },
              });
        if (result.error) {
          setMessage(
            mode === "signin"
              ? "Sign in failed. Check your email and password."
              : "Could not create your account. Check your details and try again.",
          );
          return;
        }
        if (!result.data.session) {
          setMessage("Check your email for a confirmation link, then sign in.");
          return;
        }
        router.replace("/inbox");
        router.refresh();
      } catch {
        setMessage(
          "Authentication is unavailable. Check your Supabase configuration and try again.",
        );
      }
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
            const values = new FormData(event.currentTarget);
            form.setFieldValue("email", String(values.get("email") ?? ""));
            form.setFieldValue("password", String(values.get("password") ?? ""));
            void form.handleSubmit();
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
                    name="email"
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
                    name="password"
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
            selector={(state) => [state.isSubmitting]}
          >
            {([submitting]) => (
              <button
                disabled={submitting}
                className="min-h-11 w-full rounded-lg bg-primary font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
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
          onClick={() => {
            form.reset();
            setMessage("");
            setMode(mode === "signin" ? "signup" : "signin");
          }}
          className="mt-5 w-full text-center text-sm text-primary underline-offset-4 hover:underline"
        >
          {mode === "signin"
            ? "Need an account? Sign up"
            : "Have an account? Sign in"}
        </button>
        <p
          role="status"
          className="mt-5 text-center text-sm text-muted-foreground"
        >
          {message}
        </p>
      </div>
    </main>
  );
}
