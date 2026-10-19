import type { Metadata } from "next";
import AuthForm from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Sign up — PocketTrack",
  description: "Create a PocketTrack account to track income, expenses, and budgets.",
};

export default function SignUpPage() {
  return <AuthForm mode="signup" />;
}
