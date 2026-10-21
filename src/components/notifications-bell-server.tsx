import NotificationsBell from "@/components/notifications-bell";
import { getCurrentUserEmail } from "@/lib/auth/current-user";

export default async function NotificationsBellServer() {
  const email = await getCurrentUserEmail();

  return <NotificationsBell email={email} />;
}
