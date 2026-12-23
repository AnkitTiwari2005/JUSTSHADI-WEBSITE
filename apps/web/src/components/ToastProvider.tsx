"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: string;
  kind: ToastKind;
  message: string;
  durationMs: number;
}

interface ToastContextValue {
  toast: {
    success: (message: string) => void;
    error: (message: string) => void;
    info: (message: string) => void;
    warning: (message: string) => void;
  };
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const hostRef = useRef<HTMLDivElement | null>(null);

  const dismiss = useCallback((id: string) => {
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const scheduleDismiss = useCallback(
    (id: string, ms: number) => {
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        dismiss(id);
      }, ms);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const clean = message.trim();
      if (!clean) return;
      const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const durationMs = kind === "error" || kind === "warning" ? 6500 : 4500;
      setItems((prev) => [...prev.slice(-3), { id, kind, message: clean, durationMs }]);
      scheduleDismiss(id, durationMs);
    },
    [scheduleDismiss]
  );

  // Use native Top-Layer Popover API (manual) when supported so toasts float cleanly over open <dialog> modals
  useEffect(() => {
    const el = hostRef.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void; matches?: (s: string) => boolean }) | null;
    if (!el || typeof el.showPopover !== "function") return;
    try {
      if (items.length > 0) {
        if (!el.matches?.(":popover-open")) el.showPopover();
      } else if (el.matches?.(":popover-open")) {
        el.hidePopover?.();
      }
    } catch {
      // Fallback safely to fixed z-[120] layer
    }
  }, [items.length]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  }, []);

  const pauseTimer = (id: string) => {
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
  };

  const value = useMemo<ToastContextValue>(
    () => ({
      toast: {
        success: (msg) => push("success", msg),
        error: (msg) => push("error", msg),
        info: (msg) => push("info", msg),
        warning: (msg) => push("warning", msg),
      },
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        ref={hostRef}
        popover="manual"
        role="region"
        aria-label="Notifications"
        className="no-print print:hidden fixed inset-auto bottom-5 right-4 z-[120] m-0 bg-transparent border-0 p-0 max-w-[calc(100vw-2rem)] sm:max-w-sm flex flex-col gap-2 pointer-events-none"
      >
        {items.map((item) => {
          const isErr = item.kind === "error";
          const isWarn = item.kind === "warning";
          const isOk = item.kind === "success";
          const borderStyle = isErr
            ? "border-red-300 bg-[#FFF9F9] text-red-950"
            : isWarn
              ? "border-amber-300 bg-[#FFFBF2] text-amber-950"
              : isOk
                ? "border-emerald-300 bg-[#F7FCF9] text-emerald-950"
                : "border-gold/40 bg-[#FFFDF9] text-[#2D0812]";

          return (
            <div
              key={item.id}
              role={isErr || isWarn ? "alert" : "status"}
              aria-live={isErr || isWarn ? "assertive" : "polite"}
              onMouseEnter={() => pauseTimer(item.id)}
              onMouseLeave={() => scheduleDismiss(item.id, 2500)}
              onFocus={() => pauseTimer(item.id)}
              onBlur={() => scheduleDismiss(item.id, 2500)}
              className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-2xl border shadow-lg text-xs leading-relaxed ${borderStyle}`}
            >
              <span className="shrink-0 mt-0.5">
                {isOk ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                ) : isErr || isWarn ? (
                  <AlertCircle className={`w-4 h-4 ${isErr ? "text-red-700" : "text-amber-700"}`} aria-hidden="true" />
                ) : (
                  <Info className="w-4 h-4 text-gold-dark" aria-hidden="true" />
                )}
              </span>
              <p className="flex-1 font-medium">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="shrink-0 min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-lg hover:bg-black/5 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (ctx) return ctx;
  return {
    toast: {
      success: () => {},
      error: () => {},
      info: () => {},
      warning: () => {},
    },
  };
}
