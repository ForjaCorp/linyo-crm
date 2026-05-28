# EPIC-05 — Inbox Compartilhado

Status: `done`  
Prioridade: `high`  
Fase: MVP  
Depende de: `EPIC-04 — Integração WhatsApp (Evolution API)`  
Relaciona-se com: `EPIC-02 — Contatos, Leads e Oportunidades`

---

## 1. Objetivo

Construir a primeira versão funcional e simplificada do Inbox Compartilhado, permitindo que a equipe visualize a lista de conversas ativas por workspace, leia o histórico de mensagens trocadas e responda os contatos via WhatsApp, respeitando rigorosamente as regras de permissão de papéis (Roles) e isolamento de workspaces.

---

## 2. Escopo do MVP (O que ENTRA)

- **Tela `/dashboard/inbox`**: Interface limpa e funcional em 3 colunas (Lista de Conversas, Thread do Chat e Painel Lateral do Contato).
- **Menu Lateral**: Item "Conversas" adicionado ao menu principal do dashboard.
- **Lista de Conversas**:
  - Exibição de conversas ativas no workspace.
  - Abas rápidas para filtragem inicial: "Abertas" (conversas com status OPEN visíveis para o usuário), "Minhas" e "Arquivadas" (ou similar).
  - Badge visual de mensagens não lidas (`unreadCount`).
  - Resumo básico da última mensagem e data/hora.
- **Thread de Mensagens**:
  - Exibição cronológica das mensagens trocadas.
  - Diferenciação visual entre mensagens recebidas (Inbound) e enviadas (Outbound).
  - Exibição de status da mensagem (`PENDING`, `SENT`, `FAILED` com motivo de erro).
- **Composer de Resposta**:
  - Campo de texto simples para digitação e botão para enviar mensagens de texto (outbound).
  - Exibição da mensagem no status retornado pela API após a confirmação.
  - Atualização automática leve da thread enquanto houver mensagens outbound `PENDING` na conversa ativa.
- **Painel Simples do Contato (Lateral Direito)**:
  - Exibição de informações cadastrais básicas do contato (Nome, Telefone normalizado, E-mail).
- **Ações Operacionais de Conversa**:
  - *Marcar como lida*: Zeramento automático do contador de mensagens não lidas ao abrir a conversa.
  - *Assumir atendimento / Atribuição*: Botão simples para associar a conversa a um atendente.
  - *Arquivar / Reabrir*: Ação simplificada para mudar o status da conversa via endpoint `PATCH /v1/conversations/:id/status` (que aceita `OPEN`, `ARCHIVED` e `RESOLVED`). Nota: o MVP visual usa Arquivar/Reabrir; a lógica de `RESOLVED` fica disponível no backend, mas sem interface de UI completa agora.
- **Permissões Existentes**:
  - `ADMIN` e `MANAGER` visualizam e alteram a atribuição de todas as conversas do workspace.
  - `SELLER` visualiza apenas conversas atribuídas a si mesmo ou sem responsável (fila compartilhada).

---

## 3. Fora do Escopo (O que NÃO ENTRA)

- **WebSockets / Realtime completo**: A tela será alimentada via revalidação de chamadas HTTP (refetch) ou ações na interface (sem escuta WebSocket bidirecional complexa nesta fase).
- **Envio de Mídia/Áudio/Arquivos**: O composer aceitará apenas mensagens textuais. Mídias recebidas serão renderizadas como textos descritivos simplificados (ex: "📷 Imagem", "🎵 Áudio").
- **Exibição Avançada de Entrega (Delivered/Read)**: Não haverá controle de check duplo azul de leitura no WhatsApp remoto do cliente (apenas status local `PENDING`, `SENT`, `FAILED` e `RECEIVED`).
- **Ações Comerciais Integradas no Inbox**: Criação de oportunidades ("Criar Oportunidade") ou atalhos para "Ver Oportunidade" ficam de fora desta entrega para simplificação do MVP.
- **Busca Avançada**: Sem busca de termos ou palavras-chave dentro do histórico de mensagens.
- **Interface Excessivamente Sofisticada**: Foco 100% na validação funcional antes de criar micro-interações ou design complexo de UI.

---

## 4. Decisões Aprovadas

1. **Nome do Menu**: O menu lateral e título da tela serão batizados de **"Conversas"**.
2. **Atribuição ("Assumir Conversa")**:
   - O MVP visual implementará o botão "Assumir Conversa" para conversas sem responsável (`assigneeId === null`).
   - `SELLER` pode apenas assumir conversas que estejam sem responsável e atribuir exclusivamente para si mesmo.
   - `ADMIN` e `MANAGER` podem atribuir qualquer conversa para um membro do workspace caso já exista no frontend uma forma simples e disponível de listar/escolher membros. Se não houver endpoint ou lista de membros no momento, a delegação visual por gerente fica documentada como pós-MVP.
