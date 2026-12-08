# EPIC-03 — Funil Comercial

Status: `done`  
Prioridade: `high`  
Fase: MVP  
Depende de: `EPIC-02 — Contatos, Leads e Oportunidades`

---

## 1. Objetivo

Implementar o funil comercial visual do Linyo para organizar oportunidades por etapa.

Este épico permite que vendedores e gestores acompanhem oportunidades ativas de forma visual, movam cards pelo funil, e registrem corretamente os desfechos de ganho ou perda de vendas (incluindo o motivo obrigatório).

---

## 2. Escopo do Épico

### Entra no Épico:
*   **Pipeline Default:** Integração com os pipelines e stages criados no EPIC-02.
*   **Visualização Kanban:** Tela interativa listando os cards das oportunidades separadas por etapa (coluna).
*   **Movimentação Interativa:** Capacidade do vendedor alterar a etapa pelo seletor ou arrastar o card entre colunas com mouse, toque e teclado.
*   **Fluxo de Venda Ganha:** Finalização da jornada de venda ao mover para a etapa `won`.
*   **Fluxo de Venda Perdida e Motivo:** Modal obrigatório solicitando um `LostReason` ao mover a oportunidade para a etapa de tipo `lost`.
*   **Atualização de Estado:** Integração do frontend com a API para realizar `PATCH` do deal e *refetch* automático da interface, mantendo a consistência visual.

### Não entra no Épico (Fora do Escopo):
*   *Múltiplos funis customizados* na interface (O sistema sempre renderiza o pipeline default do workspace ativo).
*   *Filtros avançados* por origem, tag, responsável (Fica para expansões futuras do painel).
*   Automações simples acionadas pela mudança de etapa (EPIC-13).

---

## 3. Fases de Execução e Backlog de Tarefas

A execução do EPIC-03 foi centrada na camada de Frontend (Next.js), uma vez que a estrutura de banco de dados e as regras transacionais foram resolvidas no EPIC-02.

### Tabela de Status do Backlog

| ID | Tarefa | Status | Observação / Justificativa |
|---|---|---|---|
| **3.1** | Endpoint Backend de Listagem do Board | `done` | Rota `GET /v1/pipelines/default/board` trazendo o pipeline principal com stages e deals ordenados. |
| **3.2** | Layout do Painel e Registro de Rota | `done` | Rota `/dashboard/pipeline` criada e atrelada à SideNav lateral do Linyo. |
| **3.3** | Componente Base KanbanBoard | `done` | Construção das colunas dinâmicas extraídas de `stages` da API, exibindo os respectivos cards. |
| **3.4** | Componente Interativo DealCard | `done` | Renderização semântica da oportunidade, contendo select para alteração direta do status. |
| **3.5** | Lógica de Ganho/Perda e LostDealModal | `done` | Interceptação visual caso a etapa selecionada seja `lost`, disparando a modal para justificar perda antes de concluir o `PATCH`. |
| **3.6** | Arrastar cards entre etapas | `done` | Drag-and-drop acessível por mouse, toque e teclado, com atualização otimista, recuperação em caso de recusa e manutenção do seletor e do motivo obrigatório de perda. |

---

## 4. Detalhamento das Tarefas e Decisões de Arquitetura

### Fase Única: Frontend Next.js

#### Tarefa 3.1 e 3.2 — Infraestrutura Visual e Roteamento
*   **Objetivo**: Disponibilizar o ponto de entrada da visualização de funil.
*   **Método Implementado**:
    1. Menu "Funil" inserido na barra lateral em `apps/web/src/app/dashboard/layout.tsx`.
    2. A página `/dashboard/pipeline/page.tsx` instancia o `KanbanBoard` e orquestra a chamada de dados principal (`fetchBoard`) e as chamadas de alteração (`updateDealStage`).

#### Tarefa 3.3 e 3.4 — Kanban Board e DealCard
*   **Objetivo**: Listar as etapas com estabilidade e responsividade, garantindo que o vendedor veja os deals no pipeline correto.
*   **Movimentação por seletor e drag-and-drop**: O `DealCard.tsx` mantém o `<select>` de etapas e oferece uma alça de arraste acessível. `@dnd-kit/core` habilita o movimento entre colunas por mouse, toque e teclado; a API continua sendo a autoridade para persistir a etapa.
*   **Melhorias Visuais no Card**: 
    - Lógica customizada de títulos inteligente (Prioriza o nome do Contato caso o título do Deal seja genérico "Nova oportunidade").
    - Selos descritivos em português (Ex: META_ADS vira "Meta Ads", WON vira "Ganho").

#### Tarefa 3.5 — Lost Modal e Regras de Fluxo
*   **Objetivo**: Cumprir a regra de negócio central do Linyo que obriga todo Deal perdido a ter uma justificativa válida.
*   **Método Implementado**:
    - Antes de fazer o `PATCH /v1/deals/:id/stage`, caso o novo `stage` tenha configuração de perda, a execução é interrompida.
    - O componente `LostDealModal.tsx` é ativado listando os `lostReasons` válidos do banco de dados do workspace.
    - O `PATCH` prossegue embutindo a justificativa. Imediatamente após o acionamento do serviço REST, a página invoca um `refetch` forçado de todo o board para garantir o sincronismo visual do novo status no banco de dados.

---

## 5. Riscos e Cuidados Evitados

*   **Dessincronização Front/Back**: A interface antecipa a mudança e restaura o estado anterior quando o `PATCH` falha, em seguida recarrega o board para sincronizar com a API.
*   **Perda Sem Justificativa**: A UI encapsula a restrição exigindo o preenchimento do modal obrigatório, reduzindo 400 Bad Request que seriam retornados de `DealsService`.

---

## 6. Comandos de Validação Esperados

A validação do épico passou pelas mesmas diretrizes de garantia de qualidade do monorepo:

```bash
pnpm check
pnpm typecheck
pnpm test
pnpm build
```

Nenhum arquivo proibido (.env, dist) foi adicionado e todos os testes da suíte de backend já implementados no EPIC-02 continuam valendo e rodando com sucesso.

---

## 7. Interfaces e Dependências Futuras

### O que o EPIC-03 entrega:
- A casca visual primária que fecha o ciclo da "jornada inicial do vendedor" do CRM, indo da captura via LeadManual/Webhook (EPIC-02) ao encerramento (Ganho/Perda) dentro do funil de vendas.

### Conexão com futuros Épicos:
- **EPIC-04 e 05 (WhatsApp):** O painel Kanban poderá interligar-se ou refletir mudanças ativadas a partir do Inbox.
- **EPIC-09 (Dashboard):** O número de deals `won` e `lost` provenientes dessa gestão comporá os painéis de conversão e relatórios analíticos.
