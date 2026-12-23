import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createClient as createTokenClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "@/lib/env";
import { prepareImage } from "@/features/inbox/prepare-image";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({ id: z.uuid(), wait: z.boolean().optional() });

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (
    (authorization && !token) ||
    (!token && request.headers.get("sec-fetch-site") === "cross-site") ||
    !request.headers.get("content-type")?.includes("application/json")
  ) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Invalid request" }, { status: 400 });

  const { url, publishableKey } = getSupabasePublicEnv();
  const supabase = token
    ? createTokenClient(url, publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      })
    : await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser(token);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { data: item, error } = await supabase
    .from("shared_items")
    .select("content")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .eq("kind", "image")
    .gt("expires_at", new Date().toISOString())
    .single();
  if (error || !item)
    return Response.json({ error: "Image unavailable" }, { status: 404 });

  const path = item.content;
  if (!parsed.data.wait) {
    after(async () => {
      try {
        await prepareImage(supabase, path);
      } catch {
        // Copy requests retry preparation if this best-effort task fails.
      }
    });
    return Response.json({ status: "preparing" }, { status: 202 });
  }
  try {
    const pngPath = await prepareImage(supabase, path);
    return Response.json({ path: pngPath });
  } catch {
    return Response.json({ error: "Could not prepare image" }, { status: 503 });
  }
}
