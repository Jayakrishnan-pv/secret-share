import { z } from "zod";

const supabasePublicSchema = z.object({
  url: z
    .url()
    .refine((value) => /^https?:\/\//.test(value), "Expected an HTTP(S) URL"),
  publishableKey: z.string().trim().min(1),
});

export function getSupabasePublicEnv() {
  const result = supabasePublicSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });

  if (!result.success) {
    throw new Error(
      "Supabase requires a valid NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  return result.data;
}
