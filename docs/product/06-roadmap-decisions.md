# Decisões de Roadmap

Status: `draft`  
Produto: **Linyo**  
Repositório: `linyo-crm`  
Escopo: MVP

---

## RD-001 — Antecipar EPIC-10 para Deploy Beta de Produção

Data: `2026-06-10`

---

### Contexto

O backlog original do MVP seguia esta ordem:

- EPIC-07 — Imports;
- EPIC-08 — Tasks/Notes;
- EPIC-09 — Dashboard/Reports;
- EPIC-10 — MVP Deployment.

Após a conclusão do Ciclo 1 do EPIC-06 — Incoming Webhooks MVP — o Linyo já passou a ter fluxo suficiente para uso real controlado.

Na prática, o CRM já conta com base útil para operação beta:

- auth e workspaces;
- contatos;
- pipeline;
- inbox básico;
- incoming webhooks;
- processamento assíncrono;
- criação de `Contact`;
- criação de `LeadEvent`;
- UI de gestão de webhooks;
- logs mascarados.

Também existe uma necessidade concreta de uso:

- o usuário principal quer usar o sistema;
- haverá teste com pelo menos um usuário convidado;
- o ambiente alvo não será staging;
- o ambiente alvo será produção beta com poucos usuários e dados reais.

---

### Decisão

Antecipar o EPIC-10 antes dos EPIC-07, EPIC-08 e EPIC-09.

O objetivo é colocar o Linyo online em **produção beta** para validar o CRM em ambiente real antes de continuar expandindo funcionalidades.

O deploy será feito na VPS já existente usando Coolify.

---

### Motivação

Continuar testando apenas em ambiente local passou a ter retorno menor.

O deploy real tende a revelar riscos e ajustes que não aparecem de forma completa em desenvolvimento local, como:

- CORS;
- Supabase Auth em domínio real;
- API pública;
- worker;
- Redis e BullMQ;
- webhooks externos;
- migrations;
- variáveis de ambiente;
- persistência de dados;
- logs.

Além disso:

- feedback real pode orientar melhor a prioridade dos próximos épicos;
- EPIC-07, EPIC-08 e EPIC-09 agregam valor, mas não bloqueiam um beta controlado;
- validar operação real cedo reduz o risco de acumular features sem comprovar a base operacional.

---

### O que muda

- a ordem do roadmap do MVP é ajustada;
- o EPIC-10 deixa de ser o último passo do bloco atual e passa a ser executado logo após o EPIC-06;
- o foco imediato sai de expansão de feature e vai para validação operacional do produto em ambiente real controlado;
- o deploy passa a mirar beta production na VPS existente com Coolify.

---

### O que não muda

- EPIC-07, EPIC-08 e EPIC-09 continuam planejados;
- esses épicos não foram cancelados;
- o deploy beta não representa produção final nem lançamento público;
- o escopo de uso continua restrito a poucos usuários;
- o EPIC-10 não deve absorver features novas de produto;
- a antecipação do deploy não define Coolify como requisito permanente; ele é apenas o caminho escolhido para o beta atual por já existir uma VPS operada com Coolify.

---

### Riscos

- o ambiente beta pode gerar demandas operacionais antes do produto estar completo;
- dados reais exigem mais cuidado com backup, acesso e secrets;
- o deploy pode consumir mais tempo do que o esperado se o escopo crescer;
- bugs de infraestrutura podem interromper temporariamente a evolução do produto;
- existe risco de o time começar a tratar beta como produção final cedo demais.

---

### Guardrails

- o EPIC-10 deve ser enxuto;
- sem Kubernetes;
- sem alta disponibilidade;
- sem observabilidade enterprise;
- sem refactors grandes;
- sem novas features de produto;
- foco em colocar o MVP funcional online com segurança mínima;
- Coolify deve ser tratado como escolha operacional do beta, sem acoplamento permanente do produto;
- os artefatos de deploy devem permanecer portáveis via Dockerfile e Docker Compose sempre que possível;
- no futuro, a estratégia de deploy pode mudar sem alteração funcional no Linyo CRM.

---

### Critério para voltar ao roadmap

Depois que o deploy beta estiver funcional e validado:

- retomar EPIC-07, EPIC-08 e EPIC-09;
- priorizar a sequência com base no feedback real coletado;
- abrir melhorias adicionais de deploy apenas quando forem bloqueadoras de uso.
