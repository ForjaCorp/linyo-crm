"use client";

import { useAuth } from "@/context/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RootIndexPage() {
  const { user, activeWorkspace, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace("/login");
      } else if (!activeWorkspace) {
        router.replace("/select-workspace");
      } else {
        router.replace("/dashboard");
      }
    }
  }, [user, activeWorkspace, isLoading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
      <div className="text-center">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-400">Direcionando você para o Linyo CRM...</p>
      </div>
    </div>
  );
}
