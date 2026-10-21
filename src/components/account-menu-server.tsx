import AccountMenu from "@/components/account-menu";
import { getCurrentUserEmail } from "@/lib/auth/current-user";

export default async function AccountMenuServer() {
  const email = await getCurrentUserEmail();

  return <AccountMenu email={email} />;
}
