# EPIC-03 — Funil Comercial

Status: `planned`  
Prioridade: `high`  
Fase: MVP  
Depende de: `EPIC-02 — Contatos, Leads e Oportunidades`

---

## 1. Objetivo

Implementar o funil comercial visual do Linyo para organizar oportunidades por etapa.

Este épico deve permitir que vendedores e gestores acompanhem oportunidades, movam cards e registrem ganho/perda corretamente.

---

## 2. Escopo entra

Entra neste épico:

- criação de pipeline default por workspace;
- criação de etapas padrão;
- visualização Kanban;
- listagem de oportunidades por etapa;
- movimentação de oportunidade entre etapas;
- fluxo de venda ganha;
- fluxo de venda perdida;
- motivos de perda;
- timeline de movimentação;
- eventos de domínio de mudança de etapa;
- filtros básicos por responsável, etapa, origem e tag.

---

## 3. Escopo não entra

Não entra neste épico:

- múltiplos funis avançados na interface;
- automações visuais por etapa;
- forecast avançado;
- drag-and-drop sofisticado se atrasar MVP;
- campos obrigatórios customizados por etapa;
- permissões granulares por etapa;
- BI avançado de conversão.

---

## 4. Entidades principais

Entidades envolvidas:

- `pipelines`;
- `pipeline_stages`;
- `deals`;
- `lost_reasons`;
- `timeline_events`;
- `outgoing_webhook_deliveries`, se webhooks já existirem.

---

## 5. Etapas padrão

Etapas iniciais:

- Novo lead;
- Em atendimento;
- Qualificado;
- Oferta enviada;
- Ganho;
- Perdido.

Tipos de etapa:

- `open`;
- `won`;
- `lost`.

---

## 6. Regras principais

- Cada workspace começa com um funil principal.
- Toda oportunidade pertence a uma etapa.
- Mover para etapa `open` mantém status `open`.
- Mover para etapa `won` executa fluxo de venda ganha.
- Mover para etapa `lost` executa fluxo de venda perdida.
- Perda exige motivo.
- Movimento gera timeline.
- Movimento pode disparar webhook de saída quando configurado.
- Backend valida permissão e workspace.

---

## 7. Dependências

Depende de:

- auth/workspaces;
- contatos/deals;
- pipeline e stages no banco;
- timeline;
- permissões básicas.

---

## 8. Critérios macro de conclusão

Este épico estará concluído quando:

- workspace recebe pipeline default;
- etapas padrão são criadas;
- oportunidades aparecem em Kanban;
- usuário autorizado move oportunidade;
- mudança de etapa gera timeline;
- ganho preenche `won_at` e status `won`;
- perda exige motivo e preenche `lost_at`;
- oportunidade ganha/perdida sai da visão ativa principal;
- filtros básicos funcionam;
- testes cobrem mudança de etapa, ganho e perda.

---

## 9. Riscos e cuidados

- Não tratar ganho/perda como simples troca de coluna.
- Não permitir etapa de outro workspace.
- Não mover deal sem validar permissão.
- Não deixar perda sem motivo.
- Não criar múltiplos funis complexos antes da hora.

---

## 10. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- seed de pipeline default;
- endpoints de pipeline;
- endpoint de mover deal;
- fluxo de ganho;
- fluxo de perda;
- UI Kanban;
- modal de perda;
- testes.
