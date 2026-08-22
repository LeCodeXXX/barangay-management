"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

interface RequireAuthProps {
  children: ReactNode;
  fallback?: ReactNode;
  allowPasswordChangeRequired?: boolean;
}

export function RequireAuth({
  children,
  fallback,
  allowPasswordChangeRequired = false,
}: RequireAuthProps) {
  const auth = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (auth.status === "unauthenticated") {
      router.replace(
        allowPasswordChangeRequired
          ? "/login"
          : `/login?next=${encodeURIComponent(pathname)}`,
      );
    } else if (
      auth.status === "authenticated"
      && auth.mustChangePassword
      && !allowPasswordChangeRequired
    ) {
      router.replace("/change-password");
    }
  }, [allowPasswordChangeRequired, auth.mustChangePassword, auth.status, pathname, router]);

  if (auth.status === "unavailable") {
    return (
      <div className="mx-auto max-w-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <p>{auth.error ?? "Your session could not be checked."}</p>
        <button
          type="button"
          onClick={() => void auth.restore()}
          className="mt-3 min-h-10 rounded-md border border-amber-300 bg-white px-4 font-medium hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
        >
          Try again
        </button>
      </div>
    );
  }

  const canRender = auth.status === "authenticated"
    && (allowPasswordChangeRequired || !auth.mustChangePassword);
  if (!canRender) {
    return fallback ?? <p className="p-4 text-sm text-slate-600">Checking your session…</p>;
  }

  return children;
}
