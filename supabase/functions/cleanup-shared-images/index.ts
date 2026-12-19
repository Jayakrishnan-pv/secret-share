import { createClient } from "npm:@supabase/supabase-js@2.120.1";

Deno.serve(async (request: Request) => {
  if (request.method !== "POST")
    return new Response("Method not allowed", { status: 405 });
  const token = request.headers.get("x-cleanup-token");
  if (!token) return new Response("Unauthorized", { status: 401 });
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return new Response("Configuration error", { status: 500 });
  const admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: valid, error: authError } = await admin.rpc(
    "verify_shared_image_cleanup_token",
    { token },
  );
  if (authError || !valid) return new Response("Unauthorized", { status: 401 });
  const { data: rows, error } = await admin
    .from("shared_items")
    .select("id,content")
    .eq("kind", "image")
    .lte("expires_at", new Date().toISOString())
    .limit(100);
  if (error) return new Response("Query failed", { status: 500 });
  let removed = 0;
  for (const row of rows) {
    const { error: storageError } = await admin.storage
      .from("shared-images")
      .remove([row.content, row.content + ".clipboard.png"]);
    if (storageError) continue;
    const { error: deleteError } = await admin
      .from("shared_items")
      .delete()
      .eq("id", row.id);
    if (!deleteError) removed++;
  }
  return Response.json(
    { removed, checked: rows.length },
    { status: removed === rows.length ? 200 : 500 },
  );
});
