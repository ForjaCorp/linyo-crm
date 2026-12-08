"use client";

import { useAuth } from "@/context/auth-context";
import { useLocalSettings } from "@/lib/settings";
import {
  Bell,
  Briefcase,
  Building,
  CheckCircle,
  HelpCircle,
  Keyboard,
  MessageSquare,
  Play,
  Settings,
  User,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { WhatsAppConnection } from "../inbox/whatsapp-connection";
import { MembersManager } from "./members-manager";

export default function SettingsPage() {
  const { user, activeWorkspace } = useAuth();
  const { settings, updateSetting, playNotificationSound, isLoaded } = useLocalSettings();
  const [notificationPermission, setNotificationPermission] = useState<string>("default");

  // Track browser Notification permission state
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  const handleRequestPushPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      alert("Seu navegador não oferece suporte para notificações de tela.");
      return;
    }

    if (Notification.permission === "granted") {
      updateSetting("pushNotifications", !settings.pushNotifications);
      return;
    }

    if (Notification.permission === "denied") {
      alert(
        "As notificações deste aplicativo foram bloqueadas nas configurações do seu navegador. Habilite-as manualmente para receber avisos.",
      );
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      updateSetting("pushNotifications", permission === "granted");
    } catch (err) {
      console.error("Error requesting notification permission:", err);
    }
  };

  if (!isLoaded || !user || !activeWorkspace) {
    return (
      <div className="flex h-[calc(100vh-200px)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-orange border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto px-4 md:px-0 pb-12 font-sans text-brand-white">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-brand/40 pb-5">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight md:text-2xl text-brand-white font-heading flex items-center gap-2.5">
            <Settings className="h-6 w-6 text-brand-orange animate-pulse" />
            CONFIGURAÇÕES DO APARELHO
          </h1>
          <p className="text-xs text-brand-purple-muted mt-1 leading-relaxed">
            Personalize os alertas, avisos sonoros e o comportamento do atendimento para este
            computador ou celular.
          </p>
        </div>
      </div>

      {/* AVISO IMPORTANTE */}
      <div className="rounded-xl border border-brand-orange/20 bg-brand-orange/5 p-4 flex items-start gap-3">
        <HelpCircle className="h-5 w-5 text-brand-orange shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed text-brand-orange/90">
          <strong className="font-bold">Aparelho Local:</strong> As preferências definidas nesta
          tela ficam salvas exclusivamente neste navegador. Se você acessar o painel da Linyo CRM
          através de outro computador ou de seu celular, poderá ajustá-los novamente conforme sua
          necessidade para aquele aparelho.
        </div>
      </div>

      {/* SETTINGS GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: LOCAL USER INTERFACE SETTINGS (7 COLS) */}
        <div className="lg:col-span-7 space-y-6">
          {/* SECTION 1: PREFERENCIAS DE ATENDIMENTO */}
          <div className="rounded-2xl border border-border-brand bg-brand-purple/10 backdrop-blur-md p-5 md:p-6 space-y-5">
            <h2 className="text-sm font-bold tracking-tight uppercase text-brand-purple-muted border-b border-border-brand/30 pb-3 flex items-center gap-2 font-heading">
              <MessageSquare className="h-4 w-4 text-brand-orange" />
              Preferências de Conversas
            </h2>

            {/* SEND MESSAGE ON ENTER KEY */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <label
                  htmlFor="toggle-send-enter"
                  className="text-xs font-bold text-brand-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Keyboard className="h-3.5 w-3.5 text-brand-purple-muted" />
                  Enviar mensagem ao pressionar Enter
                </label>
                <p className="text-[11px] text-brand-purple-muted leading-normal">
                  Quando ativo, pressionar a tecla Enter no teclado do computador enviará a mensagem
                  imediatamente. Se desativado, você poderá quebrar linhas livremente e enviar
                  clicando no botão.
                </p>
              </div>
              <button
                id="toggle-send-enter"
                type="button"
                onClick={() => updateSetting("sendOnEnter", !settings.sendOnEnter)}
                aria-checked={settings.sendOnEnter}
                role="switch"
                className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.sendOnEnter ? "bg-brand-orange" : "bg-brand-purple-light/40"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-brand-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.sendOnEnter ? "translate-x-4.5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* DEFAULT TAB LOAD */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border-brand/20">
              <div className="space-y-1 max-w-md">
                <label
                  htmlFor="select-default-filter"
                  className="text-xs font-bold text-brand-white cursor-pointer"
                >
                  Filtro Padrão ao abrir o Chat
                </label>
                <p className="text-[11px] text-brand-purple-muted leading-normal">
                  Escolha qual aba de conversas comerciais deve carregar automaticamente ao abrir a
                  tela de Inbox.
                </p>
              </div>
              <select
                id="select-default-filter"
                value={settings.defaultFilter}
                onChange={(e) =>
                  updateSetting("defaultFilter", e.target.value as "open" | "mine" | "archived")
                }
                className="w-full sm:w-48 rounded-xl border border-border-brand bg-brand-purple-dark px-3 py-1.5 text-xs text-brand-white placeholder-brand-purple-muted outline-none focus:border-brand-orange transition-colors cursor-pointer"
              >
                <option value="open">Abertas (Todas)</option>
                <option value="mine">Minhas Conversas</option>
                <option value="archived">Arquivadas</option>
              </select>
            </div>
          </div>

          {/* SECTION 2: AVISOS E NOTIFICACOES */}
          <div className="rounded-2xl border border-border-brand bg-brand-purple/10 backdrop-blur-md p-5 md:p-6 space-y-5">
            <h2 className="text-sm font-bold tracking-tight uppercase text-brand-purple-muted border-b border-border-brand/30 pb-3 flex items-center gap-2 font-heading">
              <Bell className="h-4 w-4 text-brand-orange" />
              Alertas & Notificações
            </h2>

            {/* SOUND NOTIFICATIONS */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <label
                  htmlFor="toggle-sound"
                  className="text-xs font-bold text-brand-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-brand-purple-muted" />
                  Tocar som ao receber nova mensagem
                </label>
                <p className="text-[11px] text-brand-purple-muted leading-normal">
                  Emite um aviso sonoro discreto a cada nova mensagem recebida de um cliente
                  enquanto você estiver trabalhando no sistema.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={playNotificationSound}
                  className="rounded-lg bg-brand-purple-light/20 p-1.5 text-brand-white-muted hover:bg-brand-purple-light/45 hover:text-brand-white transition cursor-pointer"
                  title="Testar som de notificação"
                  aria-label="Testar som de notificação"
                >
                  <Play className="h-3.5 w-3.5" />
                </button>
                <button
                  id="toggle-sound"
                  type="button"
                  onClick={() => updateSetting("messageSound", !settings.messageSound)}
                  aria-checked={settings.messageSound}
                  role="switch"
                  className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    settings.messageSound ? "bg-brand-orange" : "bg-brand-purple-light/40"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-brand-white shadow ring-0 transition duration-200 ease-in-out ${
                      settings.messageSound ? "translate-x-4.5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* PUSH NOTIFICATIONS ON WINDOW */}
            <div className="flex items-start justify-between gap-4 pt-3 border-t border-border-brand/20">
              <div className="space-y-1">
                <label
                  htmlFor="toggle-push"
                  className="text-xs font-bold text-brand-white cursor-pointer"
                >
                  Mostrar notificações na tela (Navegador)
                </label>
                <p className="text-[11px] text-brand-purple-muted leading-normal font-sans">
                  Mostra um pequeno aviso no canto da tela do seu computador ou celular sempre que
                  um cliente mandar mensagem, mesmo se a aba do Linyo CRM estiver minimizada ou em
                  segundo plano.
                </p>
                {notificationPermission === "denied" && (
                  <p className="text-[10px] text-red-400 font-semibold leading-normal">
                    ⚠️ Atenção: As notificações estão bloqueadas nas configurações do seu navegador
                    para este site.
                  </p>
                )}
              </div>
              <button
                id="toggle-push"
                type="button"
                onClick={handleRequestPushPermission}
                aria-checked={settings.pushNotifications && notificationPermission === "granted"}
                role="switch"
                className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.pushNotifications && notificationPermission === "granted"
                    ? "bg-brand-orange"
                    : "bg-brand-purple-light/40"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-brand-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.pushNotifications && notificationPermission === "granted"
                      ? "translate-x-4.5"
                      : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: WHATSAPP CONNECTION & COMPANY INFO (5 COLS) */}
        <div className="lg:col-span-5 space-y-6">
          {/* USER PROFILE CARD */}
          <div className="rounded-2xl border border-border-brand bg-brand-purple/10 backdrop-blur-md p-5 space-y-4">
            <h2 className="text-sm font-bold tracking-tight uppercase text-brand-purple-muted border-b border-border-brand/30 pb-3 flex items-center gap-2 font-heading">
              <User className="h-4 w-4 text-brand-orange" />
              Sua Conta Comercial
            </h2>

            <div className="space-y-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-orange/10 border border-brand-orange/30 text-brand-orange text-sm font-extrabold font-heading">
                  {user.email ? user.email.substring(0, 2).toUpperCase() : "US"}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-brand-white truncate">{user.email}</p>
                  <p className="text-[10px] text-brand-purple-muted flex items-center gap-1 mt-0.5">
                    <Briefcase className="h-3 w-3" />
                    Colaborador Comercial
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-border-brand/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] text-brand-purple-muted uppercase tracking-wider font-semibold">
                    Empresa Ativa
                  </span>
                  <p className="text-xs font-bold text-brand-white flex items-center gap-1.5 mt-0.5">
                    <Building className="h-3.5 w-3.5 text-brand-orange" />
                    {activeWorkspace.name}
                  </p>
                </div>
                <Link
                  href="/select-workspace"
                  className="inline-flex justify-center items-center rounded-xl border border-border-brand bg-brand-purple-light/20 px-3.5 py-1.5 text-xs font-bold text-brand-white transition hover:bg-brand-purple-light/45 cursor-pointer font-heading"
                >
                  Trocar empresa
                </Link>
              </div>
            </div>
          </div>

          {/* INTEGRATED WHATSAPP CONNECTION */}
          <div className="rounded-2xl border border-border-brand bg-brand-purple/10 backdrop-blur-md p-5 space-y-4">
            <h2 className="text-sm font-bold tracking-tight uppercase text-brand-purple-muted border-b border-border-brand/30 pb-3 flex items-center gap-2 font-heading">
              <CheckCircle className="h-4 w-4 text-brand-orange" />
              Conectar Celular (WhatsApp)
            </h2>
            <p className="text-[11px] text-brand-purple-muted leading-relaxed">
              Verifique o status da comunicação ou vincule o dispositivo móvel para receber
              mensagens em tempo real no CRM.
            </p>
            <div className="rounded-xl overflow-hidden border border-border-brand/40 bg-brand-purple-dark/20 p-2">
              <WhatsAppConnection />
            </div>
            <p className="text-[11px] text-brand-purple-muted leading-relaxed">
              A conexão com o WhatsApp utiliza a{" "}
              <a href="https://github.com/EvolutionAPI/evolution-api" className="underline">
                Evolution API
              </a>
              . O Linyo é software livre (AGPL-3.0):{" "}
              <a href="https://github.com/ForjaCorp/linyo-crm" className="underline">
                código-fonte
              </a>
              .
            </p>
          </div>
        </div>
      </div>
      <MembersManager />
    </div>
  );
}
