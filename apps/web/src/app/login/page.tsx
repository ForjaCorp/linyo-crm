"use client";

import { LinyoMark } from "@/components/LinyoMark";
import { useAuth } from "@/context/auth-context";
import { getAuthErrorMessage } from "@/lib/auth-error-message";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) {
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(
        next && new URL(next, location.origin).origin === location.origin
          ? next
          : "/select-workspace",
      );
    }
  }, [user, isLoading, router]);

  if (isLoading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink font-sans">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-action border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-ink font-medium">Carregando...</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (isSignUp) {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpError) throw signUpError;
        setMessage("Cadastro realizado com sucesso! Verifique seu e-mail ou faça login.");
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        const next = new URLSearchParams(window.location.search).get("next");
        router.push(
          next && new URL(next, location.origin).origin === location.origin
            ? next
            : "/select-workspace",
        );
      }
    } catch (err) {
      setError(getAuthErrorMessage(err, isSignUp));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4 font-sans">
      <div className="w-full max-w-md space-y-8 bubble border border-line bg-surface p-6 sm:p-8">
        <div className="text-center">
          <div className="mb-3 flex items-center justify-center gap-2">
            <LinyoMark className="h-12 w-12" boxed />
            <h1 className="font-heading text-4xl font-semibold tracking-tight">linyo</h1>
          </div>
          <div className="flex items-center justify-center gap-2 text-sm text-ink-soft">
            <span>feito pela</span>
            <img src="/forja-assets/forjacorp-logo.svg" alt="Forja Corp" className="h-5 w-auto" />
          </div>
          <p className="mt-5 text-sm text-ink-soft">
            {isSignUp ? "Crie sua conta para começar" : "Faça login para gerenciar suas vendas"}
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bubble bg-danger/10 border border-danger/50 p-3 text-sm text-danger ">
              {error}
            </div>
          )}

          {message && (
            <div className="bubble bg-success/10 border border-success/50 p-3 text-sm text-success ">
              {message}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="email-address"
                className="block text-sm font-semibold uppercase tracking-wider text-ink mb-1.5"
              >
                E-mail
              </label>
              <input
                id="email-address"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field text-sm"
                placeholder="exemplo@linyo.com"
              />
            </div>
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-semibold uppercase tracking-wider text-ink mb-1.5"
              >
                Senha
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field text-sm"
                placeholder="Sua senha secreta"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full disabled:opacity-50"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-on-chrome border-t-transparent rounded-full animate-spin" />
              ) : isSignUp ? (
                "Cadastrar"
              ) : (
                "Entrar"
              )}
            </button>
          </div>
        </form>

        {!isSignUp && (
          <div className="text-center -mt-2">
            <a
              href="/esqueci-senha"
              className="text-sm font-medium text-ink hover:text-ink hover:underline"
            >
              Esqueceu sua senha?
            </a>
          </div>
        )}

        <div className="text-center mt-4">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError(null);
              setMessage(null);
            }}
            className="text-sm font-medium text-ink hover:text-ink-hover hover:underline focus:outline-none transition-colors"
          >
            {isSignUp ? "Já tem uma conta? Faça login" : "Não tem uma conta? Cadastre-se"}
          </button>
        </div>
      </div>
    </main>
  );
}
