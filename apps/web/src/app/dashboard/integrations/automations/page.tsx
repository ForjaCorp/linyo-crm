"use client";

import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/context/auth-context";
import { useCallback, useEffect, useState } from "react";

type Trigger = "MESSAGE_RECEIVED" | "CONTACT_CREATED" | "DEAL_STAGE_CHANGED" | "DEAL_INACTIVE";
type ConditionKey = "contains" | "stageId" | "pipelineId" | "source" | "tagId" | "ownerId";
type Action = {
  type: "SEND_MESSAGE" | "CREATE_TASK" | "ADD_TAG" | "MOVE_STAGE" | "ASSIGN_OWNER" | "CALL_WEBHOOK";
  value: string;
  waitMinutes?: number;
};
type Automation = {
  id: string;
  name: string;
  trigger: Trigger;
  condition: Partial<Record<ConditionKey, string>> | Partial<Record<ConditionKey, string>>[] | null;
  triggerConfig?: { days?: number };
  actions: {
    type: Action["type"];
    message?: string;
    title?: string;
    id?: string;
    waitMinutes?: number;
  }[];
  isActive: boolean;
};
type Options = {
  tags: { id: string; name: string; pipelineId?: string }[];
  members: { id: string; name: string; pipelineId?: string }[];
  stages: { id: string; key?: string; name: string; pipelineId: string }[];
};

const triggerLabels: Record<Trigger, string> = {
  MESSAGE_RECEIVED: "Mensagem recebida",
  CONTACT_CREATED: "Novo contato",
  DEAL_STAGE_CHANGED: "Oportunidade mudou de etapa",
  DEAL_INACTIVE: "Oportunidade parada há X dias",
};
const actionLabels: Record<Action["type"], string> = {
  SEND_MESSAGE: "Enviar mensagem no WhatsApp",
  CREATE_TASK: "Criar tarefa",
  ADD_TAG: "Adicionar etiqueta",
  MOVE_STAGE: "Mover oportunidade para etapa",
  ASSIGN_OWNER: "Atribuir responsável",
  CALL_WEBHOOK: "Chamar webhooks inscritos",
};
const templates = [
  {
    name: "Boas-vindas",
    trigger: "CONTACT_CREATED" as Trigger,
    condition: null,
    actions: [
      {
        type: "SEND_MESSAGE" as const,
        message: "Olá, {{nome}}! Que bom ter você por aqui. Como podemos ajudar?",
      },
    ],
  },
  {
    name: "Retorno ao orçamento",
    trigger: "DEAL_STAGE_CHANGED" as Trigger,
    condition: { stageId: "" },
    actions: [
      {
        type: "SEND_MESSAGE" as const,
        message: "Oi, {{nome}}! Posso ajudar com alguma dúvida sobre o orçamento?",
      },
    ],
  },
  {
    name: "Acompanhar pedido de preço",
    trigger: "MESSAGE_RECEIVED" as Trigger,
    condition: { contains: "preço" },
    actions: [{ type: "CREATE_TASK" as const, title: "Retornar sobre preço" }],
  },
];

