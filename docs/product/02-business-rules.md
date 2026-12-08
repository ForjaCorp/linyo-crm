# Linyo — Regras de Negócio do MVP

Status: `draft`  
Produto: **Linyo**  
Repositório: `linyo-crm`  
Escopo: MVP

---

## 1. Visão geral

O Linyo é um CRM simples para equipes que vendem pelo WhatsApp.

O MVP deve resolver uma dor central:

> Organizar conversas, leads e oportunidades comerciais de negócios que vendem pelo WhatsApp, sem exigir implantação complexa ou treinamento longo.

O produto deve ser simples na interface, mas estruturado internamente.

Regra principal:

> Complexidade no backend, simplicidade para o usuário.

O usuário final não deve precisar entender UTMs, IDs de campanha, eventos técnicos, payloads, provedores de WhatsApp ou arquitetura de automação. Ele deve enxergar apenas informações úteis para vender, atender e gerenciar melhor.

---

## 2. Princípios do MVP

### 2.1 WhatsApp em primeiro lugar

O MVP é focado em WhatsApp via QR Code.

O produto não deve ser vendido como omnichannel no MVP.

O produto não deve depender da API oficial do WhatsApp no MVP.

### 2.2 CRM simples, não simplório

O Linyo deve ser fácil de usar, mas não deve ter uma modelagem frágil.

O sistema deve separar corretamente:

```txt
Contato = pessoa ou empresa atendida
Conversa = relacionamento pelo WhatsApp
Oportunidade = venda ou negociação
Lead event = entrada ou reentrada de um lead
Timeline = histórico do que aconteceu
```

### 2.3 Atendimento, não disparo em massa

O MVP não deve ser uma ferramenta de disparo em massa.

Permitido:

```txt
Responder conversas
Criar leads
Organizar oportunidades
Importar base para gestão comercial
Usar respostas rápidas
Disparar automações controladas via webhook
```

Fora do MVP:

```txt
Campanhas em massa
Aquecimento de número
Sequências frias
Disparo por tag
Ferramentas para burlar bloqueios do WhatsApp
```

### 2.4 Automações simples no CRM

O MVP inclui regras simples montadas por listas e formulários, além dos webhooks.
Automações são executadas em segundo plano e não encadeiam outras automações.

O produto deve permitir:

```txt
Receber leads de ferramentas externas
Enviar eventos para ferramentas externas
Integrar com Make, n8n, landing pages, checkouts e sistemas próprios
```

O construtor oferece os gatilhos de mensagem recebida, novo contato, mudança de
etapa e oportunidade aberta sem atividade por um prazo configurado pelo admin.
Atividade considera atualização da oportunidade e mensagens recentes da
conversa. Uma mesma oportunidade só dispara uma vez enquanto permanecer no
mesmo período de inatividade. Regras aceitam várias condições, todas obrigatórias.
As ações são enviar mensagem, criar tarefa, adicionar etiqueta, mover etapa,
atribuir responsável e chamar webhooks inscritos; uma espera pode ser definida
entre ações. Uma resposta do cliente cancela as continuações pendentes daquela
pessoa no workspace. Só administradores editam regras. Mensagens recebidas
`fromMe` não acionam automações e cada contato pode receber no máximo três
mensagens automáticas em 24 horas.

Webhooks continuam sendo o caminho para integrações externas. Canvas, código,
chatbot e automações avançadas ficam fora do MVP.

### 2.5 Dados técnicos devem virar views úteis

Campos de origem, campanha, UTM, IDs de anúncio e metadados técnicos devem ser salvos com cuidado, mas não devem poluir a experiência do vendedor.

O vendedor deve ver resumos como:

```txt
Origem: Meta Ads
Campanha: Curso X - Maio
Última entrada: Hoje
Lead voltou 2 vezes nos últimos 15 dias
```

E não uma ficha cheia de campos técnicos.

---

## 3. Escopo do MVP

### 3.0 Escopo não é sinônimo de disponibilidade

Este documento descreve o comportamento alvo do MVP. A disponibilidade de cada
fatia no repositório é definida pelo status do épico correspondente em
`docs/backlog/`. Hoje, auth/workspaces, contatos/deals/funil, WhatsApp/inbox e
webhooks de entrada e saída estão implementados. Importações, tarefas/notas/tags,
dashboard e WebSocket continuam planejados para ciclos posteriores do MVP.

### 3.1 Entra no MVP

```txt
WhatsApp via QR Code
Inbox de conversas
Contatos
Oportunidades
Funil comercial
Criação manual de leads
Importação de leads por planilha
Entrada de leads via webhook
Webhooks de saída
Automações simples por formulário
Responsáveis por lead/conversa/oportunidade
Tags
Notas
Tarefas
Timeline/histórico
Respostas rápidas
Campos personalizados simples
Rastreamento de origem e campanha
Dashboard básico
Portal de documentação para usuários
```

### 3.2 Não entra no MVP

