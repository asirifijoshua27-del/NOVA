import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import RegisterForm from "./RegisterForm";

export const metadata: Metadata = { title: "Register" };

export default function RegisterPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 sm:px-6">
      <h1 className="mb-8 text-3xl font-extrabold">Create your account</h1>
      <RegisterForm />
    </div>
  );
}
