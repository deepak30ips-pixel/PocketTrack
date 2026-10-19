import type { Metadata } from "next";
import AuthForm from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Sign in — PocketTrack",
  description: "Sign in to your PocketTrack account.",
};

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
