import Link from "next/link";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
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
  if (user.role === Role.HOST) {
    redirect("/host");
  }
  if (user.role === Role.ADMIN) {
    redirect("/admin");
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
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <main className="mx-auto max-w-lg flex-1 px-4 py-14 text-center">
        <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-[#0B0B0D]">
            Payment is still pending
          </h1>
          <p className="mt-2 text-base text-zinc-600">
            We have not received payment confirmation yet. You can return to checkout to complete your payment.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link
              href={`/checkout/${bookingId}`}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#FE181A] px-6 py-2.5 text-base font-bold text-white hover:bg-[#D91012]"
            >
              Return to Checkout
            </Link>
            <Link
              href="/bookings"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-zinc-300 px-6 py-2.5 text-base font-semibold text-[#0B0B0D] hover:bg-zinc-50"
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
