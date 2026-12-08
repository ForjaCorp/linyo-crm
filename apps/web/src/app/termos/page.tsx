import type { Metadata } from "next";
import LegalPage from "../legal-page";

export const metadata: Metadata = {
  title: "Termos de Uso (rascunho) | Linyo",
  description: "Rascunho dos Termos de Uso do Linyo para revisão.",
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return (
    <LegalPage title="Termos de Uso">
      <section>
        <h2>1. Identificação do serviço</h2>
        <p>
          O Linyo é um CRM para equipes que organizam conversas, contatos e oportunidades comerciais
          relacionadas ao WhatsApp. A razão social, o CNPJ e o endereço da pessoa jurídica
          responsável pela oferta do serviço precisam ser confirmados antes da publicação final.
        </p>
      </section>
      <section>
        <h2>2. Conta e acesso</h2>
        <p>
          O acesso ao Linyo depende de uma conta individual. Cada pessoa usuária deve manter seus
          dados de acesso em sigilo e informar ao responsável pelo serviço sobre suspeita de uso não
          autorizado. Os critérios de cadastro, suspensão, encerramento e recuperação de conta ainda
          precisam de validação.
        </p>
      </section>
      <section>
        <h2>3. Uso permitido</h2>
        <p>
          O Linyo deve ser usado para organizar atendimento e oportunidades comerciais de forma
          lícita. A ferramenta não deve ser usada para spam, disparos em massa, fraude, violação de
          direitos ou tentativa de contornar regras do WhatsApp e de outros serviços conectados.
        </p>
      </section>
      <section>
        <h2>4. Dados e conteúdo da equipe</h2>
        <p>
          A equipe usuária é responsável por ter base legal e autorização adequadas para inserir e
          utilizar dados pessoais no CRM, além de manter os dados corretos e atender solicitações
          relacionadas a esses dados. Papéis, responsabilidades e condições para exportação e
          exclusão precisam ser revisados.
        </p>
      </section>
      <section>
        <h2>5. Integrações e disponibilidade</h2>
        <p>
          Recursos que dependem de WhatsApp, webhooks ou serviços de terceiros estão sujeitos às
          condições e à disponibilidade desses serviços. A conexão de WhatsApp disponível no produto
          usa QR Code e não representa acesso à API oficial do WhatsApp.
        </p>
      </section>
      <section>
        <h2>6. Planos, cobrança e cancelamento</h2>
        <p>
          Preços, eventual período de teste, meios de pagamento, renovação, cancelamento e reembolso
          devem ser preenchidos e validados antes da oferta comercial. Este rascunho não estabelece
          preço ou obrigação de pagamento.
        </p>
      </section>
      <section>
        <h2>7. Limitação e encerramento</h2>
        <p>
          As hipóteses de suspensão, encerramento, tratamento de dados após o encerramento e limites
          de responsabilidade devem ser definidas na revisão jurídica, observada a legislação
          aplicável.
        </p>
      </section>
      <section>
        <h2>8. Contato e versão</h2>
        <p>
          Canal de atendimento e identificação do responsável:{" "}
          <strong>[preencher e validar antes da publicação]</strong>. Data de vigência:{" "}
          <strong>[definir após aprovação]</strong>.
        </p>
      </section>
    </LegalPage>
  );
}