```txt
WhatsApp API oficial
Omnichannel
Campanhas em massa
Chatbot avançado
Canvas e automações avançadas
Marketplace de integrações
App mobile nativo
Permissões enterprise granulares
BI avançado
Meta Conversions API completa
Múltiplos provedores de WhatsApp expostos ao cliente
```

### 3.3 Pós-MVP documentado

Devem ficar documentados como evolução:

```txt
WhatsApp API oficial
Meta Conversions API for Business Messaging
Omnichannel
Campanhas com opt-in
Automações avançadas e chatbot
Múltiplos provedores de WhatsApp
Múltiplos funis avançados
Permissões avançadas
Relatórios avançados
```

---

## 4. Workspaces

Um workspace representa uma empresa cliente usando o Linyo.

Regras:

* Todo dado operacional do CRM pertence a um workspace.
* Dados de um workspace nunca podem aparecer em outro workspace.
* Usuários podem participar de mais de um workspace.
* Cada workspace tem seus próprios contatos, funis, tags, webhooks, números de WhatsApp e configurações.
* A unicidade de contatos é por workspace, não global.

Exemplo:

```txt
Workspace A pode ter João com telefone +5582999999999.
Workspace B também pode ter João com telefone +5582999999999.
```

Isso é permitido.

---

## 5. Usuários e membros

### 5.1 Usuário

Usuário é quem acessa o Linyo.

Regras:

* Um usuário possui identidade própria.
* A autenticação será feita via Supabase Auth.
* O backend do Linyo controla workspaces, papéis e permissões.
* O mesmo usuário pode participar de múltiplos workspaces.
* Apenas usuários locais com status `active` podem autenticar na API.
* **Resiliência de Sessão (Auth Retry)**: Em caso de erros transitórios HTTP 401 de autenticação da API (por exemplo, token Supabase expirado no momento do request), a camada de rede do frontend (`apiFetch`) tenta renovar silenciosamente a sessão Supabase e repetir a chamada original uma única vez antes de redirecionar para login ou exibir falhas de segurança.


### 5.2 Membro de workspace

A relação entre usuário e workspace define o papel daquele usuário naquele workspace.

O backend só autoriza membros ativos em workspaces com status `active` ou
`trialing`. Workspaces `suspended` e `cancelled`, assim como workspaces excluídos,
não permitem acesso aos dados do CRM.

Papéis do MVP:

```txt
admin
manager
seller
```

Somente `admin` pode convidar, listar ou gerenciar membros do workspace. O
convite é um link sem envio automático de e-mail, vale por 7 dias e exige que a
pessoa entre com o e-mail convidado. O token é de uso único. Um workspace deve
manter ao menos um administrador ativo; o último administrador não pode ser
removido nem rebaixado.

### 5.3 Busca global

A busca global encontra contatos por nome, telefone ou e-mail, oportunidades
por título e conversas pelo nome ou telefone do contato associado. Cada
categoria retorna no máximo cinco resultados e não pesquisa o conteúdo das
mensagens.

Os resultados respeitam as mesmas permissões das telas correspondentes:
administradores e gerentes veem os registros do workspace; vendedores veem
seus contatos e oportunidades atribuídos e conversas atribuídas a si ou sem
responsável. Toda categoria é filtrada pelo workspace ativo.

### 5.4 Admin

Pode:

```txt
Gerenciar workspace
Conectar WhatsApp
Configurar webhooks
Configurar funil
Gerenciar usuários
Ver todos os contatos
Ver todas as conversas
Ver relatórios
Criar tags
Gerenciar campos personalizados
Importar planilhas
```

### 5.5 Manager

Pode:

```txt
Ver todos os contatos
Ver todas as conversas
Ver todos os negócios
Redistribuir responsáveis
Mover oportunidades
Ver relatórios
Atender conversas
Criar tarefas e notas
```

### 5.6 Seller

Pode:

```txt
Ver suas conversas
Ver seus contatos
Ver suas oportunidades
Responder mensagens
Assumir conversas sem responsável
Mover suas oportunidades
Criar tarefas
Criar notas
Aplicar tags, se permitido
```

### 5.7 Permissões customizadas

Permissões granulares ficam fora do MVP.

### 5.8 Configuração inicial do workspace

O assistente de configuração inicial é oferecido a administradores quando o
workspace ainda não tem contatos, oportunidades, conversas ou WhatsApp conectado.
Ele apresenta o WhatsApp e os convites como etapas opcionais, e usa o funil
padrão já criado para o workspace. Nenhuma etapa bloqueia o uso do CRM.

Somente administradores acessam o assistente. Workspaces com operação existente
não são redirecionados para ele. A configuração pode ser reaberta pelo menu; o
progresso exibido vem das contas WhatsApp, do funil e dos membros atuais.

O MVP usa papéis fixos.

---

## 6. Contatos

Contato representa a pessoa ou empresa atendida.

### 6.1 Identificador principal

No MVP, o telefone é o identificador principal do contato quando conhecido.
Mensagens recebidas com LID sem número criam contato sem telefone; o LID fica
em campo técnico próprio e nunca é exibido como telefone. Quando a Evolution
informar o número junto ao LID, o contato existente é atualizado.

Regra:

