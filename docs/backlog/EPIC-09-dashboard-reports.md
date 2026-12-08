# EPIC-09 — Dashboard e Relatórios Básicos

Status: `in_progress`
Prioridade: `medium`  
Fase: MVP  
Depende de: `EPIC-02 — Contatos, Leads e Oportunidades`, `EPIC-03 — Funil Comercial` e `EPIC-04 — Integração WhatsApp (Evolution API)`

---

## 1. Objetivo

Implementar a visualização analítica inicial do Linyo CRM. O dashboard do MVP deve fornecer aos gestores e vendedores clareza sobre o volume de leads, oportunidades ganhas/perdidas, taxa de conversão e métricas básicas de atendimento no WhatsApp.

---

## 2. Escopo entra

Entra neste épico:

- métricas consolidadas (Cards com KPIs):
  - total de novos leads no período;
  - total de oportunidades abertas;
  - total de oportunidades ganhas (valor monetário acumulado);
  - total de oportunidades perdidas.
- gráficos visuais básicos (usando biblioteca leve de gráficos):
  - volume de novos leads por dia/semana (gráfico de linha/barra);
  - distribuição de oportunidades por etapa atual do pipeline (gráfico de funil ou barra);
  - origens de leads mais frequentes (gráfico de pizza/rosca).
- métricas de atendimento:
  - tempo médio de primeiro atendimento no WhatsApp (se dados disponíveis);
  - total de mensagens enviadas vs recebidas.
- filtros globais de período (Hoje, Ontem, Últimos 7 dias, Últimos 30 dias, Mês Atual, Customizado).

---

## 3. Escopo não entra

Não entra neste épico:

- relatórios avançados exportáveis em PDF customizados;
- BI completo com filtros combinados multidimensionais;
- dashboards customizáveis por drag-and-drop (widgets);
- comissões de vendedores ou metas avançadas na UI;
- projeções de vendas futuras complexas (forecasting avançado).

---

## 4. Entidades principais

Entidades envolvidas:

- `deals`;
- `lead_events`;
- `contacts`;
- `messages`;
- `users` (membros).

---

## 5. Regras de Cálculo e Performance

- Todos os cálculos devem ser restritos ao `workspace_id`.
- Filtros de período devem usar o timezone correto do usuário.
- Para evitar sobrecarga no banco operacional em consultas de agregação complexas, as queries devem ser otimizadas com índices adequados em `created_at`, `status` e `workspace_id`.
- Se necessário, implementar cache básico ou tabelas de agregação de curta duração (apenas se latência for um problema real).

---

## 6. Dependências

Depende de:

- auth/workspaces;
- contatos/deals/pipeline;
- banco Postgres com dados seedados ou reais;
- biblioteca leve de gráficos no frontend (ex: Tremor, Recharts, Chart.js).

---

## 7. Critérios macro de conclusão

Este épico estará concluído quando:

- tela inicial do CRM (Dashboard) exibe KPIs de negócios do workspace;
- gráficos de novos leads por dia e funil de vendas exibem dados consistentes;
- filtro de data atualiza todos os componentes do dashboard;
- métricas de origem de leads ajudam gestores a identificar de onde vêm os contatos;
- dados mostram apenas o workspace ativo;
- performance de carregamento da página inicial é inferior a 1.5s;
- testes cobrem as queries de agregação de vendas no backend.

---

## 8. Riscos e cuidados

- Exposição acidental de dados de outros workspaces em queries de agregação globais (risco de segurança grave).
- Lentidão em workspaces com dezenas de milhares de oportunidades.
- Gráficos quebrados ou não responsivos em telas menores.

---

## 9. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- endpoints de agregação de dados no backend;
- indexes recomendados no banco Prisma;
- escolha e configuração da biblioteca de gráficos no Next.js;
- design de layout responsivo e limpo para o Dashboard;
- testes automatizados das queries SQL geradas pelo Prisma.

## 10. Entrega desta implementação

Implementados endpoint e painel responsivo para novos eventos de lead, pipeline
aberto por etapa, ganhos e perdas por período, valores ganhos e perdidos,
conversão, motivos de perda, origem dos leads, novos leads por dia ou semana,
mensagens enviadas e recebidas e média da primeira resposta no WhatsApp. Os
filtros incluem hoje, ontem, últimos 7 dias, últimos 30 dias, mês atual e período
personalizado. Os limites de data e os agrupamentos usam o fuso local informado
pelo navegador; os dados são limitados ao workspace ativo e os gráficos usam
CSS, sem dependência adicional.

Métricas relacionadas a tarefas permanecem fora desta entrega. O critério de
carregamento inferior a 1,5 segundo foi medido e passou no cenário local descrito
na seção 11. O épico continua `in_progress` enquanto aguarda validação manual da
interface.

## 11. Medição do carregamento do dashboard

Em 8 de dezembro de 2026, o build de produção do web foi servido localmente na
porta 3100. Três sessões novas de Chromium, em viewport de 390 × 844, abriram
`/dashboard` com a sessão autenticada e as respostas de API simuladas pelo
fixture `tests/e2e/fixtures/crm.ts` (`mockAuthenticatedSession` e `mockCrmApi`).
O cronômetro começou imediatamente antes da navegação e parou quando os KPIs do
dashboard e o conteúdo de relatórios ficaram visíveis.

| Execução | Tempo |
| --- | ---: |
| 1 | 184 ms |
| 2 | 161 ms |
| 3 | 180 ms |
| Mediana | 180 ms |

O resultado atende ao critério de menos de 1,5 segundo **neste cenário local**.
Ele mede a navegação e renderização do build, incluindo a sessão, a interface e
a espera pelas respostas mockadas até o conteúdo indicado ficar visível. Não
mede chamadas a uma API real, latência de rede até serviços, banco de dados,
volume real de registros, infraestrutura hospedada nem variação entre
dispositivos. Nenhum banco ou serviço de API real foi usado; as respostas do CRM
foram interceptadas pelo Playwright.
