import type { Metadata } from "next";
import Link from "next/link";
import { finalizeTransactionIfPaid } from "@/lib/paystack";

export const metadata: Metadata = { title: "Confirming Payment" };
export const instant = false;

export default async function CheckoutCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const { reference, trxref } = await searchParams;
  const ref = reference ?? trxref;

  if (!ref) {
    return (
      <Result title="Something went wrong" message="No payment reference was provided." />
    );
  }

  try {
    const { purchaseId } = await finalizeTransactionIfPaid(ref);
    if (!purchaseId) {
      return <Result title="Something went wrong" message="We couldn't find that payment." />;
    }
    return (
      <Result
        title="Payment confirmed!"
        message="Your download is ready."
        href={`/dashboard/purchases/${purchaseId}`}
        linkLabel="View your order →"
      />
    );
  } catch (err) {
    console.error("Checkout callback failed:", err);
    return (
      <Result
        title="We couldn't confirm that payment"
        message="If Mobile Money or your card was charged, don't worry — we'll verify it automatically within a few minutes, or contact us on WhatsApp."
        href="/dashboard/purchases"
        linkLabel="Check your purchases →"
      />
    );
  }
}

function Result({
  title,
  message,
  href,
  linkLabel,
}: {
  title: string;
  message: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      <p className="mt-3 text-sm text-white/60">{message}</p>
      {href && linkLabel && (
        <Link href={href} className="mt-6 inline-block rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}
