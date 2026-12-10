"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function MembersSettingsRedirect() {
  const router = useRouter();
  const { data: wsData, isLoading } = useSWR<any>("/api/workspaces", fetcher);

  useEffect(() => {
    if (!wsData) return;
    const workspaces = Array.isArray(wsData) ? wsData : wsData.workspaces || [];
    if (workspaces.length > 0) {
      router.replace(`/${workspaces[0]._id}/settings/members`);
    } else {
      router.replace("/");
    }
  }, [wsData, router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[300px] text-[#94a3b8] gap-3">
      <div className="w-7 h-7 rounded-full border-2 border-[#10b981] border-t-transparent animate-spin" />
      <p className="text-xs">Loading workspace members...</p>
    </div>
  );
}
