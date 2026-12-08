import { LinyoMark } from "@/components/LinyoMark";
import { ArrowRight, Check, MessageCircle, Users, Workflow } from "lucide-react";
import { LandingAuthRedirect } from "./landing-auth-redirect";
import styles from "./landing.module.css";

const features = [
  [
    "Conversas no mesmo lugar",
    "Veja as conversas de WhatsApp da equipe em uma inbox compartilhada.",
    "inbox",
  ],
  [
    "Funil fácil de acompanhar",
    "Organize oportunidades por etapa e veja o que está em andamento.",
    "pipeline",
  ],
  [
    "Contexto de cada contato",
    "Consulte dados e histórico do contato sem procurar em várias conversas.",
    "contact",
  ],
  [
    "Visão da operação",
    "Acompanhe leads, oportunidades e origem em relatórios comerciais.",
    "reports",
  ],
] as const;

const productShotDimensions = {
  inbox: { desktop: [1440, 1000], mobile: [390, 844] },
  pipeline: { desktop: [1440, 1007], mobile: [390, 946] },
  contact: { desktop: [1440, 1462], mobile: [390, 2386] },
  reports: { desktop: [1440, 1972], mobile: [390, 3935] },
} as const;

const faqs = [
  [
    "O Linyo é um CRM para WhatsApp?",
    "Sim. O Linyo reúne conversas de WhatsApp em uma inbox compartilhada e permite organizar contatos e oportunidades em um funil.",
  ],
  [
    "Preciso deixar de usar o WhatsApp?",
    "Não. O Linyo organiza conversas e oportunidades da equipe. A conexão do WhatsApp é feita por QR Code.",
  ],
  [
    "Posso importar meus contatos?",
    "O produto tem importação de leads por planilha. Confira os dados e o formato antes de importar.",
  ],
  [
    "O Linyo envia mensagens em massa?",
    "Não. O Linyo é um CRM para organizar conversas e oportunidades, não uma ferramenta de disparo em massa.",
  ],
  [
    "Como meus dados são separados dos de outras empresas?",
    "Os registros do CRM pertencem a um espaço de trabalho e o acesso é controlado por associação a esse espaço. Consulte a Política de Privacidade para detalhes sobre tratamento de dados.",
  ],
  [
    "Como funciona o suporte?",
    "Os canais e horários de suporte não estão publicados nesta página. Confirme a disponibilidade com a equipe antes de contratar.",
  ],
  [
    "Como começo a usar?",
    "Crie uma conta, configure seu espaço de trabalho e conecte o WhatsApp por QR Code nas configurações.",
  ],
  [
    "Quanto custa o Linyo?",
    "Os preços ainda não foram publicados. Fale com a equipe para saber sobre disponibilidade e condições.",
  ],
];

const structuredData = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Linyo",
    url: "https://app.linyo.forjacorp.com",
    logo: "https://app.linyo.forjacorp.com/icon.svg",
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Linyo",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description:
      "CRM para equipes pequenas que organizam conversas, contatos e oportunidades de vendas pelo WhatsApp.",
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  },
];

