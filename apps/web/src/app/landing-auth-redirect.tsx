"use client";

import { useAuth } from "@/context/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function LandingAuthRedirect() {
  const { user, activeWorkspace, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) router.replace(activeWorkspace ? "/dashboard" : "/select-workspace");
  }, [user, activeWorkspace, isLoading, router]);

  return null;
}
