import type { ReactNode } from "react";

export default function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-canvas px-5 py-10 text-ink sm:px-8">
      <article className="mx-auto max-w-3xl">
        <a href="/" className="font-heading text-xl font-semibold tracking-tight text-ink">
          Linyo
        </a>
        <div className="mt-10 bubble border border-line bg-surface/20 p-6 sm:p-10">
          <p className="inline-flex rounded-full border border-action/40 px-3 py-1 text-sm font-semibold text-ink">
            RASCUNHO PARA REVISÃO
          </p>
          <h1 className="mt-5 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm text-ink">
            Documento preliminar. Revise com apoio jurídico antes de publicar como versão final.
          </p>
          <div className="mt-9 space-y-8 text-sm leading-7 text-ink [&_h2]:mb-2 [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
            {children}
          </div>
          <p className="mt-10 border-t border-line pt-5 text-sm text-ink">
            Voltar para{" "}
            <a href="/" className="text-ink hover:underline">
              a página inicial
            </a>
            .
          </p>
        </div>
      </article>
    </main>
  );
}
