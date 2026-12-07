import type { ReactNode } from "react";

export default function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-brand-purple-dark px-5 py-10 text-brand-white sm:px-8">
      <article className="mx-auto max-w-3xl">
        <a href="/" className="font-heading text-xl font-semibold tracking-tight text-brand-white">
          Linyo
        </a>
        <div className="mt-10 rounded-2xl border border-border-brand bg-brand-purple/20 p-6 sm:p-10">
          <p className="inline-flex rounded-full border border-brand-orange/40 px-3 py-1 text-xs font-semibold text-brand-orange">
            RASCUNHO PARA REVISÃO
          </p>
          <h1 className="mt-5 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm text-brand-white-muted">
            Documento preliminar. Revise com apoio jurídico antes de publicar como versão final.
          </p>
          <div className="mt-9 space-y-8 text-sm leading-7 text-brand-white-muted [&_h2]:mb-2 [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-brand-white [&_strong]:text-brand-white [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
            {children}
          </div>
          <p className="mt-10 border-t border-border-brand pt-5 text-xs text-brand-white-muted">
            Voltar para{" "}
            <a href="/" className="text-brand-orange hover:underline">
              a página inicial
            </a>
            .
          </p>
        </div>
      </article>
    </main>
  );
}
