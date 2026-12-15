import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Inbox from "@/features/inbox/inbox";
export default async function InboxPage() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
    redirect("/login");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return <Inbox userId={data.user.id} email={data.user.email ?? "Account"} />;
}
