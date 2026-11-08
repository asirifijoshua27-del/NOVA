import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Log In" };
export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const { next } = await searchParams;

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 sm:px-6">
      <h1 className="mb-8 text-3xl font-extrabold">Log in to your account</h1>
      <LoginForm next={next} />
    </div>
  );
}
