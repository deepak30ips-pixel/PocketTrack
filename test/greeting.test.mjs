import assert from "node:assert/strict";
import { test } from "node:test";

import {
  FALLBACK_GREETING_NAME,
  firstNameFromEmail,
  firstNameFromFullName,
  greetingHeadline,
  greetingName,
} from "../src/lib/greeting.ts";

// ------------------------------------------------------------- full names

test("firstNameFromFullName takes the first word of a full name", () => {
  assert.equal(firstNameFromFullName("Deepak Rakesh"), "Deepak");
  assert.equal(firstNameFromFullName("Deepak Rakesh Kumar"), "Deepak");
});

test("firstNameFromFullName keeps a single name as it is", () => {
  assert.equal(firstNameFromFullName("Deepak"), "Deepak");
});

test("firstNameFromFullName ignores surrounding whitespace", () => {
  assert.equal(firstNameFromFullName("  Deepak   Rakesh  "), "Deepak");
});

test("firstNameFromFullName capitalises a lower-case first name", () => {
  assert.equal(firstNameFromFullName("deepak rakesh"), "Deepak");
});

test("firstNameFromFullName drops trailing punctuation", () => {
  assert.equal(firstNameFromFullName("Rakesh, Deepak"), "Rakesh");
});

test("firstNameFromFullName drops a numeric tag on the first word", () => {
  assert.equal(firstNameFromFullName("Deepak30ips"), "Deepak");
  assert.equal(firstNameFromFullName("Deepak30ips Rakesh"), "Deepak");
  assert.equal(firstNameFromFullName("deepak30ips"), "Deepak");
});

test("firstNameFromFullName keeps trailing text that is not a numeric tag", () => {
  assert.equal(firstNameFromFullName("Deepakxyz"), "Deepakxyz");
});

test("firstNameFromFullName returns null without a usable name", () => {
  assert.equal(firstNameFromFullName(""), null);
  assert.equal(firstNameFromFullName("   "), null);
  assert.equal(firstNameFromFullName(null), null);
  assert.equal(firstNameFromFullName(undefined), null);
});

// ---------------------------------------------------------- email fallbacks

test("firstNameFromEmail uses the local part of the email", () => {
  assert.equal(firstNameFromEmail("deepak@example.com"), "Deepak");
  assert.equal(firstNameFromEmail("Deepak@example.com"), "Deepak");
});

test("firstNameFromEmail splits the local part on dots and underscores", () => {
  assert.equal(firstNameFromEmail("deepak.rakesh@example.com"), "Deepak");
  assert.equal(firstNameFromEmail("deepak_rakesh@example.com"), "Deepak");
  assert.equal(firstNameFromEmail("deepak-rakesh@example.com"), "Deepak");
  assert.equal(firstNameFromEmail("deepak+rakesh@example.com"), "Deepak");
});

test("firstNameFromEmail drops a numeric tag from the local part", () => {
  assert.equal(firstNameFromEmail("Deepak30ips@example.com"), "Deepak");
  assert.equal(firstNameFromEmail("deepak30ips@example.com"), "Deepak");
  assert.equal(firstNameFromEmail("deepak2024@example.com"), "Deepak");
  assert.equal(firstNameFromEmail("Deepak30ips.rakesh@example.com"), "Deepak");
});

test("firstNameFromEmail skips empty local-part segments", () => {
  assert.equal(firstNameFromEmail(".deepak@example.com"), "Deepak");
});

test("firstNameFromEmail returns null for an ambiguous username", () => {
  assert.equal(firstNameFromEmail("x9k2m@example.com"), null);
  assert.equal(firstNameFromEmail("12345@example.com"), null);
  assert.equal(firstNameFromEmail("a1@example.com"), null);
  assert.equal(firstNameFromEmail("u_123@example.com"), null);
});

test("firstNameFromEmail keeps trailing text that is not a numeric tag", () => {
  assert.equal(firstNameFromEmail("deepakxyz@example.com"), "Deepakxyz");
});

test("firstNameFromEmail returns null without a usable name", () => {
  assert.equal(firstNameFromEmail(""), null);
  assert.equal(firstNameFromEmail("@example.com"), null);
  assert.equal(firstNameFromEmail(null), null);
  assert.equal(firstNameFromEmail(undefined), null);
});

// --------------------------------------------------------------- resolution

test("greetingName prefers the full name over the email", () => {
  assert.equal(
    greetingName({ fullName: "Deepak Rakesh", email: "rakesh@example.com" }),
    "Deepak",
  );
});

test("greetingName falls back to the email when there is no full name", () => {
  assert.equal(
    greetingName({ fullName: null, email: "deepak.rakesh@example.com" }),
    "Deepak",
  );
  assert.equal(
    greetingName({ fullName: "   ", email: "deepak_rakesh@example.com" }),
    "Deepak",
  );
  assert.equal(
    greetingName({ fullName: null, email: "Deepak30ips@example.com" }),
    "Deepak",
  );
});

test("greetingName falls back to 'there' when no name is available", () => {
  assert.equal(greetingName({}), FALLBACK_GREETING_NAME);
  assert.equal(greetingName({ fullName: null, email: null }), "there");
  assert.equal(greetingName(null), "there");
  assert.equal(greetingName(undefined), "there");
});

test("greetingName never returns a blank name", () => {
  assert.equal(greetingName({ fullName: "  ", email: "  " }), "there");
});

test("greetingName greets 'there' for an ambiguous email username", () => {
  assert.equal(
    greetingName({ fullName: null, email: "x9k2m@example.com" }),
    "there",
  );
});

// ----------------------------------------------------------------- headline

test("greetingHeadline greets the user by their first name", () => {
  assert.equal(
    greetingHeadline("Deepak"),
    "Hi Deepak, here's your money at a glance",
  );
});

test("greetingHeadline greets 'there' when there is no name", () => {
  assert.equal(
    greetingHeadline(FALLBACK_GREETING_NAME),
    "Hi there, here's your money at a glance",
  );
  assert.equal(
    greetingHeadline(""),
    "Hi there, here's your money at a glance",
  );
  assert.equal(
    greetingHeadline(null),
    "Hi there, here's your money at a glance",
  );
});

test("greetingHeadline combines with the resolved name", () => {
  const name = greetingName({
    fullName: "Deepak Rakesh",
    email: "deepak.rakesh@example.com",
  });

  assert.equal(
    greetingHeadline(name),
    "Hi Deepak, here's your money at a glance",
  );
});

test("greetingHeadline greets Deepak for a tagged email username", () => {
  const name = greetingName({
    fullName: null,
    email: "Deepak30ips@example.com",
  });

  assert.equal(
    greetingHeadline(name),
    "Hi Deepak, here's your money at a glance",
  );
});
