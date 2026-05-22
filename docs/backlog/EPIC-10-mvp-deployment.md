# EPIC-10 — Deploy do MVP

Status: `planned`  
Prioridade: `high`  
Fase: MVP  
Depende de: Todos os épicos anteriores

---

## 1. Objetivo

Configurar a infraestrutura de produção, o pipeline de CD (Continuous Delivery) e realizar o deploy do Linyo CRM em uma VPS utilizando Docker Compose.

---

## 2. Escopo entra

Entra neste épico:

- provisionamento e segurança da VPS de produção;
- configuração do Nginx como proxy reverso com SSL automático (Let's Encrypt / Certbot);
- configuração do Docker e Docker Compose na VPS;
- configuração do banco de dados PostgreSQL de produção na VPS (ou DB gerenciado);
- configuração do Redis de produção na VPS (ou gerenciado);
- configuração do cluster de Evolution API em produção;
- setup do Cloudflare R2 para produção;
- setup do Supabase Auth para produção;
- criação de scripts de backup automatizados para o banco de dados;
- pipeline de Continuous Deployment (CD) via GitHub Actions;
- monitoramento básico de logs e status da VPS.

---

## 3. Escopo não entra

Não entra neste épico:

- auto-scaling avançado ou Kubernetes;
- CDN global personalizada de mídia (além do padrão do R2);
- multiregião de banco de dados;
- disaster recovery automatizado multi-nuvem;
- monitoramento premium corporativo (ex: Datadog com planos caros, usar alternativas leves ou open-source/self-hosted se necessário).

---

## 4. Arquitetura de Produção

A arquitetura recomendada para a VPS inicial:

```txt
[ Usuário Final ]
       │ (HTTPS)
       ▼
  [ Nginx Proxy ]
       │
       ├─► [ Next.js Web App (Port 3000) ]
       ├─► [ NestJS API App (Port 4000) ]
       └─► [ Evolution API (Port 8080) ]
```

Serviços auxiliares:
- **Worker Process**: Roda em background consumindo filas Redis.
- **Postgres e Redis**: Rodam em containers Docker separados ou serviços gerenciados, com volumes persistentes seguros.

---

## 5. Regras de Segurança de Infraestrutura

- SSH na VPS deve usar chaves SSH e a porta padrão deve ser alterada ou protegida.
- Firewall (UFW) ativo permitindo apenas portas: `22` (restrito se possível), `80` (redirecionamento) e `443` (HTTPS).
- Banco de dados PostgreSQL de produção NÃO deve ter porta exposta publicamente.
- Evolution API deve ter autenticação por token forte em produção.
- Segredos de produção devem ser gerenciados nos segredos do GitHub Actions (GitHub Secrets) e nunca commitados no repositório.

---

## 6. Pipeline de Continuous Deployment (CD)

O pipeline no GitHub Actions deve:
1. Rodar testes e validações (CI).
2. Construir imagens Docker dos apps (`apps/web`, `apps/api`, `apps/worker`).
3. Fazer push das imagens para um registro de containers privado (GitHub Packages / GHCR).
4. Conectar na VPS via SSH e rodar `docker compose pull` e `docker compose up -d` de forma controlada (rolling update básico).
5. Rodar Prisma Migrations pendentes antes de iniciar os novos containers da API.

---

## 7. Dependências

Depende de:

- todos os códigos de aplicação concluídos e validados;
- conta Cloudflare ativa (R2);
- conta Supabase ativa;
- VPS ativa com IP público e domínio apontado no DNS.

---

## 8. Critérios macro de conclusão

Este épico estará concluído quando:

- o CRM está acessível publicamente via HTTPS (ex: `https://app.linyo.crm`);
- o painel de documentação está público (ex: `https://docs.linyo.crm`);
- Evolution API está acessível com segurança e conectando WhatsApp em produção;
- novas alterações na branch `main` que passam no CI são deployadas automaticamente em até 10 minutos;
- backups diários do banco de dados estão configurados e enviando para R2;
- logs de produção estão acessíveis de forma simplificada;
- testes E2E básicos rodam contra o ambiente de staging/produção pós-deploy para verificar sanidade.

---

## 9. Riscos e cuidados

- Downtime durante prisma migrations complexas (rodar migrações compatíveis com versões anteriores).
- Vazamento de secrets de produção por má configuração do CI/CD ou logs.
- Perda de dados por falta de backup testado (sempre simular uma restauração de backup para validação).
- Exposição acidental de portas de infraestrutura (Postgres/Redis) para a internet pública.

---

## 10. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- scripts de deploy (`deploy.sh`);
- configuração do `docker-compose.prod.yml`;
- script de backup do banco para R2;
- provisionamento de chaves SSH e configuração de segredos no GitHub;
- guia passo a passo de setup inicial de VPS de produção.
