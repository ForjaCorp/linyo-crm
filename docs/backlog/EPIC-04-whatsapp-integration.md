# EPIC-04 — Integração WhatsApp (Evolution API)

Status: `planned`  
Prioridade: `critical`  
Fase: MVP  
Depende de: `EPIC-01 — Auth, Workspaces e Permissões` e `EPIC-02 — Contatos, Leads e Oportunidades`

---

## 1. Objetivo

Implementar a integração com o WhatsApp via Evolution API, cobrindo conexão por QR Code, sincronização de status, recebimento e envio de mensagens e mapeamento para conversas internas.

---

## 2. Escopo entra

Entra neste épico:

- conexão de conta WhatsApp por QR Code;
- sincronização do status da conexão;
- recebimento de mensagens e mídias (texto, imagem, áudio);
- normalização e deduplicação de contatos no recebimento;
- envio de mensagens de texto e mídias básicas;
- mapeamento de mensagens para `conversations` e `messages`;
- criação automática de `lead_event` em novas conversas;
- webhook handler para payloads da Evolution API;
- provider layer para isolar a API de Evolution;
- realtime de mensagens recebidas e enviadas.

---

## 3. Escopo não entra

Não entra neste épico:

- WhatsApp oficial (Meta Cloud API);
- chatbot complexo ou árvore de decisão;
- campanhas de disparo em massa;
- multi-dispositivos além da Evolution;
- áudio transcrevido;
- respostas rápidas (templates);
- automação avançada de mensagens.

---

## 4. Entidades principais

Entidades envolvidas:

- `whatsapp_accounts`;
- `conversations`;
- `messages`;
- `contacts`;
- `lead_events`;
- `deals`;
- `timeline_events`.

---

## 5. Abstração do Provider

Toda operação deve passar pela camada `WhatsAppProvider` para evitar acoplamento direto com a Evolution API.

```txt
WhatsappModule
  -> WhatsAppProvider (Interface)
    -> EvolutionWhatsAppProvider (Implementação)
```

---

## 6. Regras principais

- Uma conta WhatsApp por workspace.
- Mensagem recebida de número novo cria contato normalizado.
- Mensagem recebida de número novo cria `lead_event` e oportunidade aberta (se não houver).
- Mensagens devem ser normalizadas para o modelo interno.
- Mídias recebidas devem ser baixadas e salvas no R2 (metadados no banco).
- Apenas usuários com permissão podem gerenciar conexões.
- Sincronização do status da conta WhatsApp em tempo real.

---

## 7. Dependências

Depende de:

- auth/workspaces;
- contatos/deals;
- Cloudflare R2 para mídias;
- Evolution API rodando em ambiente local/dev;
- WebSocket/realtime.

---

## 8. Critérios macro de conclusão

Este épico estará concluído quando:

- interface exibe QR Code gerado pela Evolution API;
- celular conecta e status muda para `connected`;
- mensagem recebida cria contato, conversa, `lead_event` e deal automaticamente;
- conversa já existente apenas recebe nova mensagem;
- envio de mensagens pelo sistema funciona;
- mídias são salvas no R2 e exibidas na conversa;
- realtime notifica novos eventos na tela;
- testes unitários cobrem o webhook handler e provider mapping.

---

## 9. Riscos e cuidados

- Nunca acoplar Evolution no domínio core.
- Tratar rate limits e conexões caídas.
- Controlar concorrência no processamento de webhooks.
- Não expor chaves da Evolution ao frontend.
- Cuidar da normalização internacional de telefones.

---

## 10. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- contrato do `WhatsAppProvider`;
- endpoints de conexão (QR Code, status);
- controller do webhook de entrada;
- download e upload de mídias para R2;
- worker de envio de mensagens;
- UI de conexão e inbox.
