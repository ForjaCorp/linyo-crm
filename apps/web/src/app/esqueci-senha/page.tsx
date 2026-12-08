"use client";

import { LinyoBrand } from "@/components/LinyoBrand";
import { getAuthErrorMessage } from "@/lib/auth-error-message";
import { supabase } from "@/lib/supabase";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      if (recoveryError) throw recoveryError;
      setSent(true);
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
          <h1 className="mt-6 font-heading text-2xl font-semibold text-ink">Recuperar senha</h1>
          <p className="mt-2 text-sm leading-6 text-ink">
            Informe o e-mail da sua conta para receber um link de redefinição.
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
        {sent ? (
          <output className="block bubble border border-success/50 bg-success/10 p-4 text-sm leading-6 text-success">
            Se o e-mail estiver cadastrado, você receberá um link para redefinir sua senha. Confira
            sua caixa de entrada.
          </output>
        ) : (
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="recovery-email"
                className="mb-1.5 block text-sm font-semibold uppercase tracking-wider text-ink"
              >
                E-mail
              </label>
              <input
                id="recovery-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-11 w-full bubble border border-line bg-surface/65 px-4 text-sm text-ink focus:border-action focus:outline-none focus:ring-1 focus:ring-action"
                placeholder="voce@empresa.com.br"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex min-h-11 w-full items-center justify-center bubble bg-action px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-action-hover focus:outline-none focus:ring-2 focus:ring-action disabled:opacity-50"
            >
              {loading ? "Enviando..." : "Enviar link de recuperação"}
            </button>
          </form>
        )}
        <a
          href="/login"
          className="flex items-center justify-center gap-2 text-sm text-ink hover:text-ink"
        >
          <ArrowLeft size={15} /> Voltar para o login
        </a>
      </section>
    </main>
  );
}