3. **Marcar como Lida**:
   - Criação da rota dedicada `PATCH /v1/conversations/:conversationId/read`.
   - O frontend fará a chamada assíncrona automaticamente assim que o atendente abrir a conversa ativa.
4. **Envio de Mensagem**:
   - Não utilizaremos estado otimista complexo.
   - Ao enviar o texto, o composer exibirá um loader simples de requisição, aguardará a resposta da API (que retornará a Message com status `PENDING`) e atualizará a thread de mensagens de forma direta ou executará um refetch leve.
5. **Atualização de status no MVP**:
   - A conexão WhatsApp em `CONNECTING` usa polling leve para atualizar o status automaticamente.
   - Mensagens outbound `PENDING` na conversa ativa usam polling leve para atualizar a thread sem WebSocket/SSE.

---

## 5. Tabela de Tarefas e Backlog

| Fase | ID | Tarefa | Status | Observação / Justificativa |
| :--- | :--- | :--- | :--- | :--- |
| **5.1** | `5.1.1` | Endpoint `PATCH /v1/conversations/:id/read` | `Concluído` | Zeramento de unreadCount no banco de dados. |
| **5.1** | `5.1.2` | Endpoint `PATCH /v1/conversations/:id/assign` | `Concluído` | Atribuição com validação rígida de papéis (Roles). |
| **5.1** | `5.1.3` | Endpoint `PATCH /v1/conversations/:id/status` | `Concluído` | Suporta OPEN, ARCHIVED e RESOLVED (arquivamento). |
| **5.1** | `5.1.4` | Testes de Permissão e Isolamento no Backend | `Concluído` | Testes unitários/integração para as rotas criadas. |
| **5.2** | `5.2.1` | Adicionar item "Conversas" no Menu Lateral | `Concluído` | Integração de rota no DashboardLayout. |
| **5.2** | `5.2.2` | Interface do Inbox (Estrutura de 3 colunas) | `Concluído` | Layout principal e estilos. |
| **5.2** | `5.2.3` | Componente de Lista de Conversas (Abas) | `Concluído` | Visualização de Abertas, Minhas e Arquivadas. |
| **5.2** | `5.2.4` | Componente de Linha do Tempo de Mensagens | `Concluído` | Thread cronológica e painel do contato. |
| **5.3** | `5.3.1` | Composer de Resposta (Envio) | `Concluído` | Input e envio acoplado ao endpoint de outbound. Validado em E2E real. |
| **5.3** | `5.3.2` | Renderização de Status e Retorno da API | `Concluído` | Exibição de loader, mensagem `PENDING` e polling leve até `SENT`/`FAILED`. |
| **5.4** | `5.4.1` | Integração do reset de mensagens não lidas | `Concluído` | Chamada ao endpoint read ao selecionar conversa. |
| **5.4** | `5.4.2` | Ação de Atribuição / Assumir Atendimento | `Concluído` | Botão "Assumir conversa" implementado e validado no Inbox. |
| **5.4** | `5.4.3` | Ação de Arquivar / Reativar Conversa | `Concluído` | Botões "Arquivar conversa" e "Reabrir conversa" implementados e validados no Inbox. |
| **5.4** | `5.4.4` | Estados visuais (Loading, Empty, Error) | `Concluído` | Skeleton loaders e tratamento de falhas. |
| **5.4A** | `5.4A.1` | Conexão visual do WhatsApp | `Concluído` | UI para listar, criar, ver QR Code e checar status da conta. Validado com QR real, webhook automático e persistência após reload/restart. |
| **5.5** | `5.5.1` | Execução de Quality Checks | `Concluído` | `pnpm check`, `pnpm typecheck`, `pnpm test` e `pnpm build` executados com sucesso no estado estabilizado do Inbox/WhatsApp. |
| **5.5** | `5.5.2` | Validação Manual de Fluxo Ponta a Ponta | `Concluído` | Inbound, outbound, `fromMe`, conexão WhatsApp, polling leve da Inbox e reconexão manual foram validados com sucesso no ambiente local. |

---

## 6. Detalhamento das Tarefas