```txt
Um workspace não deve ter dois contatos ativos com o mesmo telefone.
```

Telefone deve ser normalizado em formato internacional.

Exemplo:

```txt
+5582999999999
```

### 6.2 E-mail

O e-mail não deve ser único no MVP.

Motivos:

* pessoas podem compartilhar e-mail;
* empresas podem usar o mesmo e-mail para vários contatos;
* responsáveis financeiros podem usar o mesmo e-mail de contato;
* bloquear isso pode atrapalhar a operação.

Regra:

```txt
Telefone é único por workspace.
E-mail pode se repetir.
```

Em inbound WhatsApp do Brasil, o sistema deve considerar variações com e sem o nono dígito antes de criar um novo contato.

Essa regra evita duplicatas novas. Duplicatas antigas não são fundidas automaticamente: o merge precisa ser explícito, assistido e restrito a ADMIN/MANAGER.

Se um e-mail repetido for detectado, o sistema pode exibir alerta, mas não deve bloquear por padrão.

### 6.3 Criação automática

O contato pode ser criado por:

```txt
Criação manual
Importação por planilha
Webhook de entrada
Mensagem recebida no WhatsApp
```

### 6.4 Atualização segura

Quando um contato existente é encontrado pelo telefone, o sistema não deve sobrescrever dados importantes sem critério.

Regra padrão:

```txt
Se o campo existente estiver vazio, preencher.
Se o campo existente já tiver valor, manter.
```

Exceções podem existir futuramente por configuração do workspace.

### 6.5 Merge assistido de contatos duplicados

Contatos já duplicados podem ser consolidados por uma ação explícita de merge assistido.

Regras do MVP:

```txt
somente ADMIN e MANAGER podem mesclar contatos
merge é transacional e assistido, nunca automático
contato perdedor é soft-deleted
histórico operacional é preservado
casos ambíguos retornam erro 409
```

Conflitos reais que bloqueiam o merge no v1:

```txt
conversa duplicada na mesma conta WhatsApp
deal OPEN no mesmo pipeline
```

Em caso de conflito, o sistema deve retornar a lista estruturada de conflitos e não alterar nenhum dado.

---

## 7. Origem do lead e método de entrada

É obrigatório separar duas coisas:

```txt
Método de entrada no CRM
Origem comercial real do lead
```

### 7.1 Método de entrada

Responde:

> Como esse lead chegou ao Linyo?

Valores possíveis:

```txt
manual
spreadsheet_import
webhook
whatsapp_message
api
system
```

### 7.2 Origem comercial real

Responde:

> De onde esse lead veio comercialmente?

Valores possíveis:

```txt
meta_ads
google_ads
linkedin_ads
instagram
whatsapp
referral
event
organic
direct
cold_outreach
checkout
unknown
other
```

### 7.3 Exemplo importante

Um lead pode ser criado manualmente, mas ter origem em Meta Ads.

Exemplo:

```txt
ingestion_method = manual
source_platform = meta_ads
source_channel = paid_social
campaign_name = Curso X - Maio
```

Outro exemplo:

```txt
ingestion_method = spreadsheet_import
source_platform = google_ads
source_channel = paid_search
campaign_name = Pesquisa Curso X
```

Outro exemplo:

```txt
ingestion_method = webhook
source_platform = meta_ads
source_channel = paid_social
campaign_name = Lead Ads Maio
```

Regra:

> O método de entrada nunca deve substituir a origem comercial real.

---

## 8. Lead events

Um `lead_event` representa uma entrada ou reentrada de um contato no CRM.

Sempre que um lead entra ou retorna por uma nova origem relevante, o sistema deve criar um novo `lead_event`.

### 8.1 Quando criar lead_event

Criar `lead_event` em:

```txt
Lead criado manualmente
Lead importado por planilha
Lead recebido via webhook
Primeira mensagem de contato novo a partir de origem comercial confiável
Qualificação manual explícita no Inbox
Reentrada relevante de contato existente
```

Regra crítica: WhatsApp inbound genérico não cria `lead_event` automaticamente.

### 8.2 Histórico não deve ser sobrescrito

Regra:

> Nunca sobrescrever histórico de origem. Criar um novo lead_event.

Exemplo:

```txt
João entrou por Meta Ads em maio.
João voltou por Google Ads em junho.
```

O contato continua sendo o mesmo, mas terá dois eventos de entrada.

### 8.3 Contato deve guardar resumo

O contato pode guardar:

```txt
first_lead_event_id
last_lead_event_id
original_source
last_source
```

Regras:

```txt
original_source nunca muda
first_lead_event_id nunca muda
last_source pode mudar
last_lead_event_id pode mudar
```

### 8.4 Canal de última interação

Origem comercial e última interação não são a mesma coisa.

Exemplo:

* contato veio de Meta Ads;
* depois respondeu pelo WhatsApp.

A origem comercial continua Meta Ads, mas o canal de última interação é WhatsApp.

Portanto, contato também deve ter:

```txt
last_interaction_channel
last_interaction_at
```

---

## 9. Campanhas, UTMs e plataformas de ads

