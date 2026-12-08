# EPIC-07 — Importação de Planilhas

Status: `done`
Prioridade: `medium`  
Fase: MVP  
Depende de: `EPIC-02 — Contatos, Leads e Oportunidades`

---

## 1. Objetivo

Implementar a funcionalidade de importação de contatos e leads em massa por meio de planilhas CSV/XLSX, com mapeamento de colunas, validação e processamento assíncrono para garantir estabilidade e performance.

---

## 2. Escopo entra

Entra neste épico:

- upload de arquivos de planilhas (CSV e Excel XLSX);
- leitura do arquivo no upload, sem armazenar o original;
- tela de mapeamento de colunas (associar colunas da planilha aos campos do contato/lead);
- processamento assíncrono em segundo plano (background worker);
- normalização e deduplicação de números de telefone durante a importação;
- criação de `lead_events` para contatos importados;
- criação de oportunidades (deals) para contatos mapeados, se selecionado;
- tags em lote aplicadas à importação;
- tela de progresso e resultado da importação (linhas processadas, erros, sucessos);
- logs de erros por linha importada.

---

## 3. Escopo não entra

Não entra neste épico:

- desfazer importação em massa (rollback automático total) se complexo;
- enriquecimento automático de dados externo;
- exportação avançada de dados personalizada;
- edição direta de dados da planilha na interface do Linyo;
- suporte a arquivos corrompidos ou formatos incomuns.

---

## 4. Entidades principais

Entidades envolvidas:

- `imports`;
- `import_rows` / logs de importação;
- `contacts`;
- `deals`;
- `lead_events`;
- `tags`.

---

## 5. Regras de Processamento

- Toda importação deve ser processada de forma assíncrona por um worker (fila BullMQ).
- Não travar o servidor HTTP do Linyo com arquivos grandes (ex: 50.000 linhas).
- Números de telefone inválidos devem ser registrados como erro na linha correspondente e ignorados, sem abortar toda a importação.
- Contatos duplicados dentro da planilha ou com contatos existentes no workspace devem ser atualizados e um touchpoint/evento registrado.

---

## 6. Mapeamento de Colunas

Mapeamento mínimo obrigatório:

- Telefone (para deduplicação e normalização).

Mapeamento opcional:

- Nome;
- E-mail;
- Origem comercial (com padrão configurável);
- Valor da oportunidade;
- Notas adicionais.

---

## 7. Dependências

Depende de:

- auth/workspaces;
- contatos/deals;
- Fila Redis/BullMQ para processamento em background.

---

## 8. Critérios macro de conclusão

Este épico estará concluído quando:

- usuário faz upload de planilha de teste (CSV ou XLSX);
- tela de mapeamento permite associar colunas com precisão;
- o processamento assíncrono inicia e o usuário pode fechar a página;
- contatos com telefones válidos são normalizados e salvos;
- contatos duplicados são tratados conforme regras de deduplicação comercial;
- tela de histórico de importações exibe a lista, progresso e logs de erro;
- testes cobrem o parser da planilha, regras de deduplicação na importação e tratamento de erros de linhas.

### Entrega

- Upload limitado a 10 MiB, 50 mil linhas e 100 colunas; o arquivo original não é armazenado.
- A prévia apresenta o mapeamento, a deduplicação e a validação das linhas antes da confirmação.
- O histórico atualiza o progresso por consulta periódica e permite baixar um CSV de erros com células neutralizadas contra fórmulas.
- Isolamento por workspace coberto por testes unitários e por integração no banco.
- O administrador pode selecionar até 20 tags existentes do workspace para aplicar a toda a importação; tags por coluna continuam disponíveis.

---

## 9. Riscos e cuidados

- Estouro de memória em arquivos de planilha excessivamente grandes.
- Tratamento correto de codificação de caracteres (UTF-8, ISO-8859-1).
- Tratar interrupção de worker e reprocessamento.
- Garantir workspace isolation rígido em todas as etapas do worker.

---

## 10. Notas para detalhamento futuro

Antes de iniciar este épico, detalhar tarefas como:

- model Prisma para `Import` e histórico;
- configuração do BullMQ para fila de importações;
- service de processamento assíncrono de planilhas;
- tela de upload e mapeamento de colunas;
- tela de progresso em tempo real (via WebSockets);
- testes de importação com múltiplos cenários.
