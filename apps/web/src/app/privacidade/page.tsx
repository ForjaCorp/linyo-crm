import type { Metadata } from "next";
import LegalPage from "../legal-page";

export const metadata: Metadata = {
  title: "Política de Privacidade (rascunho) | Linyo",
  description: "Rascunho da Política de Privacidade do Linyo para revisão à luz da LGPD.",
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Política de Privacidade">
      <section>
        <h2>1. Aviso e responsável</h2>
        <p>
          Este texto é um rascunho para revisão e não descreve de forma completa as práticas de
          tratamento atualmente adotadas. A identidade, o CNPJ, o endereço e o canal de contato do
          controlador devem ser confirmados antes da publicação.
        </p>
      </section>
      <section>
        <h2>2. Dados tratados</h2>
        <p>
          O serviço pode tratar dados de conta e autenticação, dados inseridos pela equipe nos
          contatos e oportunidades, conteúdo e metadados de conversas conectadas, além de dados
          técnicos necessários à operação e segurança. A lista final de dados, fontes e campos deve
          ser comparada com o produto e com seus fornecedores antes da aprovação.
        </p>
      </section>
      <section>
        <h2>3. Finalidades e bases legais</h2>
        <p>
          As finalidades e bases legais devem ser mapeadas para cada operação, incluindo criação e
          proteção de contas, funcionamento do CRM, suporte, segurança e cumprimento de obrigações
          legais. As bases aplicáveis e os prazos precisam de validação jurídica e operacional.
        </p>
      </section>
      <section>
        <h2>4. Dados de contatos e conversas</h2>
        <p>
          A equipe que utiliza o Linyo decide quais dados de seus contatos insere no serviço e deve
          observar a legislação de proteção de dados, informar as pessoas quando necessário e
          atender aos direitos dos titulares. Papéis de controlador e operador devem ser
          formalizados conforme cada operação.
        </p>
      </section>
      <section>
        <h2>5. Compartilhamento e fornecedores</h2>
        <p>
          Fornecedores de autenticação, hospedagem, processamento e integrações podem participar da
          operação. A lista de fornecedores, países de processamento, salvaguardas para
          transferências internacionais e condições de compartilhamento deve ser confirmada antes da
          publicação.
        </p>
      </section>
      <section>
        <h2>6. Retenção, segurança e descarte</h2>
        <p>
          Os períodos de retenção, critérios de exclusão, cópias de segurança e medidas de segurança
          precisam ser documentados de acordo com a implementação real. Nenhum prazo específico é
          estabelecido por este rascunho.
        </p>
      </section>
      <section>
        <h2>7. Direitos dos titulares</h2>
        <p>
          Pedidos relacionados aos direitos previstos na LGPD poderão ser encaminhados pelo canal
          que será informado nesta política. O procedimento para identificar o solicitante,
          responder e coordenar pedidos feitos por usuários de workspaces ainda precisa ser
          definido.
        </p>
      </section>
      <section>
        <h2>8. Cookies e tecnologias semelhantes</h2>
        <p>
          Os cookies e mecanismos de armazenamento utilizados no site e no aplicativo, suas
          finalidades e opções de controle devem ser inventariados e descritos antes da versão
          final.
        </p>
      </section>
      <section>
        <h2>9. Encarregado, contato e atualização</h2>
        <p>
          Contato de privacidade e eventual encarregado:{" "}
          <strong>[definir e validar antes da publicação]</strong>. Data de vigência e histórico de
          alterações: <strong>[preencher após aprovação]</strong>.
        </p>
      </section>
    </LegalPage>
  );
}
