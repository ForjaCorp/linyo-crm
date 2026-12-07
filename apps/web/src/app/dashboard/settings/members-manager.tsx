"use client";

import { useAuth } from "@/context/auth-context";
import { useCallback, useEffect, useState } from "react";

type Member = {
  id: string;
  role: "ADMIN" | "MANAGER" | "SELLER";
  status: string;
  user: { id: string; name: string; email: string };
};

type Invite = {
  id: string;
  email: string;
  role: "ADMIN" | "MANAGER" | "SELLER";
  expiresAt: string;
};

const roleNames = { ADMIN: "Administrador", MANAGER: "Gerente", SELLER: "Vendedor" };

export function MembersManager() {
  const { activeWorkspace, apiFetch } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Invite["role"]>("SELLER");
  const [inviteLink, setInviteLink] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiFetch("/workspaces/members");
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Não foi possível carregar os membros.");
      setMembers(data.members);
      setInvites(data.invites);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível carregar os membros.");
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (activeWorkspace?.role === "ADMIN") void load();
  }, [activeWorkspace, load]);

  const invite = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setInviteLink("");
    try {
      const response = await apiFetch("/workspaces/members/invites", {
        method: "POST",
        body: JSON.stringify({ email, role }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Não foi possível criar o convite.");
      setInviteLink(`${window.location.origin}/invite/${encodeURIComponent(data.token)}`);
      setEmail("");
      setMessage("Convite criado. Copie e envie o link para a pessoa; ele expira em 7 dias.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível criar o convite.");
    } finally {
      setSaving(false);
    }
  };

  const updateRole = async (memberId: string, nextRole: Member["role"]) => {
    setMessage("");
    const response = await apiFetch(`/workspaces/members/${memberId}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role: nextRole }),
    });
    if (!response.ok) {
      const data = await response.json();
      setMessage(data.message || "Não foi possível alterar o papel.");
      return;
    }
    await load();
  };

  const removeMember = async (member: Member) => {
    if (!window.confirm(`Remover ${member.user.name || member.user.email} deste workspace?`))
      return;
    setMessage("");
    const response = await apiFetch(`/workspaces/members/${member.id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json();
      setMessage(data.message || "Não foi possível remover o membro.");
      return;
    }
    await load();
  };

  if (activeWorkspace?.role !== "ADMIN") return null;

  return (
    <section className="rounded-2xl border border-border-brand bg-brand-purple/10 p-5 md:p-6 space-y-5">
      <div>
        <h2 className="text-sm font-bold uppercase text-brand-purple-muted">Equipe do workspace</h2>
        <p className="mt-1 text-xs text-brand-purple-muted">
          Convide pessoas por link e escolha o papel de acesso. Apenas administradores gerenciam a
          equipe.
        </p>
      </div>

      <form onSubmit={invite} className="grid gap-3 sm:grid-cols-[1fr_10rem_auto]">
        <label className="sr-only" htmlFor="member-email">
          E-mail da pessoa
        </label>
        <input
          id="member-email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="E-mail da pessoa"
          className="rounded-xl border border-border-brand bg-brand-purple-dark px-3 py-2 text-sm text-brand-white"
        />
        <label className="sr-only" htmlFor="invite-role">
          Papel no workspace
        </label>
        <select
          id="invite-role"
          value={role}
          onChange={(event) => setRole(event.target.value as Invite["role"])}
          className="rounded-xl border border-border-brand bg-brand-purple-dark px-3 py-2 text-sm text-brand-white"
        >
          <option value="SELLER">Vendedor</option>
          <option value="MANAGER">Gerente</option>
          <option value="ADMIN">Administrador</option>
        </select>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-brand-orange px-4 py-2 text-sm font-bold text-brand-purple-dark disabled:opacity-50"
        >
          {saving ? "Criando…" : "Criar convite"}
        </button>
      </form>

      {inviteLink && (
        <div className="flex flex-col gap-2 rounded-xl border border-brand-orange/30 bg-brand-orange/5 p-3 sm:flex-row">
          <input
            aria-label="Link do convite"
            readOnly
            value={inviteLink}
            className="min-w-0 flex-1 bg-transparent text-xs text-brand-white"
          />
          <button
            type="button"
            onClick={() =>
              void navigator.clipboard.writeText(inviteLink).then(() => setMessage("Link copiado."))
            }
            className="rounded-lg border border-border-brand px-3 py-1.5 text-xs font-semibold text-brand-white"
          >
            Copiar link
          </button>
        </div>
      )}

      {message && <output className="text-xs text-brand-white-muted">{message}</output>}

      <div className="space-y-2">
        <h3 className="text-xs font-bold text-brand-white">Membros</h3>
        {loading ? (
          <p className="text-xs text-brand-purple-muted">Carregando…</p>
        ) : (
          members.map((member) => (
            <div
              key={member.id}
              className="flex flex-col gap-2 border-t border-border-brand/30 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-brand-white">
                  {member.user.name || member.user.email}
                </p>
                <p className="truncate text-xs text-brand-purple-muted">
                  {member.user.email}
                  {member.status !== "active" ? " · removido" : ""}
                </p>
              </div>
              {member.status === "active" && (
                <div className="flex items-center gap-2">
                  <label className="sr-only" htmlFor={`role-${member.id}`}>
                    Papel de {member.user.name || member.user.email}
                  </label>
                  <select
                    id={`role-${member.id}`}
                    value={member.role}
                    onChange={(event) =>
                      void updateRole(member.id, event.target.value as Member["role"])
                    }
                    className="rounded-lg border border-border-brand bg-brand-purple-dark px-2 py-1.5 text-xs text-brand-white"
                  >
                    {Object.entries(roleNames).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void removeMember(member)}
                    className="rounded-lg border border-border-brand px-2 py-1.5 text-xs text-red-300 hover:bg-red-950/30"
                  >
                    Remover
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {invites.length > 0 && (
        <div className="space-y-2 border-t border-border-brand/30 pt-4">
          <h3 className="text-xs font-bold text-brand-white">Convites pendentes</h3>
          {invites.map((item) => (
            <p key={item.id} className="text-xs text-brand-purple-muted">
              {item.email} · {roleNames[item.role]} · expira em{" "}
              {new Date(item.expiresAt).toLocaleDateString("pt-BR")}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
