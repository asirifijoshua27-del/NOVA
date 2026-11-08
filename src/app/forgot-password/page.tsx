import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import ForgotPasswordForm from "./ForgotPasswordForm";

export const metadata: Metadata = { title: "Reset Password" };

export default function ForgotPasswordPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 sm:px-6">
      <h1 className="mb-2 text-3xl font-extrabold">Reset your password</h1>
      <p className="mb-8 max-w-sm text-center text-sm text-white/60">
        Enter your email and we&apos;ll send you a link to set a new password.
      </p>
      <ForgotPasswordForm />
    </div>
  );
}
