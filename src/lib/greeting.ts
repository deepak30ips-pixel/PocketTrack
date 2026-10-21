// Personalises the dashboard greeting with the signed-in user's own name.
//
// PocketTrack has no profiles table: everything the greeting can use comes from
// the Supabase session — the user's own metadata (full name) and the sign-in
// email. The rules below are pure so they can be tested without a network call
// and without touching the database.

// Used when neither the full name nor the email yields a usable name.
export const FALLBACK_GREETING_NAME = "there";

// Separators that commonly join the parts of a name inside an email local part
// ("deepak.rakesh@example.com", "deepak_rakesh@example.com").
const EMAIL_NAME_SEPARATORS = /[._+\-\s]+/;

// Punctuation that can trail a name ("Rakesh," -> "Rakesh").
const TRAILING_PUNCTUATION = /[.,;:!?"'()]+$/;

// The leading run of letters of a word, plus whatever follows it.
const LEADING_ALPHABETIC_RUN = /^([A-Za-z]+)(.*)$/;

// A numeric tag at the end of a username ("Deepak30", "Deepak30ips").
const NUMERIC_TAG = /^\d/;

// Shortest plain word that still reads as a name on its own.
const MIN_PLAIN_NAME_LENGTH = 2;

// Shortest leading word that still reads as a name once a numeric tag has
// been cut off — one letter is not enough to be sure.
const MIN_TAGGED_NAME_LENGTH = 3;

export type GreetingProfile = {
  /** Sign-in email of the signed-in user. */
  email?: string | null;
  /** Full name as stored in the user's Supabase metadata. */
  fullName?: string | null;
};

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Cuts a numeric tag off a word: "Deepak30ips" -> "Deepak".
 *
 * Only a tag that starts with a digit is removed, so arbitrary trailing text
 * is never chopped off, and the leading word has to be long enough to still
 * read as a name on its own.
 */
function trimNumericTag(word: string): string | null {
  const match = LEADING_ALPHABETIC_RUN.exec(word);
  if (!match) return null;

  const [, alpha, suffix] = match;
  if (!alpha || suffix === "") return null;
  if (!NUMERIC_TAG.test(suffix)) return null;
  if (alpha.length < MIN_TAGGED_NAME_LENGTH) return null;

  return alpha;
}

/**
 * The first word of a full name: "Deepak Rakesh" -> "Deepak".
 * Returns null when there is no usable name.
 */
export function firstNameFromFullName(
  fullName: string | null | undefined,
): string | null {
  if (typeof fullName !== "string") return null;

  const [head] = fullName.trim().split(/\s+/);
  if (!head) return null;

  const cleaned = head.replace(TRAILING_PUNCTUATION, "");
  if (!cleaned) return null;

  // The full name is the user's own statement of their name, so it is kept as
  // it is — apart from a numeric tag on the first word.
  return capitalize(trimNumericTag(cleaned) ?? cleaned);
}

/**
 * The name carried by a single segment of an email local part:
 * "deepak" -> "Deepak", "Deepak30ips" -> "Deepak".
 * Returns null when the segment does not read as a name with confidence.
 */
function firstNameFromEmailSegment(segment: string): string | null {
  const match = LEADING_ALPHABETIC_RUN.exec(segment);
  if (!match) return null;

  const [, alpha, suffix] = match;
  if (!alpha) return null;

  // A plain word: "deepak" -> "Deepak".
  if (suffix === "") {
    return alpha.length >= MIN_PLAIN_NAME_LENGTH ? capitalize(alpha) : null;
  }

  // A name carrying a numeric tag: "Deepak30ips" -> "Deepak".
  const tagged = trimNumericTag(segment);
  return tagged ? capitalize(tagged) : null;
}

/**
 * The first name inside the local part of an email address: it takes the part
 * before the first separator and reads it as a name — "deepak.rakesh" and
 * "deepak_rakesh" both give "Deepak", and "Deepak30ips" gives "Deepak".
 * Returns null when no segment reads as a name with confidence.
 */
export function firstNameFromEmail(
  email: string | null | undefined,
): string | null {
  if (typeof email !== "string") return null;

  const [local] = email.split("@");
  if (!local) return null;

  const segments = local.split(EMAIL_NAME_SEPARATORS).filter(Boolean);
  for (const segment of segments) {
    const name = firstNameFromEmailSegment(segment);
    if (name) return name;
  }

  return null;
}

/**
 * The name to greet the signed-in user with: their first name, falling back to
 * the email local part and finally to "there".
 */
export function greetingName(
  profile: GreetingProfile | null | undefined,
): string {
  return (
    firstNameFromFullName(profile?.fullName) ??
    firstNameFromEmail(profile?.email) ??
    FALLBACK_GREETING_NAME
  );
}

/** The dashboard headline for a given name. */
export function greetingHeadline(name: string | null | undefined): string {
  const resolved = typeof name === "string" ? name.trim() : "";

  return `Hi ${resolved || FALLBACK_GREETING_NAME}, here's your money at a glance`;
}
