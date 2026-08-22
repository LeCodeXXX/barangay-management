"use client";

import Link from "next/link";
import { EllipsisVertical, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth";

export function StaffAccountActions({ onNavigate }: { onNavigate?: () => void }) {
  const auth = useAuth();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function closeOnOutsideClick(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  async function logout() {
    setLoggingOut(true);
    try {
      await auth.logout();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div ref={menuRef} className="relative grid gap-4">
      <div className="rounded-xl border border-green-800 bg-green-950/25 p-2">
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left text-white">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-xs font-semibold text-green-900">SA</span>
            <span className="min-w-0"><span className="block truncate text-sm font-medium">Staff account</span><span className="block text-xs text-green-200">Signed in</span></span>
          </div>
          <button type="button" aria-label="Open account navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((current) => !current)} className={`grid min-h-10 min-w-10 place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${menuOpen ? "bg-white text-green-950" : "text-green-100 hover:bg-green-800"}`}>
            <EllipsisVertical aria-hidden="true" className="size-5" strokeWidth={1.8} />
          </button>
        </div>
      </div>
      {menuOpen ? (
        <div className="absolute bottom-full right-0 z-50 mb-3 w-60 rounded-xl border border-slate-200 bg-white p-2 text-slate-900 shadow-xl shadow-slate-950/20" role="menu">
          <p className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Account</p>
          <Link href="/security/mfa" role="menuitem" onClick={() => { setMenuOpen(false); onNavigate?.(); }} className="flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-green-50 hover:text-green-900 focus-visible:outline-2 focus-visible:outline-green-700">
            <ShieldCheck aria-hidden="true" className="size-4" strokeWidth={1.8} /><span>Account security</span>
          </Link>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => void logout()}
        disabled={loggingOut}
        className="min-h-10 w-full rounded-md border border-green-700 bg-green-950/30 px-3 text-center text-sm font-medium text-white hover:bg-green-800 disabled:opacity-60"
      >
        {loggingOut ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}
