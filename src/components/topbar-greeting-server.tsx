import { getCurrentUserDisplayName } from "@/lib/auth/current-user";
import { greetingHeadline } from "@/lib/greeting";

export default async function TopbarGreetingServer() {
  const name = await getCurrentUserDisplayName();

  return (
    <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
      {greetingHeadline(name)}
    </h1>
  );
}
