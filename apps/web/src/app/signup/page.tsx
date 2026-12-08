"use client";

import { LinyoBrand } from "@/components/LinyoBrand";
import { useAuth } from "@/context/auth-context";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/select-workspace");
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
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });
      if (signUpError) throw signUpError;
      setMessage("Cadastro realizado com sucesso! Faça login na tela seguinte.");
      setTimeout(() => {
        router.push("/login");
      }, 3000);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Ocorreu um erro. Tente novamente.";
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4 relative overflow-hidden font-sans">
      <div className="w-full max-w-md space-y-8 bubble border border-line bg-surface/20  p-8  relative z-10">
        <div className="text-center">
          <div className="relative inline-block mb-3">
            <LinyoBrand />
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-2 text-sm text-ink font-medium tracking-wide">
            <span>by</span>
            <img
              src="/forja-assets/forjacorp-logo.svg"
              alt="Forja Corp Logo"
              className="h-4.5 w-auto opacity-95"
            />
          </div>
          <p className="mt-5 text-sm text-ink">Crie sua conta para começar</p>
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
                className="h-11 w-full bubble border border-line bg-surface/65 px-4 text-ink placeholder-ink-soft/50 focus:border-action focus:outline-none focus:ring-1 focus:ring-action transition-all text-sm"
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
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full bubble border border-line bg-surface/65 px-4 text-ink placeholder-ink-soft/50 focus:border-action focus:outline-none focus:ring-1 focus:ring-action transition-all text-sm"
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
              ) : (
                "Cadastrar"
              )}
            </button>
          </div>
        </form>

        <div className="text-center mt-4">
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="text-sm font-medium text-ink hover:text-ink-hover hover:underline focus:outline-none transition-colors"
          >
            Já tem uma conta? Faça login
          </button>
        </div>
      </div>
    </main>
  );
}