O Linyo deve tratar campos de origem e campanha como dados nativos, não apenas campos personalizados.

### 9.1 Campos nativos de atribuição

Campos que devem ser tratados como estruturais:

```txt
utm_source
utm_medium
utm_campaign
utm_content
utm_term

campaign_id
campaign_name

adset_id
adset_name

adgroup_id
adgroup_name

ad_id
ad_name

creative_id
creative_name

keyword
placement
device
network

click_id
gclid
fbclid
li_fat_id

form_id
form_name
external_lead_id

landing_page_url
referrer_url
```

### 9.2 Meta Ads

Campos relevantes:

```txt
source_platform = meta_ads
source_channel = paid_social
campaign_id
campaign_name
adset_id
adset_name
ad_id
ad_name
creative_id
creative_name
form_id
form_name
fbclid
external_lead_id
```

### 9.3 Google Ads

Campos relevantes:

```txt
source_platform = google_ads
source_channel = paid_search
campaign_id
campaign_name
adgroup_id
adgroup_name
ad_id
creative_id
keyword
placement
device
network
gclid
utm_source
utm_medium
utm_campaign
utm_content
utm_term
```

### 9.4 LinkedIn Ads

Campos relevantes:

```txt
source_platform = linkedin_ads
source_channel = paid_social
campaign_id
campaign_name
creative_id
creative_name
form_id
form_name
li_fat_id
external_lead_id
```

### 9.5 Campos personalizados

Campos específicos do negócio devem ser custom fields.

Exemplos:

```txt
produto de interesse
curso desejado
temperatura
renda declarada
cidade
tipo de imóvel
modelo do carro
plano escolhido
resposta de quiz
```

### 9.6 Payload bruto

Todo payload de entrada deve ser preservado em log ou raw payload quando aplicável.

Objetivo:

```txt
debug
auditoria
suporte
recuperação de informação não mapeada
```

---

## 10. Oportunidades

Oportunidade representa uma venda ou negociação.

Regra central:

```txt
Contato não é oportunidade.
Conversa não é oportunidade.
Oportunidade é a negociação comercial.
```

### 10.1 Relações

Uma oportunidade:

```txt
pertence a um workspace
pertence a um contato
pertence a um pipeline
pertence a uma etapa do pipeline
pode ter responsável
pode ter origem/campanha
pode ter status open, won, lost ou discarded
```

### 10.2 Uma oportunidade aberta por contato no funil principal

No MVP, para evitar bagunça:

```txt
Um contato pode ter apenas uma oportunidade aberta no funil principal.
```

Se o mesmo contato entrar de novo enquanto já existe oportunidade aberta, não criar novo card automaticamente.

Nesse caso:

```txt
criar lead_event
criar deal_touchpoint
atualizar last_touch_lead_event_id
gerar timeline
```

### 10.3 Quando criar nova oportunidade automaticamente

Criar nova oportunidade automaticamente **APENAS** se a origem for estruturada ou confiável:

```txt
formulário / lead manual
importação de planilha
webhook de entrada estruturado
futuro: origem comercial confiável via anúncio (se houver metadados)
futuro: regra explícita do workspace
```

**Não** criar oportunidade automaticamente para:

```txt
inbound WhatsApp orgânico/genérico
outbound pelo celular (fromMe)
outbound pelo CRM
mensagens futuras de bot/automação sem regra explícita
```

### 10.4 Qualificação Manual no Inbox

Toda conversa genérica de WhatsApp cai no Inbox como Triagem. 
Oportunidades a partir dessas conversas só devem ser criadas via qualificação manual:

```txt
Ação humana "Qualificar Oportunidade" no Inbox cria LeadEvent + Deal
Se já existir deal aberto para o contato, o sistema deve reaproveitar o deal existente
```

### 10.5 Descarte de Oportunidade (DISCARDED)

Uma oportunidade pode ser descartada se não for uma venda válida, recebendo status `DISCARDED`.
`DISCARDED` **não** conta como `LOST` e **não** afeta taxas de conversão ou de perda do funil comercial.

O histórico é preservado e o descarte deve incluir um motivo (`discard_reason`).
Motivos de descarte:

```txt
NOT_OPPORTUNITY (Não era oportunidade comercial)
SPAM (Spam/Golpe)
PERSONAL (Assunto Pessoal)
SUPPLIER (Fornecedor)
DUPLICATE (Duplicado)
TEST (Teste interno)
OTHER (Outro)
```

### 10.6 Touchpoints

Se um lead volta por outra campanha enquanto existe uma oportunidade aberta, o sistema deve registrar um touchpoint.

Exemplo:

```txt
created_from: Meta Ads / Campanha Maio
reentry: Google Ads / Campanha Junho
```

Isso permite analisar a venda por diferentes modelos de atribuição futuramente.

---

## 11. Pipeline e etapas

No MVP, cada workspace deve começar com um funil principal.

### 11.1 Etapas padrão

```txt
Novo lead
Em atendimento
Qualificado
Oferta enviada
Ganho
Perdido
```

### 11.2 Tipos de etapa

