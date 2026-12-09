"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Users, Palette, Shield, Sliders } from "lucide-react";
import useSWR from "swr";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: wsData } = useSWR<any>("/api/workspaces", fetcher);
  const workspaces = Array.isArray(wsData) ? wsData : wsData?.workspaces || [];
  const activeWsId = workspaces[0]?._id;

  const settingsTabs = [
    {
      href: activeWsId ? `/${activeWsId}/settings` : "/settings/general",
      label: "General",
      icon: Sliders,
    },
    {
      href: activeWsId ? `/${activeWsId}/settings/members` : "/settings/members",
      label: "Members",
      icon: Users,
    },
    { href: "/settings/theme", label: "Theme", icon: Palette },
  ];

  return (
    <div
      className="min-h-full flex p-6 gap-8 transition-colors duration-200"
      style={{
        backgroundColor: "var(--bg-app)",
        color: "var(--text-primary)",
      }}
    >
      {/* Settings Navigation Sidebar */}
      <div className="w-56 shrink-0 space-y-1">
        <h2
          className="text-xs font-bold uppercase tracking-wider px-3 mb-3"
          style={{ color: "var(--text-muted)" }}
        >
          Workspace Settings
        </h2>
        {settingsTabs.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(href);

          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                isActive ? "font-semibold" : "hover:opacity-90"
              }`}
              style={{
                backgroundColor: isActive ? "var(--bg-surface-hover)" : "transparent",
                color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
                border: isActive ? "1px solid var(--border-color)" : "1px solid transparent",
              }}
            >
              <Icon size={16} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>

      {/* Main Settings Body */}
      <div className="flex-1 max-w-4xl space-y-6">{children}</div>
    </div>
  );
}
