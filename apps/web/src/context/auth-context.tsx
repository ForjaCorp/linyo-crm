"use client";

import type { Session, User as SupabaseUser } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { supabase } from "../lib/supabase";

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  role: "ADMIN" | "MANAGER" | "SELLER";
  status: string;
  createdAt: string;
}

export interface CRMUser {
  id: string;
  email: string;
  name: string | null;
  supabaseUserId: string;
  createdAt: string;
}

interface AuthContextType {
  user: SupabaseUser | null;
  session: Session | null;
  crmUser: CRMUser | null;
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  isLoading: boolean;
  isReady: boolean;
  isInitialized: boolean;
  isAuthenticated: boolean;
  canUseApi: boolean;
  selectWorkspace: (workspaceId: string) => void;
  createWorkspace: (name: string, slug: string) => Promise<Workspace>;
  refreshWorkspaces: () => Promise<void>;
  logout: () => Promise<void>;
  apiFetch: (path: string, options?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const AUTH_BOOTSTRAP_RETRY_ATTEMPTS = 3;
const AUTH_BOOTSTRAP_RETRY_DELAY_MS = 600;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function retryAsync<T>(
  operation: () => Promise<T>,
  label: string,
  attempts = AUTH_BOOTSTRAP_RETRY_ATTEMPTS,
  delayMs = AUTH_BOOTSTRAP_RETRY_DELAY_MS,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (attempt < attempts) {
        await sleep(delayMs);
      }
    }
  }

