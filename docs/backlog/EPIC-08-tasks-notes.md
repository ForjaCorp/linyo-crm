# EPIC-08 — Tarefas, Notas e Timeline

Status: `done`
Prioridade: `medium`  
Fase: MVP  
Depende de: `EPIC-02 — Contatos, Leads e Oportunidades`

---

## 1. Objetivo

Implementar a gestão de tarefas operacionais, criação de anotações comerciais e a visualização unificada de eventos na timeline de contatos e oportunidades. Isso garante que os vendedores tenham o histórico de interações e acompanhamentos centralizados.

---

## 2. Escopo entra

Entra neste épico:

- criação de notas em contatos e oportunidades;
- anexo de arquivos simples nas notas;
- CRUD de tarefas vinculadas a contatos/deals;
- status de tarefas (Pendente, Em andamento, Concluída, Atrasada);
- prazos e responsáveis por tarefas;
- timeline unificada exibindo:
  - criação do contato;
  - lead_events de entrada e reentrada;
  - criação e mudança de etapas de oportunidades;
  - notas criadas;
  - tarefas criadas, alteradas e concluídas;
  - conversas iniciadas ou reatribuídas.
- filtros na timeline (Notas, Tarefas, WhatsApp, Sistema).

---

## 3. Escopo não entra

Não entra neste épico:

- recorrência complexa de tarefas;
- sincronização bidirecional com Google Calendar / Outlook;
- comentários ou discussões encadeadas nas notas;
- categorização avançada de notas por tipo customizado;
- notificações avançadas (e-mail, push) de tarefas vencendo (apenas marcação visual na UI).

---

## 4. Entidades principais

Entidades envolvidas:

- `tasks`;
- `notes`;
- `timeline_events`;
- `contacts`;
- `deals`;
- `users` (membros).

---

## 5. Regras de Negócio da Timeline

- Qualquer ação relevante de negócio deve registrar um `timeline_event`.
- O `timeline_event` deve ser imutável após a criação (salvo arquivamento se permitido).
- A timeline é visualizada tanto no perfil do contato quanto no detalhe da oportunidade (deal).
- Eventos de deal devem aparecer no contato associado, mas eventos do contato não necessariamente pertencem a um deal específico.

---

## 6. Regras de Tarefas e Notas

- Uma tarefa pode estar vencida se `due_at < now` e status não for concluída.
- Uma nota pode ser editada apenas pelo autor ou por um administrador do workspace.
- Apagar uma nota ou tarefa não apaga o registro de criação na timeline, mas marca o evento original como removido/atualizado se necessário, ou apenas deleta a entidade mantendo o rastro de histórico.

---

## 7. Dependências

Depende de:

- auth/workspaces;
- contatos/deals;
- banco Postgres para tabelas de tarefas, notas e timeline.

---

## 8. Critérios macro de conclusão

Este épico estará concluído quando:

- vendedor visualiza a página de detalhes de um contato;
- vendedor adiciona nota de texto e ela aparece na timeline imediatamente;
- vendedor cria tarefa com prazo e responsável;
- tarefas pendentes aparecem em uma lista de atividades do vendedor;
- vendedor conclui tarefa e ela muda de estado na UI e registra na timeline;
- a timeline exibe todas as interações passadas do contato de forma ordenada e clara;
- testes cobrem a criação de tarefas, notas e ordenação correta da timeline.

---

## 9. Risks e cuidados

- Performance da timeline com centenas de eventos em um único contato (paginação recomendada).
- Workspace isolation estrito: garantir que tarefas e notas de outros workspaces nunca vazem.
- Consistência de fuso horário nas datas de prazos das tarefas.

---

## 10. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- models Prisma para `Task`, `Note` e `TimelineEvent`;
- endpoints de CRUD de tarefas e notas;
- query otimizada de timeline com paginação;
- componentes da interface de timeline, nota e tarefa;
- lista de tarefas consolidada para o vendedor.

## 11. Implementação atual

API, notas, anexos, tarefas, atribuição a membros, vencimento, conclusão e timeline paginada com filtros estão implementados. A interface está disponível no detalhe do contato e na lista de tarefas do painel. Anexos aceitam PDF, JPEG, PNG, WebP e texto simples de até 5 MB por arquivo e ficam no Postgres até haver storage de objetos. Sincronização de calendário, recorrência e notificações externas seguem fora do escopo.
