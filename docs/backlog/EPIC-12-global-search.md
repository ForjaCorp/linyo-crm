# EPIC-12 — Busca Global e Navegação

## Objetivo
Implementar uma ferramenta de busca global e navegação rápida (Command Palette) para permitir que os usuários encontrem registros de forma ágil em todo o CRM, sem precisar navegar até a listagem específica de cada módulo.

## Motivação
Com o crescimento da base de contatos e o aumento no volume de conversas no Inbox, a navegação via menus laterais torna-se lenta. Uma barra de busca rápida acessível via atalho (ex: `Cmd+K` ou `Ctrl+K`) melhora consideravelmente a experiência (UX) de usuários avançados e reduz a fricção no atendimento.

## Escopo Inicial (MVP da Busca Global)
Nesta primeira fase, a busca deve indexar e retornar:
- Contatos (nome, telefone, e-mail)
- Oportunidades (título do deal)
- Conversas (reutilizando a busca pelo nome/telefone do contato associado)

### Fora de escopo (Fase 1)
- Busca completa por conteúdo de mensagens do WhatsApp (full-text search em mensagens).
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
