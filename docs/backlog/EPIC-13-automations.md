# EPIC-13 — Automações Simples

Status: `in_progress`
Prioridade: `high`
Fase: MVP
Depende de: `EPIC-02`, `EPIC-03`, `EPIC-04`, `EPIC-05` e `EPIC-08`

## Objetivo

Permitir que administradores de pequenas empresas criem regras simples sem
código para acompanhar contatos e oportunidades que chegam pelo WhatsApp.

## Escopo

- Gatilhos: mensagem recebida (com condição opcional de palavra), novo contato
  e mudança de etapa da oportunidade.
- Ações ordenadas: enviar mensagem pela fila existente, criar tarefa, adicionar
  etiqueta, mover para etapa aberta e atribuir responsável.
- Três modelos: boas-vindas, retorno ao orçamento e tarefa para mensagem com
  “preço”.
- Ligar/desligar regras e consultar até 50 execuções recentes com erro legível.
- Fila BullMQ com retry e deduplicação por automação/evento.
- Workspace obrigatório em regras, execuções e ações. Apenas ADMIN configura.
- Ações automáticas não disparam eventos para este motor; mensagens `fromMe` são
  ignoradas. Limite de três mensagens automáticas por contato em 24 horas.

## Fora do escopo

Canvas, código, n8n embutido, chatbot, agendamento/espera, ramificações e
campanhas em massa.

## Critérios de aceite

- O dono cria uma regra usando formulário, liga e consulta seu histórico.
- Admin não acessa dados de outro workspace; usuário sem papel ADMIN não edita.
- Eventos repetidos não duplicam execução e falhas ficam visíveis para suporte.
- Testes cobrem eventos recebidos, idempotência, limite de envio e isolamento.
