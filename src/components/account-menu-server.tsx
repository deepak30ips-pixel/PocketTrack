import AccountMenu from "@/components/account-menu";
import { createClient } from "@/lib/supabase/server";

export default async function AccountMenuServer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return <AccountMenu email={user?.email ?? null} />;
}