### Fase 5.1: Backend Mínimo
- **Rota `read`**: Implementar endpoint que zera `unreadCount` em `Conversation` filtrando obrigatoriamente por `workspaceId`.
- **Rota `assign`**:
  - Recebe `assigneeId` (pode ser `null` para remover atribuição).
  - Valida se o usuário logado é `SELLER`. Se for, exige que a conversa esteja sem responsável (`assigneeId === null` no banco) e que o novo `assigneeId` seja o ID do próprio vendedor logado.
  - ADMIN e MANAGER podem atribuir a qualquer membro se houver forma de escolher/selecionar no frontend, caso contrário a delegação fica documentada como pós-MVP.
  - Gera `TimelineEvent` do tipo `conversation.assigned` (desejável, mas não bloqueante se puxar complexidade). Se implementado, utilizar o `contactId` da conversation.
- **Rota `status`**: Implementar endpoint para alternar status da conversa (`status` para `OPEN`, `ARCHIVED` ou `RESOLVED`). Caso o frontend do MVP use apenas Arquivar/Reabrir, `RESOLVED` fica disponível no backend mas sem UI completa agora.
- **Testes de Backend**: Garantir que vendedores não possam atribuir conversas a terceiros e que a visibilidade respeite a segurança de workspace e roles.

### Fase 5.2: Frontend Read-Only
- **Dashboard Layout**: Adicionar link `/dashboard/inbox` com o rótulo **"Conversas"** e ícone de balão de fala.
- **Layout de 3 Colunas**: Renderizar painel responsivo.
- **Lista de Conversas**: Fazer fetch das conversas. Renderizar a lista sob as abas "Abertas" (conversas com status OPEN visíveis para o usuário), "Minhas" (atribuídas ao usuário logado) e "Arquivadas" (status `ARCHIVED`). Exibir avatar do contato, badge de mensagens não lidas e última mensagem.
- **Thread do Chat**: Renderizar o histórico paginado de mensagens ao clicar em uma conversa. Mensagens recebidas alinhadas à esquerda; mensagens enviadas à direita com micro-indicador de status (`PENDING`, `SENT`, `FAILED`).
- **Painel Lateral**: Exibir Nome, E-mail e Telefone normalizado do contato.
- **Atualização leve do Inbox**: Enquanto a conversa ativa tiver mensagens outbound `PENDING`, a UI faz refetch silencioso da thread em intervalos curtos. Sem WebSocket/SSE nesta fase.
- **Validação já comprovada em E2E local**: Conexão WhatsApp, inbound real, outbound real, mensagens `fromMe`, polling de status e polling leve da Inbox já foram testados com sucesso. O fluxo ponta a ponta do Inbox/WhatsApp ficou funcionalmente validado.

### Fase 5.3: Composer de Resposta
- **MessageComposer**: Input básico acoplado ao endpoint `POST /v1/conversations/:conversationId/messages`.
- **Envio Simples**: Ao disparar o envio, o composer entra em estado de desabilitado/loader. Assim que a API REST responde, renderiza a nova mensagem na lista (status `PENDING` retornado pelo backend) ou faz um refetch rápido para atualizar a thread.

### Fase 5.4: UX Mínima e Ações
- **Zerar Não Lidas**: Disparar automaticamente o `PATCH /v1/conversations/:id/read` no momento em que a conversa ativa for aberta.
- **Atribuição**: Exibir botão "Assumir Conversa" no topo do chat caso a conversa esteja sem responsável. Para gerentes, exibir select simples com membros do workspace para delegação.
- **Arquivamento/Reabertura**: Adicionar botões no cabeçalho do chat para arquivar e reabrir a conversa conforme o status atual.
- **Feedback Estético**: Skeleton loaders elegantes durante o carregamento de conversas e mensagens.

### Fase 5.4A: Conexão visual do WhatsApp
- **Escopo**:
  - Listar contas WhatsApp do workspace usando `GET /v1/whatsapp/accounts`.
  - Criar conta WhatsApp usando `POST /v1/whatsapp/accounts`.
  - Exibir QR Code usando `GET /v1/whatsapp/accounts/:id/qr-code`.
  - Exibir/atualizar status usando `GET /v1/whatsapp/accounts/:id/status`.
- **UI simples para dev/MVP**:
  - Card "Conectar WhatsApp".
  - Botão criar/conectar.
  - QR Code.
  - Status `CONNECTING`, `CONNECTED`, `DISCONNECTED`, `ERROR`.
  - Botão atualizar status.
  - Instruções mínimas.
- **Observação**: A UI pode ficar inicialmente dentro de `/dashboard/inbox`, em um estado vazio ou botão discreto "Conectar WhatsApp". Se ficar grande demais, será movido para `/dashboard/settings/whatsapp`.
- **Estado validado**:
  - QR Code real funcionando com Evolution v2.3.7.
  - Conexão WhatsApp funcionando pela UI.
  - Status conectado persistindo após reload/restart.
  - Webhook automático registrado via `EVOLUTION_WEBHOOK_URL`.
  - Inbound real validado do WhatsApp para o CRM.
  - Outbound real validado do CRM para o celular destinatário.

