import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  const sp = await searchParams;
  const nextPath = typeof sp.next === "string" ? sp.next : "";

  if (user) {
    redirect(nextPath || "/");
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0B0B0D] lg:bg-[#F5F5F7]">
      <Navbar />
      <main className="flex flex-1 flex-col">
        <LoginForm nextPath={nextPath} />
      </main>
      <Footer />
    </div>
  );
}
