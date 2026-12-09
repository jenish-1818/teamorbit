import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { AppSidebar } from "@/components/sidebar/AppSidebar";
import { AppHeader } from "@/components/layout/AppHeader";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  return (
    <div
      className="flex h-screen overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: "var(--bg-app)",
        color: "var(--text-primary)",
      }}
    >
      <AppSidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <AppHeader />
        <main
          className="flex-1 overflow-auto transition-colors duration-200"
          style={{
            backgroundColor: "var(--bg-app)",
            color: "var(--text-primary)",
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
