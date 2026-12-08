# Linyo — Roadmap Pós-MVP

Status: `draft`  
Produto: **Linyo**  
Repositório: `linyo-crm`  
Escopo: pós-MVP

---

## 1. Objetivo deste documento

Este documento registra funcionalidades, integrações e evoluções que **não entram no MVP**, mas que devem ser consideradas depois da implementação da base inicial.

Ele existe para evitar dois problemas:

1. colocar complexidade demais no MVP;
2. esquecer decisões importantes que impactam a evolução do produto.

Regra principal:

> O MVP deve ser excelente em CRM simples com WhatsApp QR, inbox, funil, histórico e webhooks. O restante entra depois.

---

## 2. O que fica fora do MVP

Ficam fora do MVP:

```txt
WhatsApp API oficial
Omnichannel
Campanhas em massa
Meta Conversions API completa
Canvas e automações avançadas
Chatbot avançado
Marketplace de integrações
App mobile nativo
Permissões enterprise granulares
Múltiplos provedores expostos ao cliente
BI avançado
Múltiplos funis complexos
Billing completo
```

---

## 3. WhatsApp API oficial

### Status

```txt
post_mvp
```

### Motivo para não entrar no MVP

O público inicial tende a preferir conexão por QR Code, porque:

* é mais rápida de ativar;
* usa o número que o cliente já tem;
* tem menor fricção de entrada;
* não exige processo oficial da Meta logo no início;
* conversa melhor com o cliente low ticket.

### Motivo para entrar depois

A API oficial será importante para clientes mais maduros porque oferece:

* mais estabilidade;
* menor risco operacional;
* templates oficiais;
* estrutura mais profissional;
* melhor caminho para escala;
* possibilidade de recursos oficiais da Meta.

### Regra técnica já decidida

Mesmo no MVP, o código não deve ser acoplado à Evolution.

Deve existir abstração:

```txt
WhatsAppProvider
  -> EvolutionWhatsAppProvider
```

No futuro:

```txt
WhatsAppProvider
  -> EvolutionWhatsAppProvider
  -> MetaOfficialWhatsAppProvider
```

### Requisitos futuros

Para API oficial, será necessário lidar com:

```txt
Meta Business
WABA
phone_number_id
access tokens
webhooks oficiais
templates
janela de atendimento
status de mensagens
categorias de mensagens
custos da API oficial
```

---

## 4. Múltiplos provedores de WhatsApp

### Status

```txt
post_mvp
```

### Descrição

No MVP, o cliente só verá:

```txt
Conectar WhatsApp por QR Code
```

Internamente, o provider inicial será Evolution.

No futuro, podem existir outros providers:

```txt
Evolution self-hosted
Z-API
WPPConnect
Baileys próprio
Meta Cloud API
BSP oficial
```

### Regra

Não expor complexidade de provider para o cliente comum.

O cliente deve escolher algo simples, como:

```txt
QR Code
API oficial
```

E não:

```txt
Evolution
Baileys
WPPConnect
BSP X
```

### Critério para priorizar

Priorizar múltiplos provedores se:

* Evolution se mostrar instável;
* clientes pedirem API oficial;
* margem do produto exigir reduzir custo por número;
* suporte com QR ficar pesado;
* houver oportunidade comercial com provider específico.

---

## 5. Omnichannel

### Status

```txt
post_mvp
```

### Canais possíveis

```txt
Instagram DM
Facebook Messenger
Telegram
E-mail
Chat do site
SMS
```

### Motivo para não entrar no MVP

Omnichannel aumentaria muito o escopo inicial.

O MVP deve ser vendido como CRM com WhatsApp, não como central omnichannel.

### Motivo para considerar depois

Pode ser relevante para operações maiores que querem centralizar outros canais.

### Regra técnica

A arquitetura não deve impedir expansão futura, mas o produto não deve carregar essa complexidade no MVP.

---

## 6. Campanhas em massa

### Status

```txt
post_mvp_cauteloso
```

### Descrição

Campanhas em massa seriam envios para listas ou segmentos.

Exemplos:

```txt
enviar para todos com tag X
enviar para todos os leads frios
enviar sequência para base importada
```

### Motivo para não entrar no MVP

Campanhas em massa aumentam riscos:

* bloqueio de números;
* uso como spam;
* suporte pesado;
* problemas de reputação;
* afastamento do posicionamento de CRM.

### Regra

O Linyo não deve nascer como ferramenta de disparo.

O posicionamento deve continuar sendo:

```txt
CRM para organizar atendimento e vendas pelo WhatsApp
```

E não:

```txt
ferramenta barata de disparo
```

### Condições para considerar depois

