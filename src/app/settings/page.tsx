import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SettingsClient } from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/settings");
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-12">
        <SettingsClient
          currentEmail={user.email}
          userName={user.name}
          userPhone={user.phone ?? ""}
          userRole={user.role}
        />
      </main>
      <Footer />
    </div>
  );
}