export default function AutomationsPage() {
  const { apiFetch } = useAuth();
  const [items, setItems] = useState<Automation[]>([]);
  const [options, setOptions] = useState<Options>({ tags: [], members: [], stages: [] });
  const [selected, setSelected] = useState("");
  const [editingId, setEditingId] = useState("");
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState<Trigger>("MESSAGE_RECEIVED");
  const [conditions, setConditions] = useState<
    { rowId: string; key: ConditionKey | ""; value: string }[]
  >([]);
  const [inactivityDays, setInactivityDays] = useState(7);
  const [actions, setActions] = useState<Action[]>([
    { type: "CREATE_TASK", value: "Retornar para o contato" },
  ]);
  const [runs, setRuns] = useState<
    { id: string; status: string; eventType: string; errorMessage?: string; createdAt: string }[]
  >([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [listResponse, optionsResponse] = await Promise.all([
        apiFetch("/v1/automations"),
        apiFetch("/v1/automations/options"),
      ]);
      if (!listResponse.ok || !optionsResponse.ok)
        throw new Error("Não foi possível carregar as automações.");
      setItems(await listResponse.json());
      setOptions(await optionsResponse.json());
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Erro ao carregar automações.");
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createAutomation(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const conditionValue = conditions
      .filter((item) => item.key && item.value.trim())
      .map((item) => ({ [item.key]: item.value.trim() }));
    const mappedActions = actions.map(({ type, value }) =>
      type === "SEND_MESSAGE"
        ? { type, message: value }
        : type === "CREATE_TASK"
          ? { type, title: value }
          : { type, id: value },
    );
    try {
      const response = await apiFetch(
        editingId ? `/v1/automations/${editingId}` : "/v1/automations",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            trigger,
            condition: conditionValue.length ? conditionValue : null,
            triggerConfig: trigger === "DEAL_INACTIVE" ? { days: inactivityDays } : null,
            actions: mappedActions.map((action, index) => ({
              ...action,
              ...(actions[index].waitMinutes ? { waitMinutes: actions[index].waitMinutes } : {}),
            })),
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Não foi possível salvar a automação.");
      setName("");
      setConditions([]);
      setEditingId("");
      setNotice(
        editingId
          ? "Automação atualizada."
          : "Automação criada e desligada. Ligue quando estiver pronta.",
      );
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Erro ao salvar automação.");
    }
  }

  function useTemplate(template: (typeof templates)[number]) {
    setName(template.name);
    setTrigger(template.trigger);
    const quoteStage =
      options.stages.find((stage) => stage.name.toLocaleLowerCase("pt-BR").includes("orçamento")) ??
      options.stages.find((stage) => stage.key === "offer_sent");
    const templateCondition = template.condition as Partial<Record<ConditionKey, string>> | null;
    const templateEntry = Object.entries(templateCondition ?? {})[0] as
      | [ConditionKey, string]
      | undefined;
    setConditions(
      templateEntry
        ? [
            {
              rowId: crypto.randomUUID(),
              key: templateEntry[0],
              value:
                templateEntry[0] === "stageId" && templateEntry[1] === ""
                  ? (quoteStage?.id ?? "")
                  : templateEntry[1],
            },
          ]
        : [],
    );
    setActions(
      template.actions.map((action) => ({
        type: action.type,
        value: "message" in action ? action.message : "title" in action ? action.title : "",
      })),
    );
    setNotice("Modelo carregado. Revise os campos e salve a automação.");
  }

  async function toggle(item: Automation) {
    setError("");
    try {
      const response = await apiFetch(`/v1/automations/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      if (!response.ok) throw new Error("Não foi possível alterar o status da automação.");
      await load();
    } catch {
      setError("Não foi possível alterar o status da automação. Tente novamente.");
    }
  }

  async function showRuns(id: string) {
    setSelected(id);
    setError("");
    try {
      const response = await apiFetch(`/v1/automations/${id}/executions`);
      if (!response.ok) throw new Error();
      setRuns(await response.json());
    } catch {
      setRuns([]);
      setError("Não foi possível carregar as execuções. Tente novamente.");
    }
  }

  function edit(item: Automation) {
    setEditingId(item.id);
    setName(item.name);
    setTrigger(item.trigger);
    const savedConditions = Array.isArray(item.condition)
      ? item.condition
      : item.condition
        ? [item.condition]
        : [];
    setConditions(
      savedConditions.flatMap((condition) => {
        const entries = Object.entries(condition) as [ConditionKey, string][];
        return entries.map(([key, value]) => ({ rowId: crypto.randomUUID(), key, value }));
      }),
    );
    setInactivityDays(item.triggerConfig?.days ?? 7);
    setActions(
      item.actions.map((action) => ({
        type: action.type,
        value: action.message ?? action.title ?? action.id ?? "",
        waitMinutes: action.waitMinutes,
      })),
    );
    setNotice("Edite os campos e salve as alterações.");
  }

  async function remove(item: Automation) {
    if (!window.confirm(`Excluir a automação “${item.name}”?`)) return;
    setError("");
    try {
      const response = await apiFetch(`/v1/automations/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      if (selected === item.id) {
        setSelected("");
        setRuns([]);
      }
      setNotice("Automação excluída.");
      await load();
    } catch {
      setError("Não foi possível excluir a automação. Tente novamente.");
    }
  }

  return (
    <RoleGuard allowedRoles={["ADMIN"]}>
      <div className="mx-auto max-w-4xl space-y-6 pb-12">
        <header>
          <h1 className="text-3xl font-bold text-ink">Automações</h1>
          <p className="mt-2 text-base text-ink-soft">
            Cuide dos próximos passos sem sair do Linyo.
          </p>
        </header>
        {error && (
          <p role="alert" className="bubble border border-danger p-4 text-base text-ink">
            {error}
          </p>
        )}
        {notice && (
          <output className="bubble block w-full border border-ink-soft p-4 text-base text-ink">
            {notice}
          </output>
        )}
        <section className="bubble border border-ink-soft bg-surface p-5">
          <h2 className="text-xl font-bold text-ink">Comece por um modelo</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {templates.map((template) => (
              <button
                key={template.name}
                type="button"
                onClick={() => useTemplate(template)}
                className="min-h-14 rounded-lg border border-ink-soft p-4 text-left text-base font-semibold text-ink hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-action"
              >
                {template.name}
              </button>
            ))}
          </div>
        </section>
        <form
          onSubmit={createAutomation}
          className="bubble space-y-5 border border-ink-soft bg-surface p-5"
        >
          <h2 className="text-xl font-bold text-ink">Monte sua regra</h2>
          <label className="block text-base font-medium text-ink">
            Nome da automação
            <input
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-2 min-h-12 w-full rounded-lg border border-ink-soft bg-surface px-3 text-base text-ink"
              placeholder="Ex.: Boas-vindas para novos contatos"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-base font-medium text-ink">
              Quando
              <select
                value={trigger}
                onChange={(event) => {
                  setTrigger(event.target.value as Trigger);
                }}
                className="mt-2 min-h-12 w-full rounded-lg border border-ink-soft bg-surface px-3 text-base text-ink"
              >
                {Object.entries(triggerLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="space-y-3">
              <legend className="text-base font-medium text-ink">
                Se (todas as condições devem corresponder)
              </legend>
              {conditions.map((item, index) => (
                <div key={item.rowId} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <select
                    aria-label={`Tipo da condição ${index + 1}`}
                    value={item.key}
                    onChange={(event) =>
                      setConditions(
                        conditions.map((entry, i) =>
                          i === index
                            ? { ...entry, key: event.target.value as ConditionKey, value: "" }
                            : entry,
                        ),
                      )
                    }
                    className="min-h-12 rounded-lg border border-ink-soft bg-surface px-3 text-base text-ink"
                  >
                    <option value="">Escolha uma condição</option>
                    {trigger === "MESSAGE_RECEIVED" && (
                      <option value="contains">Texto da mensagem</option>
                    )}
                    <option value="pipelineId">Funil</option>
                    <option value="stageId">Etapa</option>
                    <option value="source">Origem</option>
                    <option value="tagId">Etiqueta</option>
                    <option value="ownerId">Responsável</option>
                  </select>
                  {item.key === "stageId" ||
                  item.key === "pipelineId" ||
                  item.key === "tagId" ||
                  item.key === "ownerId" ? (
                    <select
                      required
                      aria-label={`Valor da condição ${index + 1}`}
                      value={item.value}
                      onChange={(event) =>
                        setConditions(
                          conditions.map((entry, i) =>
                            i === index ? { ...entry, value: event.target.value } : entry,
                          ),
                        )
                      }
                      className="min-h-12 rounded-lg border border-ink-soft bg-surface px-3 text-base text-ink"
                    >
                      <option value="">Escolha</option>
                      {(item.key === "stageId" || item.key === "pipelineId"
                        ? options.stages
                        : item.key === "tagId"
                          ? options.tags
                          : options.members
                      )
                        .filter(
                          (option, i, list) =>
                            item.key !== "pipelineId" ||
                            list.findIndex(
                              (stage) =>
                                "pipelineId" in stage && stage.pipelineId === option.pipelineId,
                            ) === i,
                        )
                        .map((option) => (
                          <option
                            key={option.id}
                            value={
                              item.key === "pipelineId"
                                ? "pipelineId" in option
                                  ? option.pipelineId
                                  : option.id
                                : option.id
                            }
                          >
                            {option.name}
                          </option>
                        ))}
                    </select>
                  ) : (
                    <input
                      required
                      aria-label={`Valor da condição ${index + 1}`}
                      value={item.value}
                      onChange={(event) =>
                        setConditions(
                          conditions.map((entry, i) =>
                            i === index ? { ...entry, value: event.target.value } : entry,
                          ),
                        )
                      }
                      placeholder={item.key === "contains" ? "Ex.: preço" : "Ex.: indicação"}
                      className="min-h-12 rounded-lg border border-ink-soft bg-surface px-3 text-base text-ink"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setConditions(conditions.filter((_, i) => i !== index))}
                    className="min-h-12 px-3 text-base text-ink underline"
                  >
                    Remover
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={conditions.length >= 6}
                onClick={() =>
                  setConditions([...conditions, { rowId: crypto.randomUUID(), key: "", value: "" }])
                }
                className="min-h-12 rounded-lg border border-ink-soft px-4 text-base font-semibold text-ink"
              >
                Adicionar condição
              </button>
            </fieldset>
          </div>
          {trigger === "DEAL_INACTIVE" && (
            <label className="block text-base font-medium text-ink">
              Dias sem atividade
              <input
                type="number"
                min={1}
                max={365}
                required
                value={inactivityDays}
                onChange={(event) => setInactivityDays(Number(event.target.value))}
                className="mt-2 min-h-12 w-full rounded-lg border border-ink-soft bg-surface px-3 text-base text-ink"
              />
            </label>
          )}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-ink">Então, faça em ordem</h3>
            {actions.map((action, index) => (
              <div
                key={`${index}-${action.type}`}
                className="grid gap-3 rounded-lg border border-ink-soft p-3 sm:grid-cols-[1fr_1fr_auto]"
              >
                <label className="text-base text-ink">
                  <span className="sr-only">Ação {index + 1}</span>
                  <select
                    value={action.type}
                    onChange={(event) =>
                      setActions(
                        actions.map((item, i) =>
                          i === index
                            ? { type: event.target.value as Action["type"], value: "" }
                            : item,
                        ),
                      )
                    }
                    className="min-h-12 w-full rounded-lg border border-ink-soft bg-surface px-3 text-base"
                  >
                    {Object.entries(actionLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                {action.type === "ADD_TAG" ||
                action.type === "MOVE_STAGE" ||
                action.type === "ASSIGN_OWNER" ? (
                  <select
                    aria-label={`${actionLabels[action.type]} ${index + 1}`}
                    required
                    value={action.value}
                    onChange={(event) =>
                      setActions(
                        actions.map((item, i) =>
                          i === index ? { ...item, value: event.target.value } : item,
                        ),
                      )
                    }
                    className="min-h-12 w-full rounded-lg border border-ink-soft bg-surface px-3 text-base text-ink"
                  >
                    <option value="">Escolha</option>
                    {(action.type === "ADD_TAG"
                      ? options.tags
                      : action.type === "MOVE_STAGE"
                        ? options.stages
                        : options.members
                    ).map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                ) : action.type === "CALL_WEBHOOK" ? (
                  <p className="self-center text-sm text-ink-soft">
                    Dispara o evento seguro para os webhooks ativos que assinam esse evento.
                  </p>
                ) : (
                  <input
                    required
                    aria-label={
                      action.type === "SEND_MESSAGE"
                        ? `Mensagem ${index + 1}`
                        : `Título da tarefa ${index + 1}`
                    }
                    value={action.value}
                    maxLength={action.type === "SEND_MESSAGE" ? 1000 : 120}
                    onChange={(event) =>
                      setActions(
                        actions.map((item, i) =>
                          i === index ? { ...item, value: event.target.value } : item,
                        ),
                      )
                    }
                    className="min-h-12 w-full rounded-lg border border-ink-soft bg-surface px-3 text-base text-ink"
                    placeholder={
                      action.type === "SEND_MESSAGE" ? "Escreva a mensagem" : "Título da tarefa"
                    }
                  />
                )}
                <button
                  type="button"
                  disabled={actions.length === 1}
                  onClick={() => setActions(actions.filter((_, i) => i !== index))}
                  className="min-h-12 rounded-lg px-3 text-base text-ink underline disabled:opacity-50"
                >
                  Remover
                </button>
                {index < actions.length - 1 && (
                  <label className="text-base text-ink">
                    Aguardar antes da próxima ação (minutos)
                    <input
                      type="number"
                      min={1}
                      max={10080}
                      value={action.waitMinutes ?? ""}
                      onChange={(event) =>
                        setActions(
                          actions.map((item, i) =>
                            i === index
                              ? {
                                  ...item,
                                  waitMinutes: event.target.value
                                    ? Number(event.target.value)
                                    : undefined,
                                }
                              : item,
                          ),
                        )
                      }
                      className="mt-2 min-h-12 w-full rounded-lg border border-ink-soft bg-surface px-3 text-base text-ink"
                      placeholder="Sem espera"
                    />
                  </label>
                )}
              </div>
            ))}
            <button
              type="button"
              disabled={actions.length >= 5}
              onClick={() => setActions([...actions, { type: "CREATE_TASK", value: "" }])}
              className="min-h-12 rounded-lg border border-ink-soft px-4 text-base font-semibold text-ink"
            >
              Adicionar ação
            </button>
          </div>
          <button
            type="submit"
            className="min-h-12 w-full rounded-lg bg-action px-5 text-base font-bold text-on-action sm:w-auto"
          >
            {editingId ? "Salvar alterações" : "Salvar automação desligada"}
          </button>
          <p className="text-sm text-ink-soft">
            Mensagens automáticas têm limite de 3 por contato a cada 24 horas.
          </p>
        </form>
        <section className="bubble border border-ink-soft bg-surface p-5">
          <h2 className="text-xl font-bold text-ink">Suas regras</h2>
          {loading ? (
            <p className="mt-4 text-base text-ink-soft">Carregando…</p>
          ) : items.length === 0 ? (
            <p className="mt-4 text-base text-ink-soft">
              Ainda não há automações. Escolha um modelo para começar.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-ink-soft">
              {items.map((item) => (
                <li key={item.id} className="space-y-3 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold text-ink">{item.name}</h3>
                      <p className="text-base text-ink-soft">
                        Quando: {triggerLabels[item.trigger]} · {item.actions.length}{" "}
                        {item.actions.length === 1 ? "ação" : "ações"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggle(item)}
                      className="min-h-12 rounded-lg border border-ink-soft px-4 text-base font-semibold text-ink"
                    >
                      {item.isActive ? "Desligar" : "Ligar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => edit(item)}
                      className="min-h-12 rounded-lg border border-ink-soft px-4 text-base font-semibold text-ink"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(item)}
                      className="min-h-12 rounded-lg border border-danger px-4 text-base font-semibold text-danger"
                    >
                      Excluir
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void showRuns(item.id)}
                    className="min-h-11 text-base font-semibold text-ink underline"
                  >
                    Ver execuções
                  </button>
                  {selected === item.id && (
                    <ul className="space-y-2">
                      {runs.length ? (
                        runs.map((run) => (
                          <li
                            key={run.id}
                            className="rounded-lg bg-ink-soft/20 p-3 text-base text-ink"
                          >
                            {run.status === "COMPLETED"
                              ? "Concluída"
                              : run.status === "WAITING"
                                ? "Aguardando próxima ação"
                                : run.status === "CANCELLED"
                                  ? `Cancelada: ${run.errorMessage || "Condição encerrada"}`
                                  : run.status === "FAILED"
                                    ? `Falhou: ${run.errorMessage || "Erro não informado"}`
                                    : run.status === "SKIPPED"
                                      ? `Pulada: ${run.errorMessage || "Condição não atendida"}`
                                      : "Em andamento"}{" "}
                            · {new Date(run.createdAt).toLocaleString("pt-BR")}
                          </li>
                        ))
                      ) : (
                        <li className="text-base text-ink-soft">Nenhuma execução ainda.</li>
                      )}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </RoleGuard>
  );
}
