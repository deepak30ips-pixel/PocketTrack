import { createClient } from "@/lib/supabase/server";

// Reads the signed-in user's email.
//
// A Supabase session read is both request- and time-dependent: it reads the
// session cookie and, while validating it, compares the token's expiry against
// the current clock (Date.now()). Under Cache Components that synchronous
// clock read is treated as unstable IO and triggers a prerender error. Wrapping
// the read in `use cache: private` is the documented scope for session reads:
// it may read cookies()/headers(), runs at request time, and is excluded from
// the static shell.
export async function getCurrentUserEmail(): Promise<string | null> {
  "use cache: private";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user?.email ?? null;
}
