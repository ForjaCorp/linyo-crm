# EPIC-05 — Inbox Compartilhado

Status: `planned`  
Prioridade: `high`  
Fase: MVP  
Depende de: `EPIC-04 — Integração WhatsApp (Evolution API)`

---

## 1. Objetivo

Implementar a interface de Inbox Compartilhado, permitindo que a equipe visualize conversas ativas, envie/receba mensagens em tempo real e associe contatos a oportunidades.

---

## 2. Escopo entra

Entra neste épico:

- visualização de conversas (Lista de Conversas e Janela de Chat);
- abas: "Abertas", "Minhas", "Arquivadas";
- atribuição de conversa a membros da equipe;
- envio de mensagens de texto e mídia (imagem, áudio);
- visualização do histórico de mensagens e mídias;
- indicador de mensagens não lidas;
- ações rápidas do chat (criar oportunidade, ver contato);
- visualização em tempo real de digitação e novas mensagens;
- arquivamento de conversas.

---

## 3. Escopo não entra

Não entra neste épico:

- templates de mensagens em lote;
- transferências automáticas complexas;
- respostas rápidas (atalhos `/`);
- transcrição de áudio nativa;
- chatbot integrado;
- notas internas privadas no chat (se complexo).

---

## 4. Entidades principais

Entidades envolvidas:

- `conversations`;
- `messages`;
- `users` (membros);
- `contacts`;
- `deals`;
- `timeline_events`.

---

## 5. Regras principais

- Uma conversa pertence a um contato e a um workspace.
- Conversas podem estar não atribuídas ou atribuídas a um membro.
- Apenas membros do mesmo workspace visualizam as conversas.
- Mensagem recebida desarquiva conversa automaticamente.
- Conversa arquivada some da visualização principal.
- Novas mensagens decrementam ou incrementam contador de não lidas.
- Mudança de atribuição gera evento na timeline.

---

## 6. Dependências

Depende de:

- auth/workspaces;
- contatos/deals;
- WhatsApp integration funcional;
- R2 para mídias;
- realtime de WebSocket/Server-Sent Events.

---

## 7. Critérios macro de conclusão

Este épico estará concluído quando:

- interface de Inbox exibe lista de conversas ativas;
- janela de chat exibe histórico de mensagens com mídias;
- usuário pode responder e a mensagem é enviada ao WhatsApp do contato;
- mensagens recebidas aparecem na tela instantaneamente;
- conversa pode ser atribuída a um membro ou arquivada;
- botão de criar oportunidade está disponível no perfil do contato no chat;
- testes cobrem recebimento de mensagens e alteração de responsável.

---

## 8. Riscos e cuidados

- Performance da lista de conversas com muitas mensagens.
- Tratamento de mensagens falhas (exibir status de erro).
- Garantir que apenas membros com acesso ao workspace vejam o chat.
- Manusear arquivos de mídia pesados sem travar a interface.

---

## 9. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- endpoints de conversas e mensagens;
- gateway de WebSockets para Inbox;
- componentes React de Chat e Lista de Conversas;
- lógica de contador de mensagens não lidas;
- lógica de upload de mídias no frontend;
- testes E2E do Inbox.
