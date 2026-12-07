# EPIC-01 — Auth, Workspaces e Permissões

Status: `done`  
Prioridade: `critical`  
Fase: MVP  
Depende de: `EPIC-00 — Foundation`

---

## 1. Objetivo

Implementar a base de autenticação, workspaces, membros e permissões do Linyo.

Este épico deve garantir que o usuário consiga:

- entrar no sistema;
- ser identificado pelo Supabase Auth;
- ter um usuário interno no Linyo;
- participar de um ou mais workspaces;
- selecionar o workspace ativo;
- ter permissões aplicadas por papel;
- acessar apenas dados do workspace autorizado.

---

## 2. Escopo entra

Entra neste épico:

- integração com Supabase Auth;
- validação de JWT no backend;
- criação/sincronização da tabela `users`;
- criação de `workspaces`;
- criação de `workspace_members`;
- papéis fixos: `admin`, `manager`, `seller`;
- guards/middlewares de workspace;
- helpers de autorização;
- seleção de workspace no frontend;
- criação inicial de workspace;
- seed básico de workspace e usuário admin para desenvolvimento;
- proteção de rotas autenticadas;
- documentação mínima de auth/workspaces.

---

## 3. Escopo não entra

Não entra neste épico:

- billing;
- planos pagos;
- permissões granulares customizadas;
- times/equipes avançadas;
- SSO enterprise;
- 2FA customizado;
- auditoria avançada de login;
- convite completo por e-mail transacional, salvo se for muito simples;
- gestão avançada de usuários.

---

## 4. Entidades principais

Entidades envolvidas:

- `users`;
- `workspaces`;
- `workspace_members`.

---

## 5. Regras principais

- Supabase Auth responde quem é o usuário.
- O backend do Linyo responde quais workspaces esse usuário pode acessar.
- Usuário pode participar de múltiplos workspaces.
- O mesmo usuário pode ter papéis diferentes em workspaces diferentes.
- Nenhuma rota de dados operacionais pode funcionar sem `workspace_id`.
- Frontend não é fonte de verdade de permissão.
- Backend sempre valida membership e role.
- `admin`, `manager` e `seller` são papéis fixos no MVP.

---

## 6. Papéis do MVP

### Admin

Pode:

- gerenciar workspace;
- gerenciar membros;
- conectar WhatsApp;
- configurar webhooks;
- configurar funil;
- ver todos os dados operacionais;
- importar leads;
- ver relatórios.

### Manager

Pode:

- ver todos os contatos;
- ver todas as conversas;
- ver todos os negócios;
- redistribuir responsáveis;
- mover oportunidades;
- ver relatórios;
- atender conversas.

### Seller

Pode:

- ver suas próprias conversas;
- ver seus próprios contatos;
- ver suas próprias oportunidades;
- assumir conversas sem responsável;
- responder mensagens;
- mover suas oportunidades;
- criar tarefas e notas.

---

## 7. Dependências

Depende de:

- monorepo configurado;
- backend NestJS criado;
- frontend Next.js criado;
- Prisma inicializado;
- Postgres local funcionando;
- Supabase Auth dev configurado;
- docs de ambientes criadas;
- regras de agentes criadas.

---

## 8. Critérios macro de conclusão

Este épico estará concluído quando:

- usuário consegue logar pelo Supabase Auth;
- backend valida token Supabase;
- usuário interno é criado/encontrado;
- workspace pode ser criado;
- usuário pode listar seus workspaces;
- usuário pode selecionar workspace ativo;
- backend bloqueia acesso a workspace onde usuário não é membro;
- roles `admin`, `manager`, `seller` existem;
- administrador pode convidar membros por link de uso único com validade de 7 dias, listar, remover e alterar papéis;
- convite exige e-mail autenticado correspondente e o último administrador não pode ser removido ou rebaixado;
- guards de workspace/role estão implementados;
- frontend protege rotas autenticadas;
- testes básicos de autorização existem;
- documentação relevante foi atualizada.

---

## 9. Riscos e cuidados

- Não expor `SUPABASE_SERVICE_ROLE_KEY` no frontend.
- Não confiar em workspace enviado pelo frontend sem validar membership.
- Não criar dados operacionais sem `workspace_id`.
- Não misturar usuário Supabase com membro de workspace.
- Não implementar permissões granulares antes da hora.
- Não usar dados reais em seed/testes.

---

## 10. Notas para detalhamento futuro

- configurar Supabase client no frontend;
- configurar validação JWT no backend;
- criar schema Prisma de users/workspaces/members;
- criar guards;
- criar rotas de workspace;
- criar tela de seleção de workspace;
- criar seed inicial;
- criar testes de autorização.

---

## 11. Validação Manual Concluída

O fluxo técnico e funcional foi totalmente validado e verificado localmente em 26/05/2026:

- **Login Supabase real**: Fluxo de autenticação e recuperação de sessão totalmente operacional.
- **Redirecionamento Inteligente**: Usuário direcionado automaticamente para seleção de workspace quando não houver um ativo.
- **Criação de Workspace**: Registro e persistência corretos no banco de dados local PostgreSQL.
- **Vínculo de WorkspaceMember ADMIN**: Inserção automática do criador como administrador do workspace recém-criado na tabela `workspace_members`.
- **Redirecionamento para Dashboard**: Acesso às rotas protegidas liberado após validação com sucesso do contexto.
- **Mapeamento de Contexto**: Dashboard exibindo o e-mail do usuário autenticado, o nome do workspace ativo e a respectiva role (`ADMIN`).
- **Segurança (x-workspace-id)**: Validação robusta e bloqueio de requisições sem o cabeçalho `x-workspace-id` nos guards autenticados do backend.

