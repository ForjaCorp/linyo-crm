"use client";

import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>();
  const { user, isLoading, apiFetch, refreshWorkspaces } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (isLoading || user || !token) return;
    const next = `/invite/${encodeURIComponent(token)}`;
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [isLoading, router, token, user]);

  useEffect(() => {
    if (isLoading || !user || !token || processing) return;
    setProcessing(true);
    void (async () => {
      try {
        const response = await apiFetch("/workspaces/invitations/accept", {
          method: "POST",
          body: JSON.stringify({ token }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Não foi possível aceitar o convite.");
        await refreshWorkspaces();
        router.replace("/select-workspace");
      } catch (acceptError) {
        setError(
          acceptError instanceof Error
            ? acceptError.message
            : "Não foi possível aceitar o convite.",
        );
      }
    })();
  }, [apiFetch, isLoading, processing, refreshWorkspaces, router, token, user]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-purple-dark p-4 text-brand-white">
      <section className="w-full max-w-md space-y-4 rounded-2xl border border-border-brand bg-brand-purple/20 p-8 text-center">
        <h1 className="font-heading text-2xl font-bold">Convite para o Linyo</h1>
        {error ? (
          <>
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
            <p className="text-sm text-brand-purple-muted">
              Confira se você entrou com o e-mail que recebeu este convite.
            </p>
            <Link
              href="/select-workspace"
              className="inline-block text-sm font-semibold text-brand-orange underline"
            >
              Voltar aos workspaces
            </Link>
          </>
        ) : (
          <p className="text-sm text-brand-purple-muted">
            {user ? "Validando e aceitando seu convite…" : "Redirecionando para entrar…"}
          </p>
        )}
      </section>
    </main>
  );
}