Só considerar campanhas se houver:

* opt-in claro;
* controle de descadastro;
* limites de envio;
* logs;
* permissões;
* segmentação segura;
* boas práticas;
* comunicação transparente sobre riscos.

---

## 7. Meta Conversions API for Business Messaging

### Status

```txt
post_mvp
```

### Descrição

Integração para enviar eventos de conversão para a Meta em campanhas de mensagem, especialmente Click-to-WhatsApp.

### Motivo para não entrar no MVP

No MVP, o WhatsApp será via QR Code.

A integração robusta com a Meta depende de capturar e usar corretamente identificadores como `ctwa_clid`, além de configurações oficiais da Meta.

No mundo QR/Evolution/Baileys, esses dados podem ser instáveis, incompletos ou variar por payload.

### O que preparar no MVP

Salvar, quando disponíveis:

```txt
ctwa_clid
ctwa_payload
conversion_data
entry_point_conversion_source
entry_point_conversion_app
external_ad_reply
ad_referral_raw
```

Permitir no MVP:

```txt
detectar origem provável Click-to-WhatsApp
salvar metadados brutos
mostrar insight simples
```

Não permitir no MVP:

```txt
prometer pixel de WhatsApp
enviar eventos para Meta
otimizar campanhas automaticamente
vender como integração CAPI completa
```

### Requisitos futuros

Para implementar corretamente:

```txt
conexão com Meta Business
dataset_id
access token
WABA ou assets oficiais
event mapping
deduplicação
retry
logs
test_event_code
tela de diagnóstico
permissões por workspace
```

Eventos possíveis:

```txt
lead_event.created
deal.stage_changed
deal.won
```

---

## 8. Automações avançadas

### Status

```txt
mvp_parcial
```

### Descrição

O MVP tem um construtor simples por formulários e listas, com gatilhos de
mensagem recebida, novo contato e mudança de etapa. Este item pós-MVP cobre
canvas, condições avançadas, atrasos e encadeamentos.

Exemplos:

```txt
Quando lead entrar -> aplicar tag
Quando mudar etapa -> criar tarefa
Quando ficar 2 dias sem resposta -> avisar vendedor
Quando venda for ganha -> enviar webhook
```

### Motivo para não entrar no MVP

O construtor simples atende as rotinas mais comuns; webhooks de entrada e saída
atendem integrações externas.

### Critério para priorizar

Priorizar quando:

* houver demanda clara por condições e fluxos avançados;
* clientes precisarem de atrasos, ramificações ou encadeamentos.

---

## 9. Chatbot avançado

### Status

```txt
post_mvp
```

### Descrição

Fluxos automatizados de conversa, IA ou árvore de atendimento.

### Motivo para não entrar no MVP

Chatbot é um produto complexo por si só.

Ele pode desviar o Linyo da proposta inicial:

```txt
organizar atendimento e vendas
```

### Futuro possível

```txt
respostas automáticas simples
triagem inicial
qualificação de lead
bot por horário fora de expediente
IA para sugestão de resposta
resumo automático de conversa
```

### Regra

Não prometer substituição de vendedor.

---

## 10. IA no CRM

### Status

```txt
post_mvp
```

### Possibilidades futuras

```txt
resumo de conversa
sugestão de próxima resposta
classificação de temperatura do lead
detecção de intenção
sugestão de tarefa
análise de motivo de perda
resumo diário para gestor
```

### Motivo para não entrar no MVP

IA aumenta custo, complexidade e risco de expectativa errada.

### Critério para priorizar

Priorizar IA depois que o fluxo principal estiver validado com clientes reais.

---

## 11. Permissões avançadas

### Status

```txt
post_mvp
```

### MVP

Papéis fixos:

```txt
admin
manager
seller
```

### Futuro possível

```txt
permissões por módulo
permissões por funil
permissões por campo
permissões por equipe
visibilidade por grupo
restrição por origem
restrição por responsável
```

### Motivo para não entrar no MVP

Permissão granular complica produto, suporte e implementação.

O MVP deve usar papéis simples.

---

## 12. Múltiplos funis avançados

### Status

```txt
post_mvp
```

### MVP

Um funil principal por workspace, com estrutura preparada para múltiplos funis.

### Futuro possível

```txt
funil comercial
funil de suporte
funil de renovação
funil por produto
funil por unidade
funil por equipe
```

### Critério para priorizar

Priorizar quando clientes tiverem operações com processos claramente diferentes.

---

## 13. Relatórios avançados e BI

### Status

```txt
post_mvp
```

### MVP

Dashboard básico:

