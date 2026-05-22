import React from "react";

export default function LinyoDocsHome() {
  const sections = [
    {
      title: "1. Documentação de Produto",
      description:
        "Define o escopo do MVP, as regras de negócios e os fluxos críticos de leads, contatos e WhatsApp.",
      docs: [
        {
          name: "01-commercial-summary.md",
          path: "docs/product/01-commercial-summary.md",
          label: "Resumo Comercial",
        },
        {
          name: "02-business-rules.md",
          path: "docs/product/02-business-rules.md",
          label: "Regras de Negócio",
        },
        {
          name: "03-data-model.md",
          path: "docs/product/03-data-model.md",
          label: "Modelo de Dados",
        },
        {
          name: "04-critical-flows.md",
          path: "docs/product/04-critical-flows.md",
          label: "Fluxos Críticos",
        },
        {
          name: "05-roadmap-post-mvp.md",
          path: "docs/product/05-roadmap-post-mvp.md",
          label: "Roadmap Pós-MVP",
        },
      ],
    },
    {
      title: "2. Documentação de Engenharia",
      description:
        "Descreve a arquitetura do monorepo modular, os ambientes de desenvolvimento e as diretrizes dos agentes IA.",
      docs: [
        {
          name: "01-architecture.md",
          path: "docs/engineering/01-architecture.md",
          label: "Arquitetura Técnica",
        },
        {
          name: "02-environments.md",
          path: "docs/engineering/02-environments.md",
          label: "Ambientes e Segredos",
        },
        {
          name: "03-mcp-setup.md",
          path: "docs/engineering/03-mcp-setup.md",
          label: "Setup do MCP",
        },
        {
          name: "04-agent-guidelines.md",
          path: "docs/engineering/04-agent-guidelines.md",
          label: "Diretrizes de Agentes",
        },
        {
          name: "05-versioning-and-releases.md",
          path: "docs/engineering/05-versioning-and-releases.md",
          label: "Versões e Lançamentos",
        },
      ],
    },
    {
      title: "3. Backlog e Épicos",
      description:
        "O roadmap detalhado de desenvolvimento do MVP, do setup de fundação até o deploy final.",
      docs: [
        {
          name: "EPIC-00-foundation.md",
          path: "docs/backlog/EPIC-00-foundation.md",
          label: "Fundação Técnica",
        },
        {
          name: "EPIC-01-auth-workspaces.md",
          path: "docs/backlog/EPIC-01-auth-workspaces.md",
          label: "Auth e Workspaces",
        },
        {
          name: "EPIC-02-contacts-deals.md",
          path: "docs/backlog/EPIC-02-contacts-deals.md",
          label: "Contatos e Oportunidades",
        },
      ],
    },
  ];

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Header com gradiente moderno */}
      <header
        style={{
          background: "linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%)",
          color: "white",
          padding: "4rem 2rem",
          textAlign: "center",
          boxShadow: "0 4px 20px rgba(79, 70, 229, 0.15)",
        }}
      >
        <div style={{ maxWidth: "800px", margin: "0 auto" }}>
          <span
            style={{
              background: "rgba(255, 255, 255, 0.2)",
              padding: "0.25rem 0.75rem",
              borderRadius: "9999px",
              fontSize: "0.875rem",
              fontWeight: 500,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            Fundação Técnica • Fase B
          </span>
          <h1
            style={{ fontSize: "3rem", fontWeight: 800, marginTop: "1rem", marginBottom: "0.5rem" }}
          >
            Linyo CRM Docs
          </h1>
          <p style={{ fontSize: "1.25rem", opacity: 0.9, maxWidth: "600px", margin: "0 auto" }}>
            Portal temporário de documentação interna da fundação do Linyo CRM.
          </p>
        </div>
      </header>

      {/* Main Container */}
      <main
        style={{
          flex: 1,
          maxWidth: "1000px",
          width: "100%",
          margin: "0 auto",
          padding: "3rem 1.5rem",
        }}
      >
        {/* Callout Informativo Premium (Glassmorphic look) */}
        <div
          style={{
            background: "var(--card-bg)",
            borderLeft: "4px solid #4f46e5",
            padding: "1.5rem",
            borderRadius: "8px",
            marginBottom: "3rem",
            boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)",
          }}
        >
          <h3
            style={{
              margin: "0 0 0.5rem 0",
              color: "#4f46e5",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            💡 Nota de Desenvolvimento — EPIC-09
          </h3>
          <p style={{ margin: 0, fontSize: "0.95rem", lineHeight: "1.6", opacity: 0.85 }}>
            Para garantir uma fundação robusta e focar no que realmente importa nesta etapa, o app{" "}
            <code>apps/docs</code> foi simplificado para uma interface estática de alta fidelidade.
            A integração final com o{" "}
            <strong>Nextra 4 (compilação e renderização MDX automatizada)</strong> foi registrada
            como pendência e será totalmente retomada no <strong>EPIC-09</strong> (Fase de
            Documentação e Lançamento).
          </p>
        </div>

        {/* Grid de Seções de Documentos */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "2rem",
          }}
        >
          {sections.map((section) => (
            <div
              key={section.title}
              style={{
                background: "var(--card-bg)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                padding: "2rem",
                boxShadow: "0 4px 6px -1px rgba(0,0,0,0.02), 0 2px 4px -1px rgba(0,0,0,0.01)",
                transition: "transform 0.2s ease, box-shadow 0.2s ease",
              }}
            >
              <h2
                style={{
                  fontSize: "1.25rem",
                  fontWeight: 700,
                  marginBottom: "0.75rem",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {section.title}
              </h2>
              <p
                style={{
                  fontSize: "0.9rem",
                  opacity: 0.75,
                  marginBottom: "1.5rem",
                  lineHeight: "1.5",
                }}
              >
                {section.description}
              </p>

              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {section.docs.map((doc) => (
                  <li
                    key={doc.name}
                    style={{
                      padding: "0.75rem 0",
                      borderTop: "1px solid var(--border)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontWeight: 500, fontSize: "0.95rem" }}>{doc.label}</span>
                    <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
                      <code>{doc.name}</code>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer
        style={{
          background: "var(--card-bg)",
          borderTop: "1px solid var(--border)",
          padding: "2rem",
          textAlign: "center",
          fontSize: "0.875rem",
          opacity: 0.7,
        }}
      >
        <p>Linyo CRM © {new Date().getFullYear()} • Fundação Técnica • MVP</p>
      </footer>
    </div>
  );
}
