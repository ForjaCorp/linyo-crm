"use client";

import { useAuth } from "@/context/auth-context";
import { Loader2 } from "lucide-react";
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
    <div className="flex min-h-screen items-center justify-center bg-brand-purple-dark text-brand-white font-sans">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-orange mx-auto mb-4" />
        <p className="text-brand-white-muted font-medium">Direcionando você para o Linyo CRM...</p>
      </div>
    </div>
  );
}