Cada etapa deve ter um tipo:

```txt
open
won
lost
```

### 11.3 Movimento entre etapas

Quando uma oportunidade muda de etapa:

```txt
validar permissão
validar workspace
salvar etapa anterior
atualizar etapa atual
criar timeline_event
agendar webhook de saída somente quando essa capacidade for entregue
atualizar visão do funil
```

### 11.4 Ganho e perdido são fluxos próprios

Mover para etapa de ganho não é apenas mudar coluna.

Deve executar o fluxo de venda ganha.

Mover para etapa de perda não é apenas mudar coluna.

Deve executar o fluxo de venda perdida.

---

## 12. Venda ganha

Quando uma oportunidade for marcada como ganha:

```txt
status = won
won_at = now
pipeline_stage_id = etapa de ganho
value = valor informado ou já existente
```

Regras:

* Deve gerar timeline.
* Deve disparar evento `deal.won`, se houver webhook ativo.
* Deve atualizar dashboard.
* Valor pode ser opcional no MVP, mas o sistema deve incentivar preenchimento.

Configuração futura:

```txt
exigir valor ao ganhar: sim/não
```

---

## 13. Venda perdida

Quando uma oportunidade for marcada como perdida:

```txt
status = lost
lost_at = now
lost_reason_id = motivo escolhido
lost_reason_note = observação opcional
pipeline_stage_id = etapa de perda
```

Regras:

* Motivo de perda deve ser obrigatório.
* Deve gerar timeline.
* Deve disparar evento `deal.lost`, se houver webhook ativo.
* Deve atualizar dashboard.

Motivos padrão:

```txt
Sem resposta
Preço
Sem interesse
Comprou de concorrente
Sem fit
Duplicado
Outro
```

---

## 14. WhatsApp QR

O MVP usa WhatsApp via QR Code.

Para o cliente, a experiência deve ser:

```txt
Conectar WhatsApp por QR Code
```

O cliente não precisa saber se por baixo existe Evolution, Baileys ou outro componente.

### 14.1 Status do número

Status possíveis:

```txt
pending_qr
connected
disconnected
reconnecting
error
blocked
```

### 14.2 Regras

* Cada número conectado pertence a um workspace.
* No MVP, o plano pode limitar a um número por workspace.
* O sistema deve mostrar claramente quando o WhatsApp está desconectado.
* O sistema não deve fingir que uma mensagem foi enviada se o WhatsApp estiver desconectado.
* Mensagens com falha devem aparecer para o usuário.
* O sistema não deve prometer recuperar mensagens perdidas enquanto o número estava desconectado.

### 14.3 Reconexão

Quando o WhatsApp desconectar:

```txt
atualizar status
salvar last_disconnected_at
gerar timeline_event
notificar usuários/admins
bloquear ou falhar novos envios
mostrar botão de reconectar
```

Quando reconectar:

```txt
atualizar status
salvar last_connected_at
gerar timeline_event
```

---

## 15. Conversas

Conversa representa o relacionamento via WhatsApp entre um contato e um número conectado.

Regra:

```txt
Conversa = workspace + contato + número de WhatsApp
```

### 15.1 Estados da conversa

```txt
new
open
waiting_contact
resolved
archived
```

### 15.2 Criação

Uma conversa (`Conversation`) só deve ser criada no banco de dados quando houver uma mensagem real (inbound ou outbound).

Criar conversa quando:

```txt
lead manda mensagem no WhatsApp (inbound)
usuário envia a primeira mensagem outbound real para o contato
```

Não criar conversa automaticamente apenas porque um lead foi criado manualmente, importado ou porque o usuário clicou em "Conversar".

#### 15.2.1 Início de Conversa (Start Conversation)

Ao clicar no botão "Conversar" em um Contato ou em um Deal Card:
- Se já existir uma conversa no banco de dados para esse contato, a UI deve navegar diretamente para o Inbox com o `conversationId` selecionado.
- Se **não** existir uma conversa prévia, o sistema abre o Inbox no modo de preparação (`/dashboard/inbox?contactId=<id>&mode=start`).
- Nenhuma conversa vazia ou "fantasma" é criada no banco de dados com esse clique.
- O registro da conversa e da primeira mensagem outbound no banco de dados só ocorre no momento em que o usuário digita e **envia** a primeira mensagem.
- Se o contato não possuir um número de telefone válido ou se nenhuma conta de WhatsApp estiver conectada ao workspace, o sistema deve exibir um erro amigável na tela.
- Este fluxo de iniciar conversa de forma outbound não dispara nenhum evento de qualificação comercial (`LeadEvent` ou `Deal`) de forma automática.


### 15.3 Reabertura

Mensagem recebida deve reabrir conversa se ela estiver:

```txt
resolved
archived
waiting_contact
```

### 15.4 Responsável

A conversa pode ter responsável.

Regras:

* conversa sem responsável fica em fila geral;
* vendedor pode assumir conversa sem responsável;
* se vendedor responder conversa sem responsável, ele assume automaticamente;
* manager/admin pode transferir responsável.

---

## 16. Mensagens

