"use client";

import { useAuth } from "@/context/auth-context";
import { ArrowDown, ArrowRight, Check, MessageCircle, PanelsTopLeft, Workflow } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import styles from "./landing.module.css";

const benefits = [
  "Conversas do WhatsApp em uma inbox compartilhada",
  "Contatos e oportunidades organizados em um só lugar",
  "Funil visual para acompanhar cada negociação",
  "Entrada de leads conectada por webhooks",
];

export default function LandingPage() {
  const { user, activeWorkspace, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(activeWorkspace ? "/dashboard" : "/select-workspace");
    }
  }, [user, activeWorkspace, isLoading, router]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/" aria-label="Linyo, início">
          <span className={styles.brandMark}>l</span>
          <span>linyo</span>
        </a>
        <nav className={styles.nav} aria-label="Navegação principal">
          <a href="#como-ajuda">Como ajuda</a>
          <a href="#recursos">Recursos</a>
        </nav>
        <div className={styles.headerActions}>
          <a className={styles.loginLink} href="/login">
            Entrar
          </a>
          <a className={styles.smallCta} href="/signup">
            Criar conta <ArrowRight size={15} />
          </a>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>
            <span /> CRM para vendas pelo WhatsApp
          </p>
          <h1>
            Seu time vende pelo WhatsApp. <em>Organize tudo em um só lugar.</em>
          </h1>
          <p className={styles.heroDescription}>
            Centralize conversas, acompanhe oportunidades em um funil visual e mantenha os próximos
            passos à vista.
          </p>
          <div className={styles.heroActions}>
            <a className={styles.primaryCta} href="/signup">
              Começar agora <ArrowRight size={17} />
            </a>
            <a className={styles.secondaryCta} href="#como-ajuda">
              Conhecer o Linyo <ArrowDown size={15} />
            </a>
          </div>
          <p className={styles.noPromise}>
            Simples para equipes pequenas. Sem implantação complicada.
          </p>
        </div>

        <div className={styles.visual} aria-label="Ilustração de um funil de vendas organizado">
          <div className={styles.visualGlow} />
          <div className={styles.board}>
            <div className={styles.boardTop}>
              <span className={styles.boardTitle}>
                <PanelsTopLeft size={15} /> Funil de vendas
              </span>
              <span className={styles.boardBadge}>
                <span /> Visão geral
              </span>
            </div>
            <div className={styles.columns}>
              <div className={styles.column}>
                <div className={styles.columnHeading}>
                  <span /> Novos <b>2</b>
                </div>
                <div className={styles.deal}>
                  <i className={styles.avatarOne}>M</i>
                  <div>
                    <strong>Marina Costa</strong>
                    <small>Consultoria</small>
                  </div>
                  <span className={styles.dots}>···</span>
                </div>
                <div className={styles.deal}>
                  <i className={styles.avatarTwo}>R</i>
                  <div>
                    <strong>Rafael Lima</strong>
                    <small>Plano mensal</small>
                  </div>
                  <span className={styles.dots}>···</span>
                </div>
              </div>
              <div className={styles.column}>
                <div className={styles.columnHeading}>
                  <span /> Em conversa <b>1</b>
                </div>
                <div className={styles.deal}>
                  <i className={styles.avatarThree}>A</i>
                  <div>
                    <strong>Ana Martins</strong>
                    <small>Projeto inicial</small>
                  </div>
                  <span className={styles.dots}>···</span>
                </div>
                <div className={styles.messageCard}>
                  <MessageCircle size={14} />
                  <span>Conversa acompanhada pela equipe</span>
                </div>
              </div>
              <div className={styles.column}>
                <div className={styles.columnHeading}>
                  <span /> Proposta <b>1</b>
                </div>
                <div className={styles.deal}>
                  <i className={styles.avatarFour}>C</i>
                  <div>
                    <strong>Caio Nunes</strong>
                    <small>Retorno combinado</small>
                  </div>
                  <span className={styles.dots}>···</span>
                </div>
              </div>
            </div>
            <div className={styles.boardBottom}>
              <span>
                <Workflow size={14} /> Cada oportunidade no seu próximo passo
              </span>
              <span className={styles.liveDot} />
            </div>
          </div>
          <div className={styles.floatNote}>
            <span className={styles.checkIcon}>
              <Check size={14} />
            </span>
            <span>
              <strong>Mais clareza</strong>
              <small>para acompanhar os leads</small>
            </span>
          </div>
          <div className={styles.orbit} />
        </div>
      </section>

      <section id="como-ajuda" className={styles.problem}>
        <p className={styles.sectionLabel}>MENOS BAGUNÇA, MAIS CONTEXTO</p>
        <h2>
          Chega de procurar a conversa certa
          <br />e esquecer o próximo passo.
        </h2>
        <p>
          Quando o atendimento fica espalhado entre conversas e planilhas, oportunidades importantes
          podem passar despercebidas. O Linyo ajuda sua equipe a enxergar o que precisa de atenção.
        </p>
      </section>

      <section id="recursos" className={styles.features}>
        <div className={styles.featureIntro}>
          <p className={styles.sectionLabel}>O ESSENCIAL PARA SUA OPERAÇÃO</p>
          <h2>
            Um fluxo comercial que
            <br />
            <em>faz sentido para o seu time.</em>
          </h2>
          <p>Organize o trabalho diário sem transformar seu CRM em mais uma tarefa complicada.</p>
          <a href="/signup" className={styles.textCta}>
            Conheça o Linyo <ArrowRight size={16} />
          </a>
        </div>
        <ul className={styles.benefitList}>
          {benefits.map((benefit, index) => (
            <li key={benefit}>
              <span className={styles.benefitNumber}>0{index + 1}</span>
              <span>{benefit}</span>
              <Check size={17} />
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.bottomCta}>
        <div>
          <p className={styles.sectionLabel}>COMECE COM MAIS CLAREZA</p>
          <h2>
            Organize suas vendas
            <br />
            no ritmo da sua equipe.
          </h2>
        </div>
        <a className={styles.primaryCta} href="/signup">
          Criar minha conta <ArrowRight size={17} />
        </a>
        <span className={styles.ctaDecoration} aria-hidden="true">
          l
        </span>
      </section>

      <footer className={styles.footer}>
        <a className={styles.brand} href="/" aria-label="Linyo, início">
          <span className={styles.brandMark}>l</span>
          <span>linyo</span>
        </a>
        <p>CRM simples para equipes que vendem pelo WhatsApp.</p>
        <nav aria-label="Links legais">
          <a href="/termos">Termos de uso</a>
          <a href="/privacidade">Privacidade</a>
        </nav>
      </footer>
    </main>
  );
}
