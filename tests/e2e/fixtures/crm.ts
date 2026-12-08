import type { Page, Route } from "@playwright/test";

export const workspace = {
  id: "workspace-e2e",
  name: "Clínica Exemplo",
  slug: "clinica-exemplo",
  role: "ADMIN",
  status: "ACTIVE",
  createdAt: "2026-01-01T00:00:00.000Z",
} as const;

const session = {
  access_token: "e2e-access-token",
  refresh_token: "e2e-refresh-token",
  expires_in: 3_600,
  expires_at: Math.floor(Date.now() / 1_000) + 3_600,
  token_type: "bearer",
  user: {
    id: "user-e2e",
    aud: "authenticated",
    role: "authenticated",
    email: "maria@clinica-exemplo.test",
    email_confirmed_at: "2026-01-01T00:00:00.000Z",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
};

type ApiHandler = (route: Route) => Promise<void>;

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ contentType: "application/json", status, body: JSON.stringify(body) });

const defaultApiHandler: ApiHandler = async (route) => {
  const url = new URL(route.request().url());

  if (url.pathname === "/auth/me") {
    return json(route, {
      id: "crm-user-e2e",
      email: session.user.email,
      name: "Maria Souza",
      supabaseUserId: session.user.id,
      createdAt: "2026-01-01T00:00:00.000Z",
    });
  }

  if (url.pathname === "/workspaces") {
    return json(route, [workspace]);
  }

  if (url.pathname === "/v1/whatsapp/accounts") {
    return json(route, { items: [] });
  }

  if (url.pathname === "/v1/contacts") {
    return json(route, { items: [], total: 1 });
  }

  if (url.pathname === "/v1/pipelines/default/board") {
    return json(route, { pipeline: { id: "pipeline-e2e", name: "Comercial" }, stages: [] });
  }

  if (url.pathname === "/v1/conversations") {
    return json(route, { items: [] });
  }

  if (url.pathname === "/v1/search") {
    return json(route, { contacts: [], deals: [], conversations: [] });
  }

  if (
    url.pathname.startsWith("/v1/conversations/quick-replies") ||
    /\/v1\/contacts\/[^/]+\/tags$/.test(url.pathname)
  ) {
    return json(route, []);
  }

  if (url.pathname === "/workspaces/members") {
    return json(route, { members: [], invites: [] });
  }

  if (url.pathname === "/v1/dashboard/reports") {
    return json(route, {
      leads: 0,
      leadTrendGranularity: "day",
      leadTrend: [],
      whatsapp: { received: 0, sent: 0, averageFirstResponseMinutes: null },
      openDeals: 0,
      wonCount: 0,
      lostCount: 0,
      conversionRate: 0,
      wonValue: 0,
      lostValue: 0,
      stages: [],
      lossReasons: [],
      sources: [],
    });
  }

  if (url.pathname === "/v1/automations") return json(route, []);
  if (/^\/v1\/automations\/[^/]+\/executions$/.test(url.pathname)) return json(route, []);
  if (/^\/v1\/automations\/[^/]+$/.test(url.pathname)) return json(route, {});
  if (url.pathname === "/v1/automations/options")
    return json(route, { tags: [], members: [], stages: [] });

  if (
    url.pathname === "/v1/integrations/outgoing-webhooks" ||
    url.pathname === "/v1/integrations/outgoing-webhooks/deliveries"
  ) {
    return json(route, []);
  }

  return json(route, {});
};

export async function mockCrmApi(page: Page, overrides: Record<string, ApiHandler> = {}) {
  await page.route("http://localhost:4000/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const handler = overrides[path] ?? defaultApiHandler;
    await handler(route);
  });
}

export async function mockAuthenticatedSession(
  page: Page,
  overrides: Record<string, ApiHandler> = {},
) {
  await page.addInitScript((value) => {
    window.localStorage.setItem("sb-e2e-auth-token", JSON.stringify(value));
  }, session);
  await mockCrmApi(page, overrides);
}

export async function mockSupabaseAuth(page: Page) {
  await page.route("https://e2e.supabase.test/auth/v1/**", async (route) => {
    const url = new URL(route.request().url());

    if (url.pathname.endsWith("/token")) {
      return json(route, session);
    }

    if (url.pathname.endsWith("/signup")) {
      return json(route, { user: session.user, session: null });
    }

    return json(route, {});
  });
}
