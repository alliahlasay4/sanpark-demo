import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { verifyCheckoutForBooking } from "@/lib/payments";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

export default async function CheckoutReturnPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const { bookingId } = await params;

  try {
    const result = await verifyCheckoutForBooking(bookingId);
    if (result.paid) {
      redirect(`/bookings/${bookingId}?paid=1`);
    }
  } catch (err) {
    // Next.js redirect throws NEXT_REDIRECT; rethrow it
    if (
      err instanceof Error &&
      "digest" in err &&
      typeof (err as { digest?: string }).digest === "string" &&
      (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      throw err;
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-lg flex-1 px-4 py-14 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">
            Payment is still pending
          </h1>
          <p className="mt-2 text-base text-slate-600">
            We have not received payment confirmation yet. You can return to checkout to complete your test payment.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link
              href={`/checkout/${bookingId}`}
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-teal-700 px-5 py-2.5 text-base font-semibold text-white hover:bg-teal-800"
            >
              Return to Checkout
            </Link>
            <Link
              href="/bookings"
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-slate-300 px-5 py-2.5 text-base font-medium text-slate-700 hover:bg-slate-50"
            >
              Go to My Bookings
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