Mensagens podem ser recebidas ou enviadas.

### 16.1 Direção

```txt
inbound
outbound
```

### 16.2 Tipo de remetente

```txt
contact
user
automation
system
```

### 16.3 Tipos de mensagem

```txt
text
image
audio
document
video
sticker
unknown
```

### 16.4 Status

```txt
pending
sent
delivered
read
failed
```

### 16.5 Falhas

Toda tentativa relevante de envio deve ficar registrada.

Se o WhatsApp estiver desconectado:

```txt
não enviar silenciosamente
registrar falha
mostrar erro claro
```

Mensagem sugerida:

```txt
Não foi possível enviar. O WhatsApp está desconectado.
```

#### 16.5.1 Falha de Destinatário Inexistente (exists:false)

Se o worker de outbound tentar processar a mensagem e a Evolution API retornar que o número não está registrado no WhatsApp (`exists:false`):
- O worker deve marcar a mensagem imediatamente com o status `FAILED` e definir `failureReason` como `"Número não encontrado no WhatsApp."`.
- O processamento falha definitivamente na primeira tentativa, **sem realizar novas tentativas** ou retries na fila de mensagens (BullMQ).
- A interface do Inbox deve recuperar esse status e exibir o erro claro ao usuário na thread correspondente.


---

## 17. Inbox

O inbox é uma das principais telas do produto.

### 17.1 Regra de leitura e não lidas

`unreadCount` é um estado operacional interno do CRM, não um espelho do "lido" do WhatsApp.

Regras:

```txt
read/seen remoto no app WhatsApp não deve zerar unread no CRM
outbound humano pelo CRM não deve zerar unread automaticamente
outbound por automação/bot nunca deve zerar unread
mensagem enviada pelo WhatsApp conectado, se chegar como fromMe, deve ser tratada como outbound no histórico, sem alterar unread
```

Esse comportamento já está implementado para mensagens `fromMe` recebidas via webhook da Evolution.

A conversa só deve virar lida por ação humana no CRM:

```txt
abrir conversa no Inbox
ação explícita futura de "marcar como lida"
```

Motivo:

> Preservar o track operacional da equipe. Se automação, bot ou outbound limpar unread, conversas que ainda exigem atenção humana podem sumir da fila de trabalho.

### 17.2 Funcionalidades do inbox

Deve permitir:

```txt
ver conversas
filtrar por responsável
filtrar conversas sem responsável
responder mensagens
assumir conversa
transferir conversa
ver dados essenciais do contato
ver oportunidade relacionada
mover etapa do funil
aplicar tags
criar nota
criar tarefa
usar resposta rápida
```

### 17.3 Interface simples

A tela de conversa deve priorizar:

```txt
nome do contato
telefone
etapa do funil
responsável
tags
última origem resumida
histórico da conversa
campo de resposta
```

Campos técnicos devem ficar ocultos ou em área avançada.

---

## 18. Respostas rápidas

O MVP deve permitir respostas rápidas internas.

Regras:

* respostas rápidas pertencem ao workspace;
* podem ser criadas por admin ou manager;
* vendedores podem usar respostas rápidas;
* somente admin e manager podem criar ou remover respostas rápidas;
* podem conter variáveis simples futuramente.

Exemplo:

```txt
Oi, {{nome}}! Vi seu cadastro aqui. Posso te ajudar?
```

Templates oficiais do WhatsApp ficam fora do MVP.

---

## 19. Criação manual de lead

Usuário pode criar lead manualmente.

Campos mínimos:

```txt
nome
telefone
e-mail opcional
origem do lead
responsável
etapa
tags
observação
```

Importante:

> Origem do lead não é necessariamente “manual”.

Exemplo:

```txt
Lead criado manualmente
Origem real: Meta Ads
Campanha: Curso X - Maio
```

Processo:

```txt
normalizar telefone
buscar contato por workspace + telefone
criar ou atualizar contato
criar lead_event com ingestion_method = manual
criar oportunidade se não houver aberta
se houver oportunidade aberta, registrar touchpoint
aplicar tags
criar nota se houver observação
gerar timeline
```

---

## 20. Importação por planilha

A importação por planilha serve para alimentar o CRM, não para disparar mensagens em massa.

No MVP, o upload aceita CSV e XLSX de até 10 MiB e 50 mil linhas. O arquivo original não é armazenado: só as linhas interpretadas ficam no Postgres. A prévia informa linhas válidas, contatos novos e existentes, duplicidades e erros. O relatório CSV de erros neutraliza valores que poderiam ser interpretados como fórmulas por planilhas.

### 20.1 Modelo base

Colunas recomendadas:

```txt
nome
telefone
email
origem
canal
campanha
anuncio
responsavel_email
etapa
tags
observacao
produto_interesse
```

Colunas técnicas opcionais:

```txt
source_platform
source_channel
utm_source
utm_medium
utm_campaign
utm_content
utm_term
campaign_id
campaign_name
adset_id
adset_name
adgroup_id
adgroup_name
ad_id
ad_name
creative_id
creative_name
form_id
form_name
gclid
fbclid
li_fat_id
external_lead_id
```

