"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  requireConfirmText?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  requireConfirmText,
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      setTyped("");
      if (!el.open && typeof el.showModal === "function") {
        el.showModal();
      }
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  if (!open) return null;

  const canConfirm = !requireConfirmText || typed.trim() === requireConfirmText;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) onCancel();
      }}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-maroon/20 bg-cream p-6 shadow-2xl backdrop:bg-maroon-deep/55 backdrop:backdrop-blur-sm"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {tone === "danger" && (
            <span className="p-2 rounded-xl bg-red-100 text-red-700 shrink-0">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
          )}
          <h2 id="confirm-dialog-title" className="font-serif text-lg font-bold text-maroon-deep leading-snug">
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Close confirmation dialog"
          className="p-1.5 rounded-lg text-ink/60 hover:bg-maroon/5"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="mt-3 text-sm text-ink/80 leading-relaxed">{description}</p>

      {requireConfirmText && (
        <div className="mt-4">
          <label className="block text-xs font-semibold text-maroon-deep mb-1.5">
            Type <span className="font-mono font-bold text-red-700">{requireConfirmText}</span> to continue:
          </label>
          <input aria-label={`Type ${requireConfirmText} to continue`}
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={requireConfirmText}
            className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/25 bg-white text-sm"
            autoFocus
          />
        </div>
      )}

      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="px-4 py-2.5 rounded-full border border-maroon/20 text-xs font-semibold text-maroon-deep hover:bg-ivory transition-colors"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy || !canConfirm}
          className={`px-5 py-2.5 rounded-full text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
            tone === "danger" ? "bg-red-700 hover:bg-red-800" : "bg-maroon-deep hover:bg-maroon"
          }`}
        >
          {busy ? "Processing..." : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
