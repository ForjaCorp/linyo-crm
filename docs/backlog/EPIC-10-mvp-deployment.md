# EPIC-10 — Deploy Beta de Produção

Status: `in_progress`  
Prioridade: `high`  
Fase: MVP  
Dependência original: após EPIC-07, EPIC-08 e EPIC-09  
Status de roadmap: antecipado após conclusão do Ciclo 1 do EPIC-06 — Incoming Webhooks MVP

---

## 1. Objetivo

Colocar o Linyo CRM em um ambiente de **produção beta** com poucos usuários e dados reais, usando a VPS já existente com Coolify.

Este épico não representa lançamento público nem infraestrutura final de produção.

O objetivo é validar o CRM em ambiente real controlado antes de expandir o produto com os épicos seguintes.

Coolify é uma escolha operacional para este beta, não uma dependência arquitetural permanente do Linyo CRM.

---

## 2. Contexto da antecipação

O backlog original previa a seguinte sequência:

- EPIC-07 — Imports;
- EPIC-08 — Tasks/Notes;
- EPIC-09 — Dashboard/Reports;
- EPIC-10 — MVP Deployment.

Após a conclusão do Ciclo 1 do EPIC-06 — Incoming Webhooks MVP — foi decidido antecipar o EPIC-10 para permitir uso real controlado do sistema em beta production.

Essa antecipação existe para validar:

- autenticação e workspaces em domínio real;
- frontend e API expostos publicamente;
- worker e filas em ambiente persistente;
- webhooks externos;
- migrations, variáveis de ambiente, logs e operação básica.

---

## 3. Escopo entra

Entra neste épico:

- preparar o deploy beta do `web`, `api` e `worker` na VPS existente;
- usar Coolify como camada principal de deploy e operação neste beta;
- configurar domínio, HTTPS e variáveis de ambiente do beta;
- configurar conexão com Supabase Auth, banco, Redis, Evolution API e R2 para uso real controlado;
- garantir execução de migrations no processo de publicação;
- estabelecer backup mínimo e procedimentos básicos de recuperação;
- garantir logs e observabilidade operacional mínima para suporte do beta;
- documentar o fluxo operacional mínimo para subir, atualizar e verificar o ambiente.

---

## 4. Escopo não entra

Não entra neste épico:

- staging separado;
- GitHub Actions como requisito obrigatório para deploy;
- publicação de imagens em GHCR como requisito obrigatório do MVP;
- configuração manual de Nginx fora do fluxo provido pelo Coolify;
- Kubernetes, alta disponibilidade ou auto-scaling;
- observabilidade enterprise;
- refactors grandes de arquitetura;
- novas features de produto;
- expansão de escopo operacional além do necessário para colocar o beta online com segurança mínima.

---

## 5. Arquitetura alvo do beta

A arquitetura alvo para esta fase é:

```txt
[ Usuário Beta ]
       │ (HTTPS)
       ▼
 [ Domínio público ]
       │
       ▼
    [ Coolify ]
       │
       ├─► [ Next.js Web ]
       ├─► [ NestJS API / Incoming Webhooks ]
       ├─► [ Worker em background ]
       └─► [ Serviços de suporte e integrações ]
```

Observações:

- o deploy será feito na VPS já existente;
- Coolify será o orquestrador principal desta fase para reduzir complexidade operacional no beta;
- a operação deve ser simples, rastreável e compatível com um beta de poucos usuários;
- o ambiente é produção beta, não staging.
- o Web App terá rota pública via HTTPS;
- a API terá rota pública via HTTPS, inclusive para incoming webhooks;
- o worker rodará em background e não terá rota pública;
- Postgres e Redis/BullMQ não devem ficar expostos publicamente;
- Supabase Auth e R2 podem permanecer como serviços externos;
- Evolution API só entra neste beta se for necessária para validar inbox e fluxos reais de WhatsApp;
- o produto não deve ficar acoplado ao Coolify;
- os artefatos de deploy devem permanecer portáveis via Dockerfile e Docker Compose sempre que possível;
- futuramente, o deploy pode migrar para outra estratégia sem mudança funcional no produto.

---

## 6. Guardrails de implementação

Este épico deve permanecer enxuto.

