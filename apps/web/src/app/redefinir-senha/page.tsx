"use client";

import { LinyoBrand } from "@/components/LinyoBrand";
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
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4 font-sans">
      <section className="w-full max-w-md space-y-7 bubble border border-line bg-surface/20 p-8 ">
        <header className="text-center">
          <a href="/" aria-label="Linyo, início">
            <LinyoBrand />
          </a>
          <h1 className="mt-6 font-heading text-2xl font-semibold text-ink">Criar nova senha</h1>
          <p className="mt-2 text-sm leading-6 text-ink">
            Escolha uma senha nova para acessar sua conta.
          </p>
        </header>

        {error && (
          <p
            role="alert"
            className="bubble border border-danger/50 bg-danger/10 p-3 text-sm text-danger"
          >
            {error}
          </p>
        )}
        {updated ? (
          <div className="space-y-4">
            <output className="block bubble border border-success/50 bg-success/10 p-4 text-sm leading-6 text-success">
              Senha atualizada. Você já pode entrar com a nova senha.
            </output>
            <a
              href="/login"
              className="flex min-h-11 items-center justify-center bubble bg-action px-4 text-sm font-semibold text-ink hover:bg-action-hover"
            >
              Ir para o login
            </a>
          </div>
        ) : (
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-sm font-semibold uppercase tracking-wider text-ink"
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
                className="h-11 w-full bubble border border-line bg-surface/65 px-4 text-sm text-ink focus:border-action focus:outline-none focus:ring-1 focus:ring-action"
              />
            </div>
            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-sm font-semibold uppercase tracking-wider text-ink"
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
                className="h-11 w-full bubble border border-line bg-surface/65 px-4 text-sm text-ink focus:border-action focus:outline-none focus:ring-1 focus:ring-action"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex min-h-11 w-full items-center justify-center bubble bg-action px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-action-hover focus:outline-none focus:ring-2 focus:ring-action disabled:opacity-50"
            >
              {loading ? "Salvando..." : "Salvar nova senha"}
            </button>
          </form>
        )}
        {!updated && (
          <a
            href="/login"
            className="flex items-center justify-center gap-2 text-sm text-ink hover:text-ink"
          >
            <ArrowLeft size={15} /> Voltar para o login
          </a>
        )}
      </section>
    </main>
  );
}
