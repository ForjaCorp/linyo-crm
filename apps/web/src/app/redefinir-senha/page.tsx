"use client";

import { getAuthErrorMessage } from "@/lib/auth-error-message";
import { supabase } from "@/lib/supabase";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password !== confirmation) {
      setError("As senhas não coincidem.");
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setUpdated(true);
    } catch (authError) {
      setError(getAuthErrorMessage(authError, false));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-purple-dark p-4 font-sans">
      <section className="w-full max-w-md space-y-7 rounded-2xl border border-border-brand bg-brand-purple/20 p-8 shadow-2xl">
        <header className="text-center">
          <a href="/" className="font-heading text-3xl font-bold tracking-tight text-brand-white">
            Linyo CRM
          </a>
          <h1 className="mt-6 font-heading text-2xl font-semibold text-brand-white">
            Criar nova senha
          </h1>
          <p className="mt-2 text-sm leading-6 text-brand-white-muted">
            Escolha uma senha nova para acessar sua conta.
          </p>
        </header>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-900/50 bg-red-950/45 p-3 text-sm text-red-200"
          >
            {error}
          </p>
        )}
        {updated ? (
          <div className="space-y-4">
            <output className="block rounded-xl border border-emerald-900/50 bg-emerald-950/45 p-4 text-sm leading-6 text-emerald-200">
              Senha atualizada. Você já pode entrar com a nova senha.
            </output>
            <a
              href="/login"
              className="flex min-h-11 items-center justify-center rounded-xl bg-brand-orange px-4 text-sm font-semibold text-brand-white hover:bg-brand-orange-hover"
            >
              Ir para o login
            </a>
          </div>
        ) : (
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-brand-white-muted"
              >
                Nova senha
              </label>
              <input
                id="new-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 w-full rounded-xl border border-border-brand bg-brand-purple-dark/65 px-4 text-sm text-brand-white focus:border-brand-orange focus:outline-none focus:ring-1 focus:ring-brand-orange"
              />
            </div>
            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-brand-white-muted"
              >
                Confirme a nova senha
              </label>
              <input
                id="confirm-password"
                name="confirmation"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                className="h-11 w-full rounded-xl border border-border-brand bg-brand-purple-dark/65 px-4 text-sm text-brand-white focus:border-brand-orange focus:outline-none focus:ring-1 focus:ring-brand-orange"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-orange px-4 py-3 text-sm font-semibold text-brand-white transition-colors hover:bg-brand-orange-hover focus:outline-none focus:ring-2 focus:ring-brand-orange disabled:opacity-50"
            >
              {loading ? "Salvando..." : "Salvar nova senha"}
            </button>
          </form>
        )}
        {!updated && (
          <a
            href="/login"
            className="flex items-center justify-center gap-2 text-sm text-brand-white-muted hover:text-brand-orange"
          >
            <ArrowLeft size={15} /> Voltar para o login
          </a>
        )}
      </section>
    </main>
  );
}
