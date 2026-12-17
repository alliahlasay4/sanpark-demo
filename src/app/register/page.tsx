import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RegisterForm } from "@/components/RegisterForm";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/explore");
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0B0B0D] lg:bg-[#F5F5F7]">
      <Navbar />
      <main className="flex flex-1 flex-col">
        <RegisterForm />
      </main>
      <Footer />
    </div>
  );
}
