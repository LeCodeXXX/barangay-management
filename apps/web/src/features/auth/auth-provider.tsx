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
import { SESSION_EXPIRED_EVENT, type ReauthenticationReason } from "./session-events";

interface AuthContextValue extends AuthState {
  reauthenticationRequired: boolean;
  mfaEnrollmentRequired: boolean;
  continueToMfaEnrollment(): void;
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
  const [reauthenticationRequired, setReauthenticationRequired] = useState(false);
  const [mfaEnrollmentRequired, setMfaEnrollmentRequired] = useState(false);
  const operationId = useRef(0);
  const statusRef = useRef(state.status);
  const mfaVerifiedRef = useRef(state.mfaVerified);

  useEffect(() => {
    statusRef.current = state.status;
    mfaVerifiedRef.current = state.mfaVerified;
  }, [state.mfaVerified, state.status]);

  const restore = useCallback(async () => {
    const currentOperation = ++operationId.current;
    try {
      const restoredState = await getSessionStatus();
      if (operationId.current === currentOperation) {
        setState(restoredState);
        setReauthenticationRequired(false);
        setMfaEnrollmentRequired(false);
      }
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
    function handleAuthenticationInterruption(event: Event) {
      ++operationId.current;
      if (statusRef.current === "authenticated") {
        if (reauthenticationReason(event) === "mfa-required" && !mfaVerifiedRef.current) {
          setReauthenticationRequired(false);
          setMfaEnrollmentRequired(true);
          return;
        }
        setMfaEnrollmentRequired(false);
        setReauthenticationRequired(true);
        return;
      }
      setState({ status: "unauthenticated", mustChangePassword: false, mfaVerified: false });
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleAuthenticationInterruption);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleAuthenticationInterruption);
  }, []);

  const login = useCallback(async (credentials: LoginCredentials) => {
    ++operationId.current;
    const authenticatedState = await loginSession(credentials);
    setState(authenticatedState);
    setReauthenticationRequired(false);
    setMfaEnrollmentRequired(false);
    return authenticatedState;
  }, []);

  const logout = useCallback(async () => {
    ++operationId.current;
    try {
      await logoutSession();
    } finally {
      setState({ status: "unauthenticated", mustChangePassword: false, mfaVerified: false });
      setReauthenticationRequired(false);
      setMfaEnrollmentRequired(false);
    }
  }, []);

  const changePassword = useCallback(async (input: ChangePasswordInput) => {
    ++operationId.current;
    await changePasswordRequest(input);
    setState({ status: "unauthenticated", mustChangePassword: false, mfaVerified: false });
    setReauthenticationRequired(false);
    setMfaEnrollmentRequired(false);
  }, []);

  const refresh = useCallback(async () => {
    const currentOperation = ++operationId.current;
    const authenticatedState = await refreshSession();
    if (operationId.current === currentOperation) {
      setState(authenticatedState);
      setReauthenticationRequired(false);
      setMfaEnrollmentRequired(false);
    }
    return authenticatedState;
  }, []);

  const continueToMfaEnrollment = useCallback(() => {
    setMfaEnrollmentRequired(false);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    ...state,
    reauthenticationRequired,
    mfaEnrollmentRequired,
    continueToMfaEnrollment,
    login,
    logout,
    changePassword,
    refresh,
    restore,
  }), [state, reauthenticationRequired, mfaEnrollmentRequired, continueToMfaEnrollment, login, logout, changePassword, refresh, restore]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function reauthenticationReason(event: Event): ReauthenticationReason {
  if (event instanceof CustomEvent && event.detail?.reason === "mfa-required") return "mfa-required";
  return "session-expired";
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