export default function LandingPage() {
  return (
    <main className={styles.page}>
      <LandingAuthRedirect />
      <header className={styles.header}>
        <a className={styles.brand} href="/" aria-label="Linyo, início">
          <LinyoMark className={styles.brandMark} boxed />
          <span>linyo</span>
        </a>
        <nav className={styles.nav} aria-label="Navegação principal">
          <a href="#como-ajuda">Como ajuda</a>
          <a href="#recursos">Recursos</a>
          <a href="#duvidas">Dúvidas</a>
        </nav>
        <div className={styles.headerActions}>
          <a className={styles.loginLink} href="/login">
            Entrar
          </a>
          <a className={styles.smallCta} href="/signup">
            Criar conta <ArrowRight size={16} />
          </a>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>
            <span /> CRM para pequenos negócios de serviço
          </p>
          <h1>
            Seu atendimento acontece no WhatsApp. <em>Seu time precisa de contexto.</em>
          </h1>
          <p className={styles.heroDescription}>
            Reúna conversas, contatos e oportunidades num fluxo que a equipe consegue acompanhar.
          </p>
          <div className={styles.heroActions}>
            <a className={styles.primaryCta} href="/signup">
              Conhecer o Linyo <ArrowRight size={17} />
            </a>
            <a className={styles.secondaryCta} href="#recursos">
              Ver como funciona
            </a>
          </div>
          <p className={styles.note}>Para equipes que vendem serviços pelo WhatsApp.</p>
        </div>
        <figure className={styles.heroImage}>
          <picture>
            <source
              srcSet="/product-shots/pipeline-desktop.webp"
              media="(min-width: 761px)"
              width={productShotDimensions.pipeline.desktop[0]}
              height={productShotDimensions.pipeline.desktop[1]}
            />
            <img
              src="/product-shots/pipeline-mobile.webp"
              alt="Funil do Linyo com oportunidades fictícias organizadas por etapa."
              width={productShotDimensions.pipeline.mobile[0]}
              height={productShotDimensions.pipeline.mobile[1]}
              fetchPriority="high"
            />
          </picture>
          <figcaption>Exemplo do funil comercial no Linyo</figcaption>
        </figure>
      </section>

      <section id="como-ajuda" className={styles.problem}>
        <p className={styles.sectionLabel}>O CLIENTE CHAMA. O TIME PRECISA SE ENTENDER.</p>
        <h2>
          Uma conversa começa no WhatsApp. <em>O acompanhamento pode continuar organizado.</em>
        </h2>
        <p>
          Quando mais de uma pessoa atende, fica difícil lembrar quem falou com cada cliente e qual
          é o próximo passo. O Linyo dá à equipe um lugar comum para acompanhar essas oportunidades.
        </p>
      </section>

      <section id="recursos" className={styles.features}>
        <div className={styles.featureIntro}>
          <p className={styles.sectionLabel}>UM FLUXO COMERCIAL MAIS CLARO</p>
          <h2>
            O essencial para acompanhar <em>cada oportunidade.</em>
          </h2>
          <p>Sem implantar um processo complicado antes de começar.</p>
        </div>
        <div className={styles.featureList}>
          {features.map(([title, description, image]) => {
            const dimensions = productShotDimensions[image];
            return (
              <article className={styles.feature} key={title}>
                <div className={styles.featureHeading}>
                  <span>
                    <Check size={17} />
                  </span>
                  <h3>{title}</h3>
                </div>
                <p>{description}</p>
                <picture>
                  <source
                    srcSet={`/product-shots/${image}-mobile.webp`}
                    media="(max-width: 760px)"
                    width={dimensions.mobile[0]}
                    height={dimensions.mobile[1]}
                  />
                  <img
                    src={`/product-shots/${image}-desktop.webp`}
                    alt={`${title}: tela real do Linyo com nomes fictícios.`}
                    width={dimensions.desktop[0]}
                    height={dimensions.desktop[1]}
                    loading="lazy"
                  />
                </picture>
              </article>
            );
          })}
        </div>
      </section>

      <section className={styles.objections}>
        <h2>Comece sem complicar a rotina.</h2>
        <div className={styles.objectionGrid}>
          <article>
            <MessageCircle />
            <h3>“Meu time já usa WhatsApp.”</h3>
            <p>O Linyo organiza o trabalho em torno das conversas que a equipe já atende.</p>
          </article>
          <article>
            <Users />
            <h3>“Vão usar mais uma ferramenta?”</h3>
            <p>A inbox compartilhada, o funil e os contatos ficam no mesmo espaço de trabalho.</p>
          </article>
          <article>
            <Workflow />
            <h3>“Preciso migrar tudo?”</h3>
            <p>
              Comece com novos leads ou importe uma planilha. Você escolhe o que organizar primeiro.
            </p>
          </article>
        </div>
        <p className={styles.whatsappNote}>
          A conexão é feita por QR Code. O Linyo não envia disparos em massa e não pode garantir que
          o WhatsApp nunca restrinja uma conta. Mantenha o uso de acordo com as regras do WhatsApp.
        </p>
      </section>

      <section id="duvidas" className={styles.faq}>
        <p className={styles.sectionLabel}>RESPOSTAS DIRETAS</p>
        <h2>Dúvidas sobre o Linyo</h2>
        <div>
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={styles.bottomCta}>
        <div>
          <p className={styles.sectionLabel}>CONHEÇA O FLUXO</p>
          <h2>Organize as vendas do seu time, uma conversa de cada vez.</h2>
        </div>
        <a className={styles.primaryCta} href="/signup">
          Criar conta <ArrowRight size={17} />
        </a>
      </section>
      <footer className={styles.footer}>
        <a className={styles.brand} href="/" aria-label="Linyo, início">
          <LinyoMark className={styles.brandMark} boxed />
          <span>linyo</span>
        </a>
        <p>CRM para equipes que vendem pelo WhatsApp.</p>
        <nav aria-label="Links legais">
          <a href="/termos">Termos de uso</a>
          <a href="/privacidade">Privacidade</a>
        </nav>
      </footer>
      {structuredData.map((schema) => (
        <script key={schema["@type"]} type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      ))}
    </main>
  );
}
