import type { Metadata } from "next";
import AuthForm from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Sign in — PocketTrack",
  description: "Sign in to your PocketTrack account.",
};

export default function LoginPage() {
  return (
    <AuthForm
      mode="login"
      footer={
        <p className="mt-auto w-full px-4 pt-8 text-center text-xs text-slate-500">
          Created by <span className="font-medium text-brand-300">Deepak</span>
        </p>
      }
    />
  );
}
