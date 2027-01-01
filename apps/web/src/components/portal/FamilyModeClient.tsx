"use client";

import { peekPortal, rememberPortal, clearPortalCache } from "@/lib/portal-cache";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { useLanguage } from "@/components/LanguageContext";

interface DelegateRow {
  id: string;
  relationship: string;
  maskedMobile: string;
  permissions: { canShortlist: boolean; canChat: boolean; canRespondInterest: boolean; canEditProfile?: boolean };
}

interface ManagingRow {
  primaryUserId: string;
  relationship: string;
  displayName: string;
  permissions: { canShortlist: boolean; canChat: boolean; canRespondInterest: boolean; canEditProfile?: boolean };
}

export default function FamilyModePage() {
  const router = useRouter();
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isHi = lang === "hi";
  const [delegates, setDelegates] = useState<DelegateRow[]>([]);
  const [managing, setManaging] = useState<ManagingRow[]>([]);
  const [actingId, setActingId] = useState<string | null>(null);
  const [mobile, setMobile] = useState("");
  const [rel, setRel] = useState("Father");
  const [canShortlist, setCanShortlist] = useState(true);
  const [canRespond, setCanRespond] = useState(false);
  const [canChat, setCanChat] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<DelegateRow | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/app/family", { cache: "no-store" });
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const j = (await res.json()) as {
        ok: boolean;
        delegates?: DelegateRow[];
        managingProfiles?: ManagingRow[];
        actingAsPrimaryId?: string | null;
      };
      if (j.ok) {
        rememberPortal("/api/app/family", j);
        setDelegates(j.delegates ?? []);
        setManaging(j.managingProfiles ?? []);
        setActingId(j.actingAsPrimaryId ?? null);
      }
    } catch {
      toast.error("Failed to load Family Mode delegates.");
    }
  }, [toast]);

  useEffect(() => {
    const seen = peekPortal<{ delegates?: DelegateRow[]; managingProfiles?: ManagingRow[]; actingAsPrimaryId?: string | null }>("/api/app/family");
    if (seen) {
      setDelegates(seen.delegates ?? []);
      setManaging(seen.managingProfiles ?? []);
      setActingId(seen.actingAsPrimaryId ?? null);
    }
    void load();
  }, [load]);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/app/family", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "invite",
          mobile,
          relationship: rel,
          permissions: { canShortlist, canRespondInterest: canRespond, canChat, canEditProfile: canEdit },
        }),
      });
      const j = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        const m = j.error ?? "Failed to add parent/guardian.";
        setErr(m);
        toast.error(m);
      } else {
        const m = j.message ?? "Linked!";
        setMsg(m);
        toast.success(m);
        setMobile("");
        void load();
      }
    } catch {
      const m = "Network error adding family delegate.";
      setErr(m);
      toast.error(m);
    }
  }

  async function revoke(id: string) {
    try {
      const res = await fetch(`/api/app/family?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) {
        toast.info("Family delegate access revoked.");
      } else {
        toast.error("Could not revoke delegate.");
      }
      setRevokeTarget(null);
      void load();
    } catch {
      toast.error("Network error revoking delegate.");
    }
  }

  async function switchAccount(primaryUserId: string | null) {
    try {
      const res = await fetch("/api/app/family", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "switch_profile", primaryUserId }),
      });
      if (res.ok) {
        // Everything remembered belongs to the other account; the menu banner is redrawn by the server.
        clearPortalCache();
        toast.info(primaryUserId ? "Switched into Family Mode management view." : "Returned to your own account.");
        router.refresh();
      } else {
        toast.error("Could not switch account view.");
      }
      void load();
    } catch {
      toast.error("Network error switching account view.");
    }
  }

  if (unauth) {
    return (
      <div className="py-16 text-center">
        <Link href="/login" className="px-6 py-3 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
          {isHi ? "फ़ैमिली मोड के लिए लॉग इन करें →" : "Sign In for Family Mode →"}
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-10 bg-ivory min-h-[84vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">

        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-7 shadow-lift space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-gold-soft inline-flex items-center gap-1.5">
            <Users className="w-4 h-4" /> {isHi ? "फ़ैमिली मोड सह-प्रबंधन" : "Family Mode Co-Management"}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">
            {isHi ? "बिना पासवर्ड साझा किए माता-पिता के साथ जुड़ें" : "Collaborate With Parents Without Sharing One Password"}
          </h1>
          <p className="text-xs sm:text-sm text-ivory/85 max-w-2xl">
            {isHi
              ? "माता-पिता व अभिभावक अपने स्वयं के मोबाइल OTP से जुड़कर आपकी प्रोफ़ाइल व शॉर्टलिस्ट संभाल सकते हैं।"
              : "Parents receive their own OTP login linked cleanly to your profile. Every shortlist or note carries clear family attribution."}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={invite} className="bg-cream border border-gold/40 rounded-3xl p-6 space-y-4 text-sm shadow-card">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-gold-dark" /> {isHi ? "माता-पिता / अभिभावक जोड़ें" : "Link Parent / Sibling"}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{isHi ? "अभिभावक मोबाइल (+91) *" : "Parent Mobile (+91) *"}</label>
                <input aria-label="Parent Mobile (+91)" required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder={isHi ? "10 अंकों का नंबर" : "10-digit number"} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{isHi ? "संबंध" : "Relationship"}</label>
                <select aria-label="Relationship" value={rel} onChange={(e) => setRel(e.target.value)} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                  <option value="Father">{isHi ? "पिता (Father)" : "Father"}</option>
                  <option value="Mother">{isHi ? "माता (Mother)" : "Mother"}</option>
                  <option value="Brother / Sister">{isHi ? "भाई / बहन" : "Brother / Sister"}</option>
                  <option value="Uncle / Guardian">{isHi ? "चाचा / अभिभावक" : "Uncle / Guardian"}</option>
                </select>
              </div>
            </div>

            <fieldset className="space-y-2 text-xs text-ink-muted">
              <legend className="mb-2 leading-relaxed">
                Everyone you add can <strong className="text-maroon-deep">see</strong> your biodata, photos, matches, interests and saved kundlis, and can report a profile. Tick what else they may do:
              </legend>
              <label className="flex items-start gap-2"><input type="checkbox" checked={canShortlist} onChange={(e) => setCanShortlist(e.target.checked)} className="accent-maroon mt-0.5" /> Shortlist and pass on profiles</label>
              <label className="flex items-start gap-2"><input type="checkbox" checked={canRespond} onChange={(e) => setCanRespond(e.target.checked)} className="accent-maroon mt-0.5" /> Send and answer interests</label>
              <label className="flex items-start gap-2"><input type="checkbox" checked={canChat} onChange={(e) => setCanChat(e.target.checked)} className="accent-maroon mt-0.5" /> Read and send messages (shown as from your family)</label>
              <label className="flex items-start gap-2"><input type="checkbox" checked={canEdit} onChange={(e) => setCanEdit(e.target.checked)} className="accent-maroon mt-0.5" /> Edit your biodata and partner preferences</label>
              <p className="pt-1 leading-relaxed">
                Only you can change photos, privacy or pause your profile, pay, block, download your data, delete the account or invite family. To change these ticks later, add the same number again.
              </p>
            </fieldset>

            {err && <div className="text-xs text-rose-800 bg-rose-50 p-3 rounded-xl">{err}</div>}
            {msg && <div className="text-xs text-emerald-800 bg-emerald-50 p-3 rounded-xl">{msg}</div>}

            <button type="submit" className="min-h-[44px] w-full rounded-xl bg-maroon-deep text-ivory font-bold text-xs">
              Grant Family Access →
            </button>
          </form>

          <div className="space-y-5">
            <div className="bg-cream border border-gold/40 rounded-3xl p-6 space-y-3 shadow-card">
              <h2 className="font-serif text-xl font-bold text-maroon-deep">Linked Delegates ({delegates.length})</h2>
              {delegates.length === 0 ? (
                <p className="text-xs text-ink-muted">No parents or guardians linked yet.</p>
              ) : (
                <div className="divide-y divide-maroon/10 text-xs">
                  {delegates.map((d) => (
                    <div key={d.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <strong className="text-maroon-deep">{d.relationship}</strong> ({d.maskedMobile})
                        <div className="text-ink-muted">
                          {[d.permissions.canShortlist && "Shortlist", d.permissions.canRespondInterest && "Interests", d.permissions.canChat && "Chat", d.permissions.canEditProfile && "Edit biodata"]
                            .filter(Boolean)
                            .join(" · ") || "View only"}
                        </div>
                      </div>
                      <button type="button" onClick={() => setRevokeTarget(d)} aria-label="Revoke delegate" className="p-2 text-rose-700 hover:bg-rose-50 rounded-lg">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {managing.length > 0 && (
              <div className="bg-cream border border-gold/40 rounded-3xl p-6 space-y-3 shadow-card">
                <h2 className="font-serif text-xl font-bold text-maroon-deep flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-700" /> Profiles You Co-Manage
                </h2>
                <div className="space-y-2 text-xs">
                  {managing.map((m) => (
                    <div key={m.primaryUserId} className="p-3 rounded-2xl bg-white border border-maroon/12 flex items-center justify-between gap-2">
                      <div>
                        <strong className="text-maroon-deep">{m.displayName}</strong> · Role: {m.relationship}
                      </div>
                      {actingId === m.primaryUserId ? (
                        <button type="button" onClick={() => switchAccount(null)} className="px-3.5 py-1.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                          Active (Switch Back)
                        </button>
                      ) : (
                        <button type="button" onClick={() => switchAccount(m.primaryUserId)} className="px-3.5 py-1.5 rounded-full bg-maroon-deep text-ivory font-bold">
                          Manage Profile →
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title={`Revoke ${revokeTarget?.relationship ?? "delegate"} access?`}
        description="They will no longer be able to view shortlists or respond on your behalf until invited again."
        confirmLabel="Revoke Access"
        tone="danger"
        onCancel={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) void revoke(revokeTarget.id);
        }}
      />
    </div>
  );
}