```txt
novos leads
conversas abertas
conversas sem responsável
oportunidades por etapa
vendas ganhas
valor vendido
motivos de perda
leads por origem
```

### Futuro possível

```txt
conversão por etapa
tempo médio por etapa
tempo médio de resposta
performance por vendedor
performance por origem
performance por campanha
cohort de leads
atribuição multi-touch
forecast
exportações avançadas
```

### Critério para priorizar

Priorizar depois que clientes começarem a pedir visão gerencial mais profunda.

---

## 14. Billing completo

### Status

```txt
post_mvp
```

### MVP

Pode começar com controle manual de plano.

Campos simples:

```txt
plan_name
trial_ends_at
status
```

### Futuro possível

```txt
checkout
assinatura recorrente
trial automático
limite por plano
bloqueio por inadimplência
upgrade/downgrade
notas fiscais
integração com gateway de pagamento
```

### Motivo para não entrar no MVP

Billing completo aumenta escopo e pode atrasar validação do produto.

---

## 15. App mobile nativo

### Status

```txt
post_mvp
```

### Motivo para não entrar no MVP

O MVP deve priorizar web app responsivo.

App nativo aumenta muito o escopo:

```txt
iOS
Android
push notifications
publicação em lojas
manutenção duplicada
```

### Futuro possível

Criar app mobile se uso em campo for muito relevante.

---

## 16. Portal público de API

### Status

```txt
post_mvp
```

### MVP

Webhooks documentados no portal de usuário.

### Futuro possível

```txt
API pública completa
tokens por workspace
rate limits
documentação OpenAPI
playground
SDKs
logs avançados
```

### Critério para priorizar

Priorizar quando usuários técnicos e parceiros começarem a usar integrações com frequência.

---

## 17. Marketplace de integrações

### Status

```txt
post_mvp
```

### Possibilidades futuras

```txt
Make
n8n
Zapier
RD Station
ActiveCampaign
Google Sheets
Hotmart
Kiwify
Eduzz
MemberKit
```

### Motivo para não entrar no MVP

Webhooks são suficientes para validar integrações iniciais.

Marketplace exige suporte, documentação, manutenção e parcerias.

---

## 18. Governança e auditoria avançada

### Status

```txt
post_mvp
```

### MVP

Timeline e logs operacionais básicos.

### Futuro possível

```txt
audit logs completos
exportação de auditoria
histórico de permissões
histórico de login
histórico de alterações sensíveis
retenção configurável
```

---

## 19. Melhorias futuras de importação

### Status

```txt
post_mvp
```

### MVP

Importação por CSV/XLSX com validação, prévia e processamento em background.

### Futuro possível

```txt
mapeamento visual de colunas
salvar templates de importação
importação recorrente
importação por Google Sheets
merge inteligente de duplicados
reverter importação
```

---

## 20. Melhorias futuras de WhatsApp QR

### Status

```txt
post_mvp
```

### Possibilidades

```txt
monitoramento mais avançado de sessão
alertas por e-mail quando desconectar
métricas de estabilidade por número
fila com retry inteligente
múltiplos números por workspace
distribuição por número
```

---

## 21. Critérios gerais para priorizar pós-MVP

Uma feature pós-MVP deve ser priorizada quando atender pelo menos um destes critérios:

```txt
clientes pagantes pediram repetidamente
reduz suporte de forma clara
aumenta retenção
aumenta ticket médio
desbloqueia venda para ICP importante
melhora estabilidade operacional
reduz risco de bloqueio ou perda de dados
```

Evitar priorizar apenas porque:

```txt
é tecnicamente interessante
concorrentes têm
parece bonito para demo
um único cliente pediu
a feature desvia do posicionamento principal
```

---

## 22. Ordem provável de evolução

Sequência sugerida depois do MVP:

```txt
1. Melhorias de estabilidade do WhatsApp QR
2. Relatórios e filtros melhores
3. Automações avançadas com canvas
4. API oficial do WhatsApp
5. Meta Conversions API
6. Campanhas com opt-in
7. Permissões avançadas
8. Omnichannel
9. IA no CRM
10. App mobile
```

Essa ordem pode mudar conforme feedback de clientes reais.

---

## 23. Decisões finais

```txt
API oficial é importante, mas não entra no MVP.
Omnichannel é evolução, não posicionamento inicial.
Campanhas em massa exigem muito cuidado e não devem contaminar o MVP.
Meta CAPI é promissora, mas depende de integração oficial e dados confiáveis.
Webhooks resolvem automação inicial.
Billing completo pode ser manual no começo.
App mobile fica fora.
IA fica fora até validar uso real.
Permissões avançadas ficam fora.
Relatórios avançados ficam fora.
```
