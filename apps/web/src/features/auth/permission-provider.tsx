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
import { backendRequest, BrowserApiError } from "@/lib/api/client";
import type { PermissionCode } from "./permission-codes";
import { useAuth } from "./auth-provider";
import { notifySessionExpired } from "./session-events";

const SESSION_CHECK_INTERVAL_MS = 60_000;

type PermissionStatus = "loading" | "ready" | "unavailable";

interface PermissionContextValue {
  status: PermissionStatus;
  hasPermission(permission: PermissionCode): boolean;
  hasAnyPermission(permissions: readonly PermissionCode[]): boolean;
}

const PermissionContext = createContext<PermissionContextValue | null>(null);

export function PermissionProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [status, setStatus] = useState<PermissionStatus>("loading");
  const [permissionCodes, setPermissionCodes] = useState<Set<string>>(() => new Set());
  const hasLoaded = useRef(false);

  useEffect(() => {
    if (auth.reauthenticationRequired || auth.mfaEnrollmentRequired) return;
    let active = true;
    async function checkSessionAndPermissions() {
      try {
        const response = await backendRequest("access-control/current-permissions", {}, parsePermissionResponse);
        if (!active) return;
        if (auth.mfaVerified && !response.mfaVerified) {
          notifySessionExpired("mfa-required");
          return;
        }
        hasLoaded.current = true;
        setPermissionCodes(new Set(response.permissionCodes));
        setStatus("ready");
      } catch {
        if (!active) return;
        if (!hasLoaded.current) {
          setPermissionCodes(new Set());
          setStatus("unavailable");
        }
      }
    }

    void checkSessionAndPermissions();
    const interval = window.setInterval(() => void checkSessionAndPermissions(), SESSION_CHECK_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [auth.mfaEnrollmentRequired, auth.mfaVerified, auth.reauthenticationRequired]);

  const hasPermission = useCallback(
    (permission: PermissionCode) => status === "ready" && permissionCodes.has(permission),
    [permissionCodes, status],
  );
  const hasAnyPermission = useCallback(
    (permissions: readonly PermissionCode[]) => permissions.some((permission) => hasPermission(permission)),
    [hasPermission],
  );
  const value = useMemo<PermissionContextValue>(() => ({
    status,
    hasPermission,
    hasAnyPermission,
  }), [hasAnyPermission, hasPermission, status]);

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>;
}

export function usePermissions(): PermissionContextValue {
  const context = useContext(PermissionContext);
  if (!context) throw new Error("usePermissions must be used within PermissionProvider.");
  return context;
}

export function PermissionGate({
  permission,
  anyOf,
  children,
  fallback = null,
}: {
  permission?: PermissionCode;
  anyOf?: readonly PermissionCode[];
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const permissions = usePermissions();
  const allowed = permission
    ? permissions.hasPermission(permission)
    : Boolean(anyOf?.length && permissions.hasAnyPermission(anyOf));
  return allowed ? children : fallback;
}

function parsePermissionResponse(value: unknown): { permissionCodes: string[]; mfaVerified: boolean } {
  if (!isRecord(value)
    || !Array.isArray(value.permissionCodes)
    || !value.permissionCodes.every((code) => typeof code === "string")
    || typeof value.mfaVerified !== "boolean") {
    throw new BrowserApiError("The permission response was invalid.", 502, "INVALID_PERMISSION_RESPONSE");
  }
  return { permissionCodes: value.permissionCodes, mfaVerified: value.mfaVerified };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
