"use client";

import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, UserX } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface Blocked {
  id: string;
  name: string;
  citySlug: string;
  blockedAt: string;
}

/** Password change and the member's block list. Family delegates get a 403 from the server and see neither list nor form result. */
export function AccountSecurityCards() {
  const { toast } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [blocked, setBlocked] = useState<Blocked[] | null>(null);

  const loadBlocked = useCallback(async () => {
    try {
      const res = await fetch("/api/app/safety", { cache: "no-store" });
      if (!res.ok) return;
      const j = (await res.json()) as { blocked?: Blocked[] };
      setBlocked(j.blocked ?? []);
    } catch {
      /* the card simply stays in its loading state */
    }
  }, []);

  useEffect(() => {
    void loadBlocked();
  }, [loadBlocked]);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (next !== repeat) {
      setError("The two new passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "change_password", currentPassword: current, newPassword: next }),
      });
      const j = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) setError(j.error ?? "Could not change your password.");
      else {
        toast.success(j.message ?? "Password changed.");
        setCurrent("");
        setNext("");
        setRepeat("");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function unblock(b: Blocked) {
    try {
      const res = await fetch(`/api/app/safety?targetId=${encodeURIComponent(b.id)}`, { method: "DELETE" });
      const j = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) toast.error(j.error ?? "Could not unblock.");
      else {
        toast.success(j.message ?? "Unblocked.");
        void loadBlocked();
      }
    } catch {
      toast.error("Network error while unblocking.");
    }
  }

  const field = "w-full min-h-[44px] px-3 rounded-xl border border-maroon/20 bg-white text-sm";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <form onSubmit={changePassword} className="bg-cream border border-gold/40 rounded-3xl p-6 space-y-3 shadow-card text-xs">
        <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-gold-dark" /> Password
        </h2>
        <label className="block font-bold">
          Current password
          <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={`${field} mt-1 font-normal`} />
        </label>
        <label className="block font-bold">
          New password
          <input type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} className={`${field} mt-1 font-normal`} />
        </label>
        <label className="block font-bold">
          Repeat new password
          <input type="password" autoComplete="new-password" required minLength={8} value={repeat} onChange={(e) => setRepeat(e.target.value)} className={`${field} mt-1 font-normal`} />
        </label>
        <p className="text-ink-muted">Signed in with a mobile OTP and never set a password? Leave the first box empty.</p>
        {error && <p role="alert" className="text-rose-800 font-semibold">{error}</p>}
        <button type="submit" disabled={saving} className="min-h-[42px] px-6 rounded-full bg-maroon-deep text-ivory font-bold disabled:opacity-60">
          {saving ? "Saving…" : "Change password"}
        </button>
      </form>

      <div className="bg-cream border border-gold/40 rounded-3xl p-6 space-y-3 shadow-card text-xs">
        <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
          <UserX className="w-5 h-5 text-gold-dark" /> Blocked profiles
        </h2>
        {blocked === null ? (
          <p className="text-ink-muted">Loading…</p>
        ) : blocked.length === 0 ? (
          <p className="text-ink-muted">You have not blocked anyone. People you block cannot see you, and you will not see them.</p>
        ) : (
          <ul className="divide-y divide-maroon/10">
            {blocked.map((b) => (
              <li key={b.id} className="py-2.5 flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block font-bold text-maroon-deep truncate">{b.name}</span>
                  <span className="block text-ink-muted capitalize">{b.citySlug.replace(/-/g, " ")}</span>
                </span>
                <button type="button" onClick={() => unblock(b)} className="min-h-[36px] px-4 rounded-full border border-maroon/25 bg-white font-bold text-maroon-deep">
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
