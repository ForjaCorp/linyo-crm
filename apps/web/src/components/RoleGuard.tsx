"use client";

import { useAuth } from "@/context/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles: Array<"ADMIN" | "MANAGER" | "SELLER">;
}

export function RoleGuard({ children, allowedRoles }: RoleGuardProps) {
  const { activeWorkspace, isReady } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isReady && activeWorkspace) {
      if (!allowedRoles.includes(activeWorkspace.role)) {
        router.replace("/dashboard");
      }
    }
  }, [activeWorkspace, isReady, allowedRoles, router]);

  if (!isReady || !activeWorkspace || !allowedRoles.includes(activeWorkspace.role)) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}