Guardrails:

- foco em colocar o MVP utilizável online;
- priorizar decisões simples e reversíveis;
- evitar infraestrutura enterprise antes da hora;
- não usar este épico para introduzir funcionalidades novas;
- não transformar o deploy beta em iniciativa ampla de plataforma.
- tratar Coolify como decisão operacional do beta, não como requisito permanente do produto.

Explicitamente fora do alvo:

- Kubernetes;
- múltiplas réplicas com HA;
- observabilidade corporativa avançada;
- pipelines complexos de release;
- automações de plataforma que não sejam bloqueadoras do beta.

---

## 7. Segurança mínima obrigatória

- segredos não podem ser commitados no repositório;
- produção beta deve usar variáveis de ambiente reais fora do código;
- acesso administrativo à VPS e ao Coolify deve ser restrito;
- banco e Redis não devem ficar expostos publicamente sem necessidade;
- Evolution API deve ficar protegida com autenticação forte;
- backups precisam existir antes de uso continuado com dados reais;
- logs devem evitar exposição indevida de dados sensíveis.

---

## 8. Dependências

Depende de:

- VPS existente disponível para uso do projeto;
- Coolify operacional nessa VPS;
- domínio configurável para o ambiente beta;
- credenciais válidas dos serviços necessários;
- base atual do produto pronta para uso controlado após EPIC-06.

Não depende de:

- conclusão prévia dos EPIC-07, EPIC-08 e EPIC-09;
- pipeline completo de CI/CD com registry externo;
- arquitetura final de produção pública.

---

## 9. Critérios macro de aceite

Este épico estará aceito quando:

- o CRM estiver acessível por HTTPS em domínio real de beta;
- login e acesso por workspace funcionarem em ambiente público controlado;
- `web`, `api` e `worker` estiverem operando de forma estável no beta;
- webhooks de entrada e processamento assíncrono funcionarem no ambiente publicado;
- migrations e variáveis de ambiente estiverem aplicadas com segurança mínima;
- houver backup mínimo definido para dados reais do beta;
- logs permitirem diagnosticar falhas operacionais básicas;
- pelo menos o usuário principal e um usuário convidado puderem testar o sistema.

---

## 10. Riscos e cuidados

- o deploy beta pode gerar demandas operacionais antes do produto estar completo;
- dados reais elevam a necessidade de backup, controle de acesso e gestão de secrets;
- problemas de infraestrutura podem consumir tempo que iria para evolução de produto;
- escopo pode crescer indevidamente se o épico tentar resolver produção final em vez de beta controlado;
- falhas em domínio real, auth, filas, webhooks ou migrations podem bloquear o uso prático do sistema.

---

## 11. Critério para encerrar e voltar ao roadmap

Após o beta estar funcional e validado:

- retomar a execução dos EPIC-07, EPIC-08 e EPIC-09;
- priorizar a sequência com base no feedback real de uso;
- abrir melhorias adicionais de deploy apenas se forem bloqueadoras para continuar usando o CRM.

---

## 12. Notas para detalhamento futuro

Antes da execução detalhada, quebrar este épico em tarefas menores como:

- configuração do projeto no Coolify;
- definição das variáveis de ambiente do beta;
- estratégia de migrations no deploy;
- rotina mínima de backup;
- checklist de smoke test após publicação;
- guia operacional curto para atualização e rollback simples.

---

## 13. Acompanhamento operacional — 2026-09-23

- Os agendamentos diários de backup dos dois PostgreSQL foram criados no
  Coolify. A primeira execução e o teste de restauração ainda estão pendentes.
- Os health checks de Web, API e Worker foram implantados e os três apps
  reportaram `healthy` após o deploy de `2143a66`.
- A compilação por alvo e o cache do BuildKit foram medidos no Coolify. O
  rebuild forçado reduziu a instalação de dependências em Web e API, mas não
  registrou hits do Turbo e ainda exportou/extraiu imagens em 96–135 s. A
  medição de cache de camadas em um build normal e a redução das imagens de
  runtime permanecem como próximos passos.

O [runbook de produção](../engineering/07-production-deployment-runbook.md)
mantém os parâmetros atuais, a linha de base de duração e os passos de
validação.
