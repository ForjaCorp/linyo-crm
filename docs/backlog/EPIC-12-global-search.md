# EPIC-12 — Busca Global e Navegação

Status: `done`
Prioridade: `medium`  
Fase: `MVP-late`  
Depende de: `EPIC-01 — Auth, Workspaces e Permissões`, `EPIC-02 — Contatos, Leads e Oportunidades` e `EPIC-05 — Inbox Compartilhado`

> **Nota de Sequenciamento**: Embora a busca global seja um acelerador importante para a velocidade operacional do vendedor (UX) ao integrar-se ao fluxo de Início de Conversa, ela não é um bloqueador funcional direto para a validação de integrações (EPIC-06) ou imports (EPIC-07), sendo classificada como `MVP-late`.

---

## Objetivo
Implementar uma ferramenta de busca global e navegação rápida (Command Palette) para permitir que os usuários encontrem registros de forma ágil em todo o CRM, sem precisar navegar até a listagem específica de cada módulo.

## Motivação
Com o crescimento da base de contatos e o aumento no volume de conversas no Inbox, a navegação via menus laterais torna-se lenta. Além disso, a nova funcionalidade de **Iniciar Conversa (Start Conversation)** aumenta drasticamente a importância da busca global como um atalho de alta velocidade: o vendedor pode pesquisar rapidamente qualquer contato ou deal por `Cmd+K` / `Ctrl+K` e, com um único clique, ser levado diretamente para o Inbox já no modo de iniciar conversa (`mode=start`). Uma barra de busca rápida melhora consideravelmente a experiência (UX) de usuários avançados e reduz a fricção no atendimento.

## Escopo Inicial (MVP da Busca Global)
Nesta primeira fase, a busca deve indexar e retornar de forma integrada:
- **Contatos** (nome, telefone, e-mail)
- **Oportunidades / Deals** (título do deal)
- **Conversas** (reutilizando a busca pelo nome/telefone do contato associado)
- **Mensagens** (busca de mensagens por nome do contato ou link rápido de atalho para a conversa ativa)

### Fora de escopo (Fase 1)
- Busca completa por conteúdo interno das mensagens de WhatsApp (full-text search no corpo de texto das mensagens).
- Busca em tarefas e notas.

## Requisitos Técnicos
1. **Endpoint Unificado:**
   - Criar `GET /v1/search?q=XYZ`
   - O endpoint deve realizar buscas otimizadas nos índices do banco (Prisma) limitando o número de resultados (ex: top 5 de cada entidade).
   - O retorno deve ser padronizado para facilitar o agrupamento no frontend.

2. **Frontend (Command Palette):**
   - Utilizar o componente padrão da biblioteca (ex: shadcn/ui Command).
   - O atalho global deve acionar o modal em qualquer página do Dashboard.
   - Navegação por teclado (setas e Enter) deve ser suportada.

## Critérios de Aceite
- O endpoint `GET /v1/search` deve retornar resultados consolidados de contatos e deals, limitados em quantidade (ex: 5 por categoria).
- Pressionar o atalho configurado em qualquer tela abre a barra de busca.
- Ao clicar em um resultado do tipo "Contato", navega para a página de detalhes do contato.
- Ao clicar em um resultado do tipo "Deal", abre o card do negócio no funil (ou os detalhes).
- A busca deve ser filtrada obrigatoriamente pelo `workspace_id` do usuário logado.

## Dependências
- Nenhuma dependência crítica que bloqueie o desenvolvimento, podendo ser executado em paralelo aos demais épicos.

## Entrega

- Busca autenticada em contatos, oportunidades e conversas, com até cinco resultados por categoria e filtros de workspace e papel.
- Atalho `Ctrl+K` / `Command+K`, navegação por setas e Enter e fechamento por Escape.
- Menu mobile expansível com todas as áreas liberadas para o papel ativo.
