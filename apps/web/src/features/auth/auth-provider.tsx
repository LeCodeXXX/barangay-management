"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  changePassword as changePasswordRequest,
  getSessionStatus,
  loginSession,
  logoutSession,
  refreshSession,
} from "./auth-api";
import type { AuthState, AuthenticatedState, ChangePasswordInput, LoginCredentials } from "./types";
import { SESSION_EXPIRED_EVENT } from "./session-events";

interface AuthContextValue extends AuthState {
  login(credentials: LoginCredentials): Promise<AuthenticatedState>;
  logout(): Promise<void>;
  changePassword(input: ChangePasswordInput): Promise<void>;
  refresh(): Promise<AuthenticatedState>;
  restore(): Promise<void>;
}

const initialState: AuthState = {
  status: "loading",
  mustChangePassword: false,
  mfaVerified: false,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(initialState);
  const operationId = useRef(0);

  const restore = useCallback(async () => {
    const currentOperation = ++operationId.current;
    try {
      const restoredState = await getSessionStatus();
      if (operationId.current === currentOperation) setState(restoredState);
    } catch (error) {
      if (operationId.current !== currentOperation) return;
      setState({
        status: "unavailable",
        mustChangePassword: false,
        mfaVerified: false,
        error: error instanceof Error ? error.message : "The session could not be restored.",
      });
    }
  }, []);

  useEffect(() => {
    const currentOperation = ++operationId.current;
    void getSessionStatus()
      .then((restoredState) => {
        if (operationId.current === currentOperation) setState(restoredState);
      })
      .catch((error: unknown) => {
        if (operationId.current !== currentOperation) return;
        setState({
          status: "unavailable",
          mustChangePassword: false,
          mfaVerified: false,
          error: error instanceof Error ? error.message : "The session could not be restored.",
        });
      });
  }, []);

  useEffect(() => {
    function markSessionExpired() {
      ++operationId.current;
      setState({ status: "unauthenticated", mustChangePassword: false, mfaVerified: false });
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, markSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, markSessionExpired);
  }, []);

  const login = useCallback(async (credentials: LoginCredentials) => {
    ++operationId.current;
    const authenticatedState = await loginSession(credentials);
    setState(authenticatedState);
    return authenticatedState;
  }, []);

  const logout = useCallback(async () => {
    ++operationId.current;
    try {
      await logoutSession();
    } finally {
      setState({ status: "unauthenticated", mustChangePassword: false, mfaVerified: false });
    }
  }, []);

  const changePassword = useCallback(async (input: ChangePasswordInput) => {
    ++operationId.current;
    await changePasswordRequest(input);
    setState({ status: "unauthenticated", mustChangePassword: false, mfaVerified: false });
  }, []);

  const refresh = useCallback(async () => {
    const currentOperation = ++operationId.current;
    const authenticatedState = await refreshSession();
    if (operationId.current === currentOperation) setState(authenticatedState);
    return authenticatedState;
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    ...state,
    login,
    logout,
    changePassword,
    refresh,
    restore,
  }), [state, login, logout, changePassword, refresh, restore]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