### Fase 5.5: Validação e Fechamento
- Garantir que todos os testes automatizados do backend rodem com sucesso.
- Validar builds e tipos no frontend e backend.

---

## 7. Critérios de Aceite

1. **Isolamento Total**: Dados de um workspace nunca aparecem ou são atualizados em requisições de membros de outro workspace (resolvido exclusivamente via header do workspace ativo).
2. **Segurança de Roles**:
   - `SELLER` não consegue forçar a atribuição de uma conversa para terceiros.
   - `SELLER` não visualiza e nem altera conversas atribuídas a outros vendedores.
3. **Reset de Indicador**: Ao abrir uma conversa ativamente, o badge de não lidas é zerado localmente e no banco de dados.
4. **Envio Sincronizado**: Mensagens outbound enviadas pela UI entram na thread, entram na fila BullMQ e são processadas normalmente, atualizando seu status final.
5. **Atualização Automática de Status**: Enquanto houver mensagem outbound `PENDING` na conversa ativa, a UI atualiza a thread automaticamente sem refresh manual.

---

## 8. Validação Manual Recomendada

1. **Inbound**: Simular recebimento de webhook inbound e confirmar aparição na lista de conversas.
2. **Leitura**: Abrir conversa não lida e certificar-se do reset do `unreadCount`.
3. **Atribuição**:
   - Logar como Seller A e assumir conversa livre.
   - Logar como Seller B e verificar que a conversa sumiu da fila.
   - Tentar acessar a conversa por ID com Seller B e receber erro de negação.
4. **Outbound**: Enviar mensagem, ver o estado `PENDING` temporário, e conferir transição para `SENT` ou `FAILED` no banco de dados.
5. **Inbox Polling**: Enviar mensagem outbound ou receber inbound, manter a conversa ativa aberta e confirmar que a thread atualiza sem clicar em refresh.

---

## 9. Riscos e Adiamentos

- **Risco de Concorrência**: Duas pessoas assumindo a mesma conversa simultaneamente. Mitigado por checagem rigorosa no backend (retorna erro se a conversa já possuir responsável).
- **Risco de Disparo Tardio**: Atrasos na fila BullMQ. O frontend trata mensagens que permanecem em `PENDING` com polling leve, sem travar a interface.
- **Risco de Acesso ao Webhook**: `EVOLUTION_WEBHOOK_URL` precisa ser acessível pela Evolution; em WSL/local pode depender do IP da interface WSL ou de tunnel.
- **Risco de Duplicatas Antigas**: A regra BR evita novas duplicatas, mas contatos já duplicados exigem fluxo separado de merge assistido.
- **Risco de Fechamento Prematuro**: O épico já foi validado funcionalmente; os itens abaixo seguem como melhorias futuras ou operacionais, não como bloqueio do EPIC-05.
- **Adiamento de Recursos**: Mídias, WebSockets e vínculos diretos com cards comerciais ficam explicitamente adiados para os próximos épicos pós-validação operacional inicial.

## 10. Itens futuros separados

- **Desconectar WhatsApp / remover sessão conectada**:
  - Implementado no backend e na UI.
  - Permite trocar o número conectado e resetar sessão para testes/revalidação local sem mexer manualmente no banco ou no Docker.
- **Mensagens vindas do próprio WhatsApp conectado (`fromMe`)**:
  - Implementado e validado.
  - Entra como mensagem `OUTBOUND` no histórico com status `SENT`, sem alterar `unreadCount`.
  - Não passa pelo worker de outbound, porque já foi enviada pelo WhatsApp conectado.
- **Merge/dedupe assistido para contatos já duplicados**:
  - Backend já implementado e validado via `POST /v1/contacts/:sourceId/merge`.
  - A regra BR com/sem nono dígito evita novas duplicatas, mas não corrige duplicatas existentes.
  - UI operacional e preview de conflito ainda podem entrar depois, se necessário.
- **Backfill de mensagens durante downtime da API**:
  - Fica como melhoria operacional futura, não como bloqueio do Inbox/MVP.
- **Reset/recreate explícito de instância**:
  - Só entra se a operação realmente precisar de um fluxo separado além de desconectar/reconectar.

Observação: qualquer item que realmente sair do escopo do MVP deve ser rastreado em backlog ou épico próprio depois; não deve ficar apenas neste arquivo.