### 20.2 Obrigatório

```txt
telefone
```

### 20.3 Fluxo

```txt
usuário sobe arquivo
sistema valida
sistema mostra prévia
usuário confirma
sistema processa em background
sistema mostra resultado
```

### 20.4 Duplicidade

Se telefone já existir:

```txt
não criar contato duplicado
criar lead_event
atualizar last_source
anexar à oportunidade aberta se existir
criar nova oportunidade apenas se não houver aberta
```

Se telefone se repetir dentro da própria planilha:

```txt
processar primeira ocorrência
marcar demais como duplicadas ou ignoradas no MVP
```

### 20.5 Atualização segura

Por padrão:

```txt
preencher campos vazios
não sobrescrever campos preenchidos
```

### 20.6 Mensagens após importação

Não permitir no MVP:

```txt
Importar planilha e enviar mensagem automática para todos
```

Permitido:

```txt
criar contatos
criar oportunidades
aplicar tags
atribuir responsáveis
criar tarefas
```

---

## 21. Webhook de entrada

Webhook de entrada permite que sistemas externos criem ou atualizem leads.

Exemplos:

```txt
landing pages
formulários
Make
n8n
checkouts
Typeform
RD Station
Google Sheets
sistemas próprios
```

### 21.1 Regras

* cada workspace pode ter uma ou mais chaves de webhook;
* token deve autenticar a chamada;
* token real deve ser salvo como hash quando aplicável;
* toda chamada deve gerar log;
* payload inválido deve retornar erro claro.

### 21.2 Processo

```txt
autenticar token
salvar log como received
validar payload
normalizar telefone
buscar contato
criar ou atualizar contato
criar lead_event com ingestion_method = webhook
criar ou atualizar oportunidade
criar deal_touchpoint
aplicar tags
salvar campos personalizados
gerar timeline
disparar webhooks de saída
atualizar log como processed ou failed
retornar resposta
```

### 21.3 Webhook é método de entrada

Webhook não define sozinho a origem real.

Exemplo:

```txt
ingestion_method = webhook
source_platform = meta_ads
source_channel = paid_social
campaign_name = Curso X - Maio
```

---

## 22. Webhook de saída

Webhook de saída permite que o Linyo avise sistemas externos quando algo acontece.
Eventos registrados na timeline podem ser enviados aos destinos HTTPS ativos
configurados no workspace.

### 22.1 Eventos MVP

```txt
contact.created
contact.updated
lead_event.created
deal.created
deal.stage_changed
deal.won
deal.lost
conversation.created
message.received
message.sent
task.created
task.completed
```

### 22.2 Regras

* admin cadastra URL HTTPS pública na porta padrão, sem credenciais embutidas;
* admin escolhe eventos;
* entregas são assíncronas;
* falha de webhook não pode travar a ação principal;
* cada entrega registra tentativas, status e resposta;
* são feitas até quatro tentativas, com espera de 1, 5 e 30 minutos;
* o payload é assinado com HMAC-SHA256 no header `X-Linyo-Signature`;
* endereços privados/locais são bloqueados após resolução DNS e em cada redirect.

### 22.3 Versionamento

Payloads de webhook devem ser versionados desde o começo.

Exemplo:

```json
{
  "event": "deal.won",
  "api_version": "v1",
  "occurred_at": "2026-05-21T15:30:00Z"
}
```

---

## 23. Tags

Tags pertencem ao workspace.

Regras:

* tag pode ser aplicada em contato;
* tag pode ser aplicada em oportunidade, se implementado no MVP;
* nomes de tag devem ser únicos por workspace;
* tags ajudam filtros, organização e automações futuras.

Exemplos:

```txt
quente
frio
aluno antigo
indicação
boleto
high ticket
suporte
```

---

## 24. Campos personalizados

Campos personalizados devem permitir flexibilidade sem bagunçar o core.

Tipos iniciais:

```txt
texto
número
data
seleção
booleano
url
```

### 24.1 Uso correto

Usar campos personalizados para dados específicos do negócio.

Exemplos:

```txt
curso desejado
produto de interesse
temperatura
cidade
renda
tipo de imóvel
```

### 24.2 Não usar campos personalizados para

```txt
UTMs
origem
campanha
ad_id
campaign_id
gclid
fbclid
telefone
responsável
status da oportunidade
etapa do funil
```

Esses devem ser campos nativos.

---

## 25. Notas

Notas são registros manuais adicionados por usuários.

Regras:

* nota pode estar ligada a contato, oportunidade ou conversa;
* nota deve entrar na timeline;
* nota deve registrar autor e data.
* notas podem ser editadas ou removidas pelo autor; administradores do workspace também podem fazer isso;
* remoção é lógica e mantém os eventos já gravados na timeline.

---

## 26. Tarefas

Tarefas ajudam vendedores a acompanhar próximos passos.

Campos principais:

```txt
título
descrição
responsável
data de vencimento
status
contato relacionado
oportunidade relacionada
conversa relacionada
```

Status:

```txt
pending
completed
cancelled
```

