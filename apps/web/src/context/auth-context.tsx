"use client";

import type { Session, User as SupabaseUser } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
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
  selectWorkspace: (workspaceId: string) => void;
  createWorkspace: (name: string, slug: string) => Promise<Workspace>;
  refreshWorkspaces: () => Promise<void>;
  logout: () => Promise<void>;
  apiFetch: (path: string, options?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [crmUser, setCrmUser] = useState<CRMUser | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // Helper function to call the backend API with a fresh token on every call.
  // Always fetches from Supabase storage instead of relying on React state,
  // which can be stale at call time (e.g. on the first render after login).
  const apiFetch = useCallback(
    async (path: string, options: RequestInit = {}): Promise<Response> => {
      const { data } = await supabase.auth.getSession();
      const freshSession = data.session;

      const headers = new Headers(options.headers || {});

      if (freshSession?.access_token) {
        headers.set("Authorization", `Bearer ${freshSession.access_token}`);
      } else {
        console.warn("[apiFetch] No active session found when calling", path);
      }

      if (activeWorkspace?.id) {
        headers.set("x-workspace-id", activeWorkspace.id);
      }

      if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
      }

      return fetch(`${API_URL}${path}`, {
        ...options,
        headers,
      });
    },
    [activeWorkspace],
  );

  const refreshWorkspaces = async () => {
    if (!session) return;
    try {
      const res = await apiFetch("/workspaces");
      if (res.ok) {
        const data = (await res.json()) as Workspace[];
        setWorkspaces(data);

        // Auto-select workspace if only one exists or load from localStorage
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
      }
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
      const res = await fetch(`${API_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${currentSession.access_token}`,
        },
      });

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
          const synced = await syncCRMUser(initialSession);

          if (mounted && synced) {
            // Fetch workspaces after sync
            const res = await fetch(`${API_URL}/workspaces`, {
              headers: {
                Authorization: `Bearer ${initialSession.access_token}`,
              },
            });
            if (res.ok && mounted) {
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
              }
            }
          }
        }
      } catch (err) {
        console.error("Auth initialization error:", err);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    initializeSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      if (!mounted) return;
      setIsLoading(true);

      if (currentSession) {
        setSession(currentSession);
        setUser(currentSession.user);
        const synced = await syncCRMUser(currentSession);

        if (synced && mounted) {
          const res = await fetch(`${API_URL}/workspaces`, {
            headers: {
              Authorization: `Bearer ${currentSession.access_token}`,
            },
          });
          if (res.ok && mounted) {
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
            }
          }
        }
      } else {
        setSession(null);
        setUser(null);
        setCrmUser(null);
        setWorkspaces([]);
        setActiveWorkspace(null);
        localStorage.removeItem("linyo_active_workspace_id");
      }

      setIsLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [syncCRMUser]);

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

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        crmUser,
        workspaces,
        activeWorkspace,
        isLoading,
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
