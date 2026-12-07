"use client";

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
      <div className="flex min-h-screen items-center justify-center bg-brand-purple-dark text-brand-white font-sans">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-brand-orange border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-brand-white-muted font-medium">Carregando...</p>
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
    <main className="flex min-h-screen items-center justify-center bg-brand-purple-dark p-4 relative overflow-hidden font-sans">
      {/* Background radial glow */}
      <div className="absolute -top-40 -left-40 w-[600px] h-[600px] bg-brand-purple/15 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] bg-brand-orange/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Brand code brackets backdrop */}
      <img
        src="/forja-assets/brackets-gradient.svg"
        alt="Tech backdrop"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[850px] opacity-15 pointer-events-none select-none"
      />

      <div className="w-full max-w-md space-y-8 rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-xl p-8 shadow-2xl relative z-10">
        <div className="text-center">
          <div className="relative inline-block mb-3">
            <h1 className="font-heading text-4xl font-bold text-brand-white tracking-tight leading-none">
              Linyo CRM
            </h1>
            <img
              src="/forja-assets/star-purple.svg"
              alt="Star Decor"
              className="absolute -top-3.5 -right-3.5 h-4 w-4 animate-pulse"
            />
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-2 text-xs text-brand-white-muted font-medium tracking-wide">
            <span>by</span>
            <img
              src="/forja-assets/forjacorp-logo.svg"
              alt="Forja Corp Logo"
              className="h-4.5 w-auto opacity-95"
            />
          </div>
          <p className="mt-5 text-sm text-brand-white-muted">
            {isSignUp ? "Crie sua conta para começar" : "Faça login para gerenciar suas vendas"}
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="rounded-xl bg-red-950/45 border border-red-900/50 p-3 text-sm text-red-200 backdrop-blur-sm">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl bg-emerald-950/45 border border-emerald-900/50 p-3 text-sm text-emerald-200 backdrop-blur-sm">
              {message}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="email-address"
                className="block text-xs font-semibold uppercase tracking-wider text-brand-white-muted mb-1.5"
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
                className="h-11 w-full rounded-xl border border-border-brand bg-brand-purple-dark/65 px-4 text-brand-white placeholder-brand-purple-muted/50 focus:border-brand-orange focus:outline-none focus:ring-1 focus:ring-brand-orange transition-all text-sm"
                placeholder="exemplo@linyo.com"
              />
            </div>
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-brand-white-muted mb-1.5"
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
                className="h-11 w-full rounded-xl border border-border-brand bg-brand-purple-dark/65 px-4 text-brand-white placeholder-brand-purple-muted/50 focus:border-brand-orange focus:outline-none focus:ring-1 focus:ring-brand-orange transition-all text-sm"
                placeholder="Sua senha secreta"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative flex w-full justify-center rounded-xl bg-gradient-to-r from-brand-orange to-amber-600 px-4 py-3 text-sm font-semibold text-brand-white hover:from-brand-orange-hover hover:to-amber-700 focus:outline-none focus:ring-2 focus:ring-brand-orange disabled:opacity-50 transition-all shadow-lg shadow-brand-orange/10 hover:shadow-brand-orange/20 cursor-pointer font-heading tracking-wide"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-brand-white border-t-transparent rounded-full animate-spin" />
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
              className="text-sm font-medium text-brand-white-muted hover:text-brand-orange hover:underline"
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
            className="text-sm font-medium text-brand-orange hover:text-brand-orange-hover hover:underline focus:outline-none transition-colors"
          >
            {isSignUp ? "Já tem uma conta? Faça login" : "Não tem uma conta? Cadastre-se"}
          </button>
        </div>
      </div>
    </main>
  );
}
