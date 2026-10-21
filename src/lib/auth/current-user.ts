import { greetingName } from "@/lib/greeting";
import { createClient } from "@/lib/supabase/server";

// Keys Supabase and the common OAuth providers use for the user's name, most
// specific first: a full name, the name a provider sends, then the first name.
const FULL_NAME_KEYS = ["full_name", "name", "given_name"];

export type CurrentUser = {
  email: string | null;
  fullName: string | null;
};

function readFullName(
  metadata: Record<string, unknown> | undefined,
): string | null {
  if (!metadata) return null;

  for (const key of FULL_NAME_KEYS) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim() !== "") return value;
  }

  return null;
}

// Reads the signed-in user's session.
//
// A Supabase session read is both request- and time-dependent: it reads the
// session cookie and, while validating it, compares the token's expiry against
// the current clock (Date.now()). Under Cache Components that synchronous
// clock read is treated as unstable IO and triggers a prerender error. Wrapping
// the read in `use cache: private` is the documented scope for session reads:
// it may read cookies()/headers(), runs at request time, and is excluded from
// the static shell.
//
// Every caller in a request shares this one entry, so the session is validated
// once per request no matter how many pieces of the UI need it.
export async function getCurrentUser(): Promise<CurrentUser> {
  "use cache: private";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return {
    email: user?.email ?? null,
    fullName: readFullName(user?.user_metadata),
  };
}

// Reads the signed-in user's email.
export async function getCurrentUserEmail(): Promise<string | null> {
  const { email } = await getCurrentUser();

  return email;
}

// Reads the name to greet the signed-in user with: the first name from their
// Supabase metadata, falling back to the email local part and then to "there".
export async function getCurrentUserDisplayName(): Promise<string> {
  const { email, fullName } = await getCurrentUser();

  return greetingName({ email, fullName });
}
