"use client";

import { peekPortal, rememberPortal } from "@/lib/portal-cache";
import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCheck, Send, ShieldAlert, MessageCircle } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { useLanguage } from "@/components/LanguageContext";
import { EXTRA_UI_DICT } from "@/lib/i18n-extended";

interface ThreadItem {
  id: string;
  peerId: string;
  peerName: string;
  peerCity: string;
  unreadCount?: number;
  lastMessageAt: string;
}

interface ChatMsg {
  id: string;
  isMine: boolean;
  actingDelegate: boolean;
  body: string;
  readAt?: string | null;
  createdAt: string;
}

function fmtMsgTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function ChatInner() {
  const sp = useSearchParams();
  const { toast } = useToast();
  const { lang } = useLanguage();
  const pt = EXTRA_UI_DICT[lang].portal;
  const isHi = lang === "hi";
  const threadParam = sp.get("threadId");
  const peerParam = sp.get("peerId");

  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(threadParam);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const [loadErr, setLoadErr] = useState("");
  const [mobileShowThread, setMobileShowThread] = useState(Boolean(threadParam || peerParam));
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false);
  const [unauth, setUnauth] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const activeIdRef = useRef<string | null>(activeId);
  activeIdRef.current = activeId;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  // Only the newest request may update the screen, so a slow reply for one chat cannot replace another.
  const latestLoad = useRef(0);

  const markThreadRead = useCallback(async (threadId: string) => {
    try {
      const res = await fetch("/api/app/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId }),
      });
      if (res.ok) {
        setThreads((prev) => {
          const next = prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t));
          const total = next.reduce((s, item) => s + (item.unreadCount ?? 0), 0);
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("justshadi:chat-unread", { detail: total }));
          }
          return next;
        });
      }
    } catch {}
  }, []);

  const loadChat = useCallback(async (tid?: string | null, pid?: string | null) => {
    const qs = new URLSearchParams();
    if (tid) qs.set("threadId", tid);
    if (pid) qs.set("peerId", pid);
    const ticket = ++latestLoad.current;
    const url = qs.toString() ? `/api/app/chat?${qs.toString()}` : "/api/app/chat";
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        threads?: ThreadItem[];
        messages?: ChatMsg[];
        activeThreadId?: string | null;
        totalUnreadCount?: number;
      };
      if (ticket !== latestLoad.current) return;
      if (!res.ok || !j.ok) {
        setLoadErr(j.error ?? "Unable to open Safe Chat right now.");
        setLoaded(true);
        return;
      }
      setLoadErr("");
      rememberPortal("chat:last", j);
      const list = j.threads ?? [];
      setThreads(list);
      setLoaded(true);
      setMessages(j.messages ?? []);
      const resolvedId = j.activeThreadId ?? null;
      if (resolvedId) setActiveId(resolvedId);
      if (typeof window !== "undefined" && typeof j.totalUnreadCount === "number") {
        window.dispatchEvent(new CustomEvent("justshadi:chat-unread", { detail: j.totalUnreadCount }));
      }
      const hasUnread = Boolean(
        resolvedId &&
          (list.find((t) => t.id === resolvedId)?.unreadCount ||
            (j.messages ?? []).some((m) => !m.isMine && !m.readAt))
      );
      if (resolvedId && hasUnread) {
        void markThreadRead(resolvedId);
      }
    } catch {
      if (ticket !== latestLoad.current) return;
      setLoadErr("Network issue refreshing messages — retrying shortly.");
    }
  }, [markThreadRead]);

  useEffect(() => {
    setDraft("");
    const seen = peekPortal<{ threads?: ThreadItem[]; messages?: ChatMsg[]; activeThreadId?: string | null }>("chat:last");
    if (seen && !threadParam && !peerParam && !activeIdRef.current) {
      setThreads(seen.threads ?? []);
      setMessages(seen.messages ?? []);
      if (seen.activeThreadId) setActiveId(seen.activeThreadId);
      setLoaded(true);
    }
    void loadChat(threadParam, peerParam);
    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        const cur = activeIdRef.current ?? threadParam;
        void loadChat(cur, !cur ? peerParam : null);
      }
    };
    const id = setInterval(tick, 6000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [threadParam, peerParam, loadChat]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, activeId]);

  async function sendMsg(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    const targetThreadId = activeId;
    const targetPeerParam = peerParam;
    setErr("");
    setSending(true);
    try {
      const res = await fetch("/api/app/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId: targetThreadId ?? undefined,
          peerId: !targetThreadId ? targetPeerParam ?? undefined : undefined,
          message: draft,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; threadId?: string };
      if (!res.ok) {
        if (activeIdRef.current === targetThreadId) {
          const msg = j.error ?? "Unable to send message.";
          setErr(msg);
          toast.error(msg);
        }
        return;
      }
      // On a first message the refresh may already have picked up the new thread; that is still this chat.
      if (activeIdRef.current === targetThreadId || (j.threadId && activeIdRef.current === j.threadId)) {
        setDraft("");
        await loadChat(j.threadId ?? targetThreadId, targetPeerParam);
      }
    } catch {
      if (activeIdRef.current === targetThreadId) {
        const msg = "Network error sending message.";
        setErr(msg);
        toast.error(msg);
      }
    } finally {
      setSending(false);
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

        <div className="grid grid-cols-1 md:grid-cols-12 gap-0 bg-cream border border-gold/40 rounded-3xl overflow-hidden shadow-card min-h-[540px]">
          <aside className={`${mobileShowThread && threads.length > 0 ? "hidden md:block" : "block"} md:col-span-4 border-b md:border-b-0 md:border-r border-maroon/10 p-4 space-y-2 bg-ivory/60`}>
            <h1 className="font-serif text-2xl font-bold text-maroon-deep px-2 pb-2 border-b border-maroon/10">
              {pt.chatHeading}
            </h1>
            {threads.length === 0 ? (
              <p className="text-xs text-ink-muted p-2">
                {isHi ? (
                  <>स्वीकृत रिश्तों के साथ निजी चैट यहाँ खुलती है। <Link href="/app/interests" className="underline font-bold">रुचियाँ</Link> या <Link href="/app/swipe" className="underline font-bold">स्वाइप</Link> देखें।</>
                ) : (
                  <>Accepted matches unlock private 1-to-1 conversations here. Visit <Link href="/app/interests" className="underline font-bold">Interests</Link> or <Link href="/app/swipe" className="underline font-bold">Swipe</Link>.</>
                )}
              </p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    // A half-typed message belongs to the chat it was typed in.
                    if (t.id !== activeId) {
                      setDraft("");
                      setMessages([]);
                    }
                    setActiveId(t.id);
                    setMobileShowThread(true);
                    void loadChat(t.id);
                  }}
                  className={`w-full text-left p-3 rounded-2xl transition-colors text-xs flex items-center justify-between gap-2 ${
                    activeId === t.id ? "bg-maroon-deep text-ivory" : "hover:bg-white text-ink"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{t.peerName}</div>
                    <div className="opacity-75 truncate">{t.peerCity || "Verified Match"}</div>
                  </div>
                  {(t.unreadCount ?? 0) > 0 && (
                    <span className="shrink-0 min-w-[22px] h-[22px] px-1.5 rounded-full bg-gold text-maroon-deep text-[11px] font-extrabold inline-flex items-center justify-center tabular-nums">
                      {t.unreadCount}
                    </span>
                  )}
                </button>
              ))
            )}
          </aside>

          <section className={`${!mobileShowThread && threads.length > 0 ? "hidden md:flex" : "flex"} md:col-span-8 flex-col justify-between`}>
            {loadErr && (
              <div role="alert" className="m-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
                {loadErr}
              </div>
            )}
            {loaded && threads.length === 0 && (!peerParam || loadErr) ? (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState
                  framed={false}
                  icon={<MessageCircle className="w-7 h-7" />}
                  title={pt.chatEmptyTitle}
                  body={pt.chatEmptyBody}
                  steps={
                    isHi
                      ? ["पसंदीदा प्रोफ़ाइल चुनें", "रुचि प्रस्ताव भेजें", "स्वीकृति मिलने पर संवाद शुरू करें"]
                      : ["Find a profile you like", "Send an interest", "Chat once it is accepted"]
                  }
                  primary={{ href: "/app/swipe", label: isHi ? "रिश्ते खोजें" : "Discover matches" }}
                  secondary={{ href: "/app/interests", label: isHi ? "अपने प्रस्ताव देखें" : "See your requests" }}
                />
              </div>
            ) : (
              <>
            <div className="p-4 border-b border-maroon/10 flex items-center justify-between gap-3 bg-white/70">
              <div className="flex items-center gap-2 text-sm font-bold text-maroon-deep">
                {threads.length > 0 && (
                  <button
                    type="button"
                    aria-label="Back to conversation list"
                    onClick={() => setMobileShowThread(false)}
                    className="md:hidden p-1.5 rounded-lg border border-maroon/15 text-maroon-deep"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <MessageCircle className="w-4 h-4 text-gold-dark shrink-0" />
                <span>
                  {activeThread
                    ? activeThread.peerName
                    : peerParam
                      ? isHi
                        ? "नया संवाद शुरू करें"
                        : "Start New Conversation"
                      : isHi
                        ? "कोई स्वीकृत रिश्ता चुनें"
                        : "Select an Accepted Match"}
                </span>
              </div>
              {activeThread && (
                <button
                  type="button"
                  onClick={() => setConfirmBlockOpen(true)}
                  className="px-3 py-1.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> {pt.blockReport}
                </button>
              )}
            </div>

            <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px]">
              {messages.length === 0 && activeThread && (
                <p className="text-center text-xs text-ink-muted py-10">
                  Both families accepted! Send a warm, respectful greeting to begin.
                </p>
              )}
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
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    <div className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${m.isMine ? "text-ivory/70" : "text-ink-muted"}`}>
                      <span className="tabular-nums">{fmtMsgTime(m.createdAt)}</span>
                      {m.isMine && m.readAt && <CheckCheck className="w-3 h-3 text-gold-soft" aria-label="Read" />}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendMsg} className="p-4 border-t border-maroon/10 bg-white/70 space-y-2">
              {err && <div className="text-xs text-rose-700 font-semibold">{err}</div>}
              <div className="flex gap-2">
                <input aria-label={isHi ? "संदेश लिखें" : "Write a respectful message"}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={Boolean(loadErr) || (!activeThread && !peerParam)}
                  placeholder={isHi ? "सम्मानपूर्वक संदेश लिखें..." : "Write a respectful message..."}
                  className="flex-1 min-h-[44px] px-4 rounded-full border border-maroon/20 bg-white text-sm disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim() || Boolean(loadErr) || (!activeThread && !peerParam)}
                  className="min-h-[44px] px-5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-55"
                >
                  <Send className="w-4 h-4" /> {sending ? (isHi ? "भेज रहे हैं..." : "Sending...") : pt.chatSend}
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
