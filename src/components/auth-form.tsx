"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";

const fieldClass =
  "w-full rounded-2xl bg-white/5 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-slate-500 focus:ring-2 focus:ring-brand-400/60";

type Mode = "login" | "signup";

const COPY: Record<
  Mode,
  { title: string; subtitle: string; submit: string; switchText: string; switchLabel: string; switchHref: string }
> = {
  login: {
    title: "Welcome back",
    subtitle: "Sign in to see your money at a glance",
    submit: "Sign in",
    switchText: "New to PocketTrack?",
    switchLabel: "Create an account",
    switchHref: "/signup",
  },
  signup: {
    title: "Create your account",
    subtitle: "Start tracking income, expenses, and budgets",
    submit: "Sign up",
    switchText: "Already have an account?",
    switchLabel: "Sign in",
    switchHref: "/login",
  },
};

export default function AuthForm({
  mode,
  footer,
}: {
  mode: Mode;
  // Optional note rendered in-flow below the card (e.g. the login page's
  // creator credit). In-flow, so it can never overlap the card.
  footer?: ReactNode;
}) {
  const router = useRouter();
  const copy = COPY[mode];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setPending(true);

    try {
      const supabase = createClient();

      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.push("/");
        router.refresh();
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });
      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      if (data.session) {
        router.push("/");
        router.refresh();
        return;
      }
      setNotice("Check your inbox to confirm your email, then sign in.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="glass w-full max-w-md animate-fade-up rounded-3xl p-8">
        <div className="text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-lg font-semibold text-navy-950">
            P
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">
            {copy.title}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{copy.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="text-xs font-medium text-slate-400">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className={`mt-1.5 ${fieldClass}`}
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="text-xs font-medium text-slate-400"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 6 characters"
              className={`mt-1.5 ${fieldClass}`}
            />
          </div>

          {error && (
            <p className="rounded-2xl bg-rose-400/10 px-4 py-2.5 text-sm text-rose-200 ring-1 ring-rose-400/20">
              {error}
            </p>
          )}

          {notice && (
            <p className="rounded-2xl bg-brand-400/10 px-4 py-2.5 text-sm text-brand-200 ring-1 ring-brand-400/20">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="mt-1 rounded-2xl bg-gradient-to-r from-brand-400 to-brand-500 px-4 py-3 text-sm font-semibold text-navy-950 transition hover:from-brand-300 hover:to-brand-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Please wait…" : copy.submit}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          {copy.switchText}{" "}
          <Link
            href={copy.switchHref}
            className="font-semibold text-brand-300 transition hover:text-brand-200"
          >
            {copy.switchLabel}
          </Link>
        </p>
      </div>

      {footer}
    </div>
  );
}
