"use client";

import { peekPortal, rememberPortal } from "@/lib/portal-cache";
import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { useSearchParams } from "next/navigation";
import { Send, ShieldAlert, MessageCircle } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";

interface ThreadItem {
  id: string;
  peerId: string;
  peerName: string;
  peerCity: string;
  lastMessageAt: string;
}

interface ChatMsg {
  id: string;
  isMine: boolean;
  actingDelegate: boolean;
  body: string;
  createdAt: string;
}

function ChatInner() {
  const sp = useSearchParams();
  const { toast } = useToast();
  const threadParam = sp.get("threadId");
  const peerParam = sp.get("peerId");

  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(threadParam);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false);
  const [unauth, setUnauth] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const loadChat = useCallback(async (tid?: string | null, pid?: string | null) => {
    const qs = new URLSearchParams();
    if (tid) qs.set("threadId", tid);
    if (pid) qs.set("peerId", pid);
    const url = qs.toString() ? `/api/app/chat?${qs.toString()}` : "/api/app/chat";
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const j = (await res.json()) as {
        ok: boolean;
        threads?: ThreadItem[];
        messages?: ChatMsg[];
        activeThreadId?: string | null;
      };
      if (j.ok) {
        rememberPortal("chat:last", j);
        setThreads(j.threads ?? []);
        setLoaded(true);
        setMessages(j.messages ?? []);
        if (j.activeThreadId) setActiveId(j.activeThreadId);
      }
    } catch {}
  }, []);

  useEffect(() => {
    // Opening a particular conversation waits for that one; otherwise show what was on screen last time.
    const seen = peekPortal<{ threads?: ThreadItem[]; messages?: ChatMsg[]; activeThreadId?: string | null }>("chat:last");
    if (seen && !threadParam && !peerParam && !activeId) {
      setThreads(seen.threads ?? []);
      setMessages(seen.messages ?? []);
      if (seen.activeThreadId) setActiveId(seen.activeThreadId);
      setLoaded(true);
    }
    void loadChat(threadParam, peerParam);
    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void loadChat(activeId ?? threadParam, !activeId ? peerParam : null);
      }
    };
    const id = setInterval(tick, 6000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [threadParam, peerParam, activeId, loadChat]);

  async function sendMsg(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setErr("");
    try {
      const res = await fetch("/api/app/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId: activeId ?? undefined,
          peerId: !activeId ? peerParam ?? undefined : undefined,
          message: draft,
        }),
      });
      const j = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        const msg = j.error ?? "Unable to send message.";
        setErr(msg);
        toast.error(msg);
        return;
      }
      setDraft("");
      void loadChat(activeId, peerParam);
    } catch {
      const msg = "Network error sending message.";
      setErr(msg);
      toast.error(msg);
    }
  }

  async function blockCurrent() {
    const active = threads.find((t) => t.id === activeId);
    if (!active) return;
    try {
      const res = await fetch("/api/app/safety", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "block_and_report", targetId: active.peerId, reason: "Reported inside chat" }),
      });
      if (res.ok) toast.success("Member blocked and escalated to our Rohini safety desk.");
      else toast.error("Could not block member.");
      setConfirmBlockOpen(false);
      setActiveId(null);
      void loadChat(null, null);
    } catch {
      toast.error("Network error blocking member.");
    }
  }

  if (unauth) {
    return (
      <div className="py-16 text-center">
        <Link href="/login" className="px-6 py-3 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
          Sign In to Open Safe Chat →
        </Link>
      </div>
    );
  }

  const activeThread = threads.find((t) => t.id === activeId);

  return (
    <div className="pb-10 bg-ivory min-h-[84vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-5">

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-cream border border-gold/40 rounded-3xl overflow-hidden shadow-card min-h-[540px]">
          <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-maroon/10 p-4 space-y-2 bg-ivory/60">
            <h1 className="font-serif text-2xl font-bold text-maroon-deep px-2 pb-2 border-b border-maroon/10">
              Safe Conversations
            </h1>
            {threads.length === 0 ? (
              <p className="text-xs text-ink-muted p-2">
                Accepted matches unlock private 1-to-1 conversations here. Visit <Link href="/app/interests" className="underline font-bold">Interests</Link> or <Link href="/app/swipe" className="underline font-bold">Swipe</Link>.
              </p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveId(t.id);
                    loadChat(t.id);
                  }}
                  className={`w-full text-left p-3 rounded-2xl transition-colors text-xs ${
                    activeId === t.id ? "bg-maroon-deep text-ivory" : "hover:bg-white text-ink"
                  }`}
                >
                  <div className="font-bold text-sm">{t.peerName}</div>
                  <div className="opacity-75">{t.peerCity || "Verified Match"}</div>
                </button>
              ))
            )}
          </aside>

          <section className="md:col-span-8 flex flex-col justify-between">
            {loaded && threads.length === 0 && !peerParam ? (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState
                  framed={false}
                  icon={<MessageCircle className="w-7 h-7" />}
                  title="Chat opens after a yes"
                  body="Private messaging starts once an interest is accepted, so nobody can message you out of the blue."
                  steps={["Find a profile you like", "Send an interest", "Chat once it is accepted"]}
                  primary={{ href: "/app/swipe", label: "Discover matches" }}
                  secondary={{ href: "/app/interests", label: "See your requests" }}
                />
              </div>
            ) : (
              <>
            <div className="p-4 border-b border-maroon/10 flex items-center justify-between gap-3 bg-white/70">
              <div className="flex items-center gap-2 text-sm font-bold text-maroon-deep">
                <MessageCircle className="w-4 h-4 text-gold-dark" />
                {activeThread ? activeThread.peerName : peerParam ? "Start New Conversation" : "Select an Accepted Match"}
              </div>
              {activeThread && (
                <button
                  type="button"
                  onClick={() => setConfirmBlockOpen(true)}
                  className="px-3 py-1.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Block &amp; Report
                </button>
              )}
            </div>

            <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px]">
              {messages.map((m) => (
                <div key={m.id} className={`flex flex-col ${m.isMine ? "items-end" : "items-start"}`}>
                  <div
                    className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm ${
                      m.isMine ? "bg-maroon-deep text-ivory rounded-br-sm" : "bg-white border border-maroon/15 text-ink rounded-bl-sm"
                    }`}
                  >
                    {m.actingDelegate && (
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gold-soft mb-1">
                        Sent via Family Mode Parent Delegate
                      </div>
                    )}
                    <p>{m.body}</p>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={sendMsg} className="p-4 border-t border-maroon/10 bg-white/70 space-y-2">
              {err && <div className="text-xs text-rose-700 font-semibold">{err}</div>}
              <div className="flex gap-2">
                <input aria-label="Write a respectful message"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a respectful message..."
                  className="flex-1 min-h-[44px] px-4 rounded-full border border-maroon/20 bg-white text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" /> Send
                </button>
              </div>
            </form>
              </>
            )}
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={confirmBlockOpen}
        title={`Block & report ${activeThread?.peerName ?? "this member"}?`}
        description="This immediately hides the conversation and escalates the interaction to the Rohini safety moderation desk."
        confirmLabel="Block & Report"
        tone="danger"
        onCancel={() => setConfirmBlockOpen(false)}
        onConfirm={blockCurrent}
      />
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="pb-10 bg-ivory min-h-[84vh]" aria-busy="true" aria-label="Loading conversations">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-5">
            <div className="h-[58px] rounded-2xl bg-cream border border-gold/35 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-cream border border-gold/40 rounded-3xl overflow-hidden shadow-card min-h-[540px]">
              <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-maroon/10 p-4 space-y-3 bg-ivory/60">
                <div className="h-7 w-44 rounded-lg bg-maroon/10 animate-pulse" />
                <div className="h-14 rounded-2xl bg-cream border border-maroon/10 animate-pulse" />
                <div className="h-14 rounded-2xl bg-cream border border-maroon/10 animate-pulse" />
              </div>
              <div className="md:col-span-8 p-6 flex flex-col justify-between">
                <div className="h-5 w-48 rounded-lg bg-maroon/10 animate-pulse" />
                <div className="h-11 rounded-full bg-white border border-maroon/15 animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      }
    >
      <ChatInner />
    </Suspense>
  );
}