Regras:

* tarefa vencida pode ser calculada por data;
* tarefa concluída deve gerar timeline;
* tarefa pode ser criada manualmente;
* tarefa pertence ao workspace e pode ser atribuída a um membro ativo desse workspace;
* vendedores veem as tarefas atribuídas a si; administradores e gerentes veem as tarefas do workspace;
* alterações e conclusão de tarefa geram eventos imutáveis na timeline;
* automações criando tarefas ficam para evolução posterior, mas o modelo deve permitir.

---

## 27. Timeline

Timeline é obrigatória no MVP.

Ela registra eventos importantes no relacionamento com o lead.

Eventos possíveis:

```txt
contato criado
contato atualizado
lead_event criado
oportunidade criada
etapa alterada
venda ganha
venda perdida
mensagem recebida
mensagem enviada
conversa atribuída
tag adicionada
tag removida
nota criada
tarefa criada
tarefa concluída
webhook recebido
webhook enviado
WhatsApp conectado
WhatsApp desconectado
```

Regra:

> Toda ação importante deve gerar timeline.

Timeline é parte central do valor do CRM.

---

## 28. Dashboard básico

O dashboard do MVP deve ser simples.

Indicadores comerciais no painel inicial:

```txt
novos leads
oportunidades abertas
oportunidades abertas por etapa
vendas ganhas e valor ganho
vendas perdidas e valor perdido
taxa de conversão = vendas ganhas / (vendas ganhas + vendas perdidas)
motivos de perda
leads por origem
```

Os indicadores de leads, ganhos, perdas, conversão, valores, motivos de perda e
origem usam o período selecionado. A distribuição por etapa representa o funil
aberto no momento. Os valores somam o valor registrado nas oportunidades; um
valor ausente conta como zero. Todos os resultados pertencem ao workspace ativo.

Filtros de período disponíveis:

```txt
últimos 7 dias
últimos 30 dias
mês atual
```

BI avançado fica fora do MVP.

---

## 29. Documentação de usuário

O MVP deve ter portal de documentação para reduzir suporte.

A documentação deve ajudar:

```txt
vendedores
gerentes
admins
usuários técnicos
```

Temas mínimos:

```txt
primeiros passos
conectar WhatsApp
reconectar WhatsApp
criar lead manual
importar planilha
usar inbox
usar funil
configurar webhook de entrada
configurar webhook de saída quando disponível
entender limitações do WhatsApp QR
boas práticas de atendimento
```

---

## 30. Meta Conversions API e campanhas de mensagem

A integração completa com Meta Conversions API for Business Messaging fica fora do MVP.

Porém, o MVP deve preparar o modelo para capturar metadados de anúncios Click-to-WhatsApp quando disponíveis.

Salvar, se vierem:

```txt
ctwa_clid
ctwa_payload
conversion_data
entry_point_conversion_source
entry_point_conversion_app
external_ad_reply
ad_referral_raw
```

No MVP, permitido:

```txt
detectar origem provável Click-to-WhatsApp
salvar metadados brutos
mostrar insight simples
```

Fora do MVP:

```txt
enviar eventos para Meta
prometer pixel de WhatsApp
otimizar campanhas automaticamente
```

---

## 31. Limitações que devem ser transparentes

O Linyo usa WhatsApp via QR Code no MVP.

Portanto, deve haver transparência sobre:

```txt
possíveis desconexões
necessidade de reconectar QR
risco maior que API oficial
não garantia de recuperação de mensagens durante desconexão
não recomendado para disparo em massa
```

A comunicação não deve assustar o cliente, mas também não deve prometer estabilidade de API oficial.

---

## 32. Regras finais do MVP

Decisões consolidadas:

```txt
MVP focado em WhatsApp QR.
API oficial fica para pós-MVP.
Omnichannel fica para pós-MVP.
Campanhas em massa ficam fora.
Contato é único por telefone dentro do workspace.
E-mail de contato não é único.
Usuário pode participar de múltiplos workspaces.
Método de entrada e origem real são coisas diferentes.
Todo lead_event relevante deve ser preservado.
Reentrada por campanha não duplica oportunidade aberta.
Timeline é obrigatória.
Webhooks são assíncronos.
Falha de webhook não trava ação principal.
WhatsApp desconectado deve ser visível.
Mensagem falha deve ser registrada.
Complexidade técnica não deve aparecer para vendedor comum.
```

## Confiabilidade da conexão WhatsApp

- A recuperação manual consulta no máximo 100 mensagens, limitadas às últimas 24 horas.
- Mensagens repetidas são ignoradas pelo identificador do provedor.
- Mensagens `fromMe` recuperadas entram no histórico como enviadas e não aumentam `unread_count` nem acionam efeitos comerciais.
- O reset remove a sessão do provedor e recria a instância mantendo a conta e o workspace no Linyo; desconectar continua sendo apenas logout.
- A reconciliação preserva `CONNECTED` diante de relatos transitórios `CONNECTING` ou `DISCONNECTED`, e não promove `DISCONNECTED` apenas por uma resposta `CONNECTED` isolada.
