import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import ResetPasswordForm from "./ResetPasswordForm";

export const metadata: Metadata = { title: "Set New Password" };

export default function ResetPasswordPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 sm:px-6">
      <h1 className="mb-8 text-3xl font-extrabold">Set a new password</h1>
      <ResetPasswordForm />
    </div>
  );
}