  console.error(`[AuthProvider] ${label} failed after ${attempts} attempts:`, lastError);
  throw lastError instanceof Error ? lastError : new Error(`${label} failed`);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, _setSession] = useState<Session | null>(null);
  const sessionRef = useRef<Session | null>(null);

  const setSession = useCallback((s: Session | null) => {
    _setSession(s);
    sessionRef.current = s;
  }, []);

  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [crmUser, setCrmUser] = useState<CRMUser | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const crmUserRef = useRef<CRMUser | null>(null);
  const activeWorkspaceRef = useRef<Workspace | null>(null);

  // Sync refs with state in simple separate effects to keep apiFetch and onAuthStateChange extremely stable
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    crmUserRef.current = crmUser;
  }, [crmUser]);

  // Set during render: child effects run before a parent effect and would miss the workspace.
  activeWorkspaceRef.current = activeWorkspace;

  // Helper function to call the backend API.
  // Uses synchronous sessionRef to prevent any race conditions or fetching with stale state.
  const apiFetch = useCallback(
    async (path: string, options: RequestInit = {}): Promise<Response> => {
      let activeSession = sessionRef.current;

      if (!activeSession?.access_token) {
        console.warn("[apiFetch] No active session found when calling", path);
        throw new Error(`[apiFetch] No active session found when calling ${path}`);
      }

      const makeRequest = async (token: string) => {
        const headers = new Headers(options.headers || {});
        headers.set("Authorization", `Bearer ${token}`);

        const ws = activeWorkspaceRef.current;
        if (ws?.id) {
          headers.set("x-workspace-id", ws.id);
        }

        if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
          headers.set("Content-Type", "application/json");
        }

        return fetch(`${API_URL}${path}`, {
          ...options,
          headers,
        });
      };

      let response = await makeRequest(activeSession.access_token);

      if (response.status === 401) {
        console.warn(
          "[apiFetch] HTTP 401 Unauthorized when calling",
          path,
          "attempting session refresh...",
        );
        try {
          const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
          if (!refreshError && refreshData?.session) {
            console.log("[apiFetch] Session refreshed successfully");
            setSession(refreshData.session);
            setUser(refreshData.session.user);
            activeSession = refreshData.session;
            response = await makeRequest(activeSession.access_token);
          } else {
            const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
            if (!sessionError && sessionData?.session) {
              console.log("[apiFetch] Fallback getSession succeeded");
              setSession(sessionData.session);
              setUser(sessionData.session.user);
              activeSession = sessionData.session;
              response = await makeRequest(activeSession.access_token);
            }
          }
        } catch (refreshErr) {
          console.error("[apiFetch] Failed to refresh session during retry:", refreshErr);
        }
      }

      return response;
    },
    [setSession],
  );

  const refreshWorkspaces = async () => {
    if (!session) return;
    try {
      await loadWorkspaces(session.access_token);
    } catch (error) {
      console.error("Failed to fetch workspaces:", error);
    }
  };

  const createWorkspace = async (name: string, slug: string): Promise<Workspace> => {
    const res = await apiFetch("/workspaces", {
      method: "POST",
      body: JSON.stringify({ name, slug }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message || "Failed to create workspace");
    }

    const newWorkspace = (await res.json()) as Workspace;
    setWorkspaces((prev) => [...prev, newWorkspace]);
    setActiveWorkspace(newWorkspace);
    localStorage.setItem("linyo_active_workspace_id", newWorkspace.id);
    return newWorkspace;
  };

  const selectWorkspace = (workspaceId: string) => {
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (ws) {
      setActiveWorkspace(ws);
      localStorage.setItem("linyo_active_workspace_id", ws.id);
    }
  };

  // Sync user with Backend CRM database
  const syncCRMUser = useCallback(async (currentSession: Session) => {
    try {
      const res = await retryAsync(
        () =>
          fetch(`${API_URL}/auth/me`, {
            headers: {
              Authorization: `Bearer ${currentSession.access_token}`,
            },
          }),
        "sync CRM user",
      );

      if (res.ok) {
        const userData = (await res.json()) as CRMUser;
        setCrmUser(userData);
        return userData;
      }
      return null;
    } catch (error) {
      console.error("Error syncing CRM user:", error);
      return null;
    }
  }, []);

  const loadWorkspaces = useCallback(async (accessToken: string) => {
    const res = await retryAsync(
      () =>
        fetch(`${API_URL}/workspaces`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }),
      "load workspaces",
    );

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as Workspace[];
    setWorkspaces(data);

    const storedWorkspaceId = localStorage.getItem("linyo_active_workspace_id");
    if (data.length > 0) {
      const found = data.find((w) => w.id === storedWorkspaceId);
      if (found) {
        setActiveWorkspace(found);
      } else {
        setActiveWorkspace(data[0]);
        localStorage.setItem("linyo_active_workspace_id", data[0].id);
      }
    } else {
      setActiveWorkspace(null);
      localStorage.removeItem("linyo_active_workspace_id");
    }

    return data;
  }, []);

  // Handle identity changes
  useEffect(() => {
    let mounted = true;

    async function initializeSession() {
      try {
        const {
          data: { session: initialSession },
        } = await supabase.auth.getSession();

        if (!mounted) return;

        if (initialSession) {
          setSession(initialSession);
          setUser(initialSession.user);

          if (!crmUserRef.current) {
            const synced = await syncCRMUser(initialSession);
            if (mounted && synced) {
              await loadWorkspaces(initialSession.access_token);
            }
          }
        }
      } catch (err) {
        console.error("Auth initialization error:", err);
      } finally {
        if (mounted) {
          setIsLoading(false);
          setIsInitialized(true);
        }
      }
    }

    initializeSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      if (!mounted) return;

      if (event === "INITIAL_SESSION") {
        return;
      }

      // 1. SIGNED_OUT: clear everything and redirect
      if (event === "SIGNED_OUT" || !currentSession) {
        setSession(null);
        setUser(null);
        setCrmUser(null);
        setWorkspaces([]);
        setActiveWorkspace(null);
        localStorage.removeItem("linyo_active_workspace_id");

        if (mounted) {
          setIsLoading(false);
          setIsInitialized(true);
        }
        return;
      }

      // 2. TOKEN_REFRESHED: only update session and user without setting loading or syncing crmUser
      if (event === "TOKEN_REFRESHED") {
        setSession(currentSession);
        setUser(currentSession.user);
        return;
      }

      // 3. SIGNED_IN or USER_UPDATED:
      // Process session only if user changed or crmUser isn't synced yet
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        setSession(currentSession);
        setUser(currentSession.user);

        const currentCrmUser = crmUserRef.current;
        const needsSync =
          !currentCrmUser || currentCrmUser.supabaseUserId !== currentSession.user.id;

        if (needsSync) {
          setIsLoading(true);
          const synced = await syncCRMUser(currentSession);
          if (synced && mounted) {
            await loadWorkspaces(currentSession.access_token);
          }
        }
      }

      if (mounted) {
        setIsLoading(false);
        setIsInitialized(true);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadWorkspaces, syncCRMUser, setSession]);

  const logout = async () => {
    setIsLoading(true);
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setCrmUser(null);
    setWorkspaces([]);
    setActiveWorkspace(null);
    localStorage.removeItem("linyo_active_workspace_id");
    setIsLoading(false);
    router.push("/login");
  };

  // Derived auth states
  const isAuthenticated = session !== null && user !== null;
  const canUseApi =
    isInitialized && session !== null && crmUser !== null && activeWorkspace !== null;
  const isReady = canUseApi; // keep compatibility with child components that check isReady

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        crmUser,
        workspaces,
        activeWorkspace,
        isLoading,
        isReady,
        isInitialized,
        isAuthenticated,
        canUseApi,
        selectWorkspace,
        createWorkspace,
        refreshWorkspaces,
        logout,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
