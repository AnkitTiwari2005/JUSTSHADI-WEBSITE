"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, RefreshCw, Search } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { StudioTableSkeleton } from "./StudioSkeletons";
import { formatIstDateTime } from "./studioTypes";

type AuditRow = {
  id: string;
  action: string;
  targetTable: string;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actorCode: string | null;
  actorRole: string | null;
  actorEmail: string | null;
};

type AuditResponse = { ok: boolean; error?: string; rows?: AuditRow[]; total?: number; page?: number; pageSize?: number };

const PAGE_SIZE = 50;

/** Super Admin only. Read-only, filterable trail of every staff action, with a CSV export for compliance requests. */
export function StudioAuditTab() {
  const { toast } = useToast();
  const [action, setAction] = useState("");
  const [actor, setActor] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<AuditResponse | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const query = useCallback(
    (extra: Record<string, string> = {}) => {
      const sp = new URLSearchParams();
      if (action.trim()) sp.set("action", action.trim());
      if (actor.trim()) sp.set("actor", actor.trim());
      if (from) sp.set("from", from);
      if (to) sp.set("to", to);
      for (const [k, v] of Object.entries(extra)) sp.set(k, v);
      return sp.toString();
    },
    [action, actor, from, to]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/studio/audit?${query({ page: String(page) })}`, { cache: "no-store" });
      const j = (await res.json().catch(() => null)) as AuditResponse | null;
      if (!res.ok || !j?.ok) {
        setError(j?.error ?? "The audit trail could not be loaded.");
        setData(null);
      } else {
        setData(j);
      }
    } catch {
      setError("Network problem: the audit trail could not be loaded.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page, query]);

  useEffect(() => {
    void load();
    // Filters are applied with the Search button; only the page number reloads automatically.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (page !== 1) setPage(1);
    else void load();
  };

  const input = "w-full rounded-xl border border-maroon/20 bg-ivory px-3 py-2 text-xs";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl font-bold text-maroon-deep">Audit Trail</h1>
        <p className="text-xs text-[#5A444B] mt-1">
          Every staff action that changes data is recorded here and cannot be edited or deleted from the portal.
        </p>
      </div>

      <form onSubmit={onSearch} className="bg-cream border border-maroon/15 rounded-2xl p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_minmax(130px,auto)_minmax(130px,auto)_auto] items-end">
        <label className="text-[11px] font-semibold text-[#4E3B41]">
          Action contains
          <input value={action} onChange={(e) => setAction(e.target.value)} placeholder="e.g. SUSPEND" className={input} maxLength={80} />
        </label>
        <label className="text-[11px] font-semibold text-[#4E3B41]">
          Staff member (code or e-mail)
          <input value={actor} onChange={(e) => setActor(e.target.value)} placeholder="JS-STF-…" className={input} maxLength={80} />
        </label>
        <label className="text-[11px] font-semibold text-[#4E3B41]">
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={input} />
        </label>
        <label className="text-[11px] font-semibold text-[#4E3B41]">
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={input} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-maroon-deep text-ivory text-xs font-semibold">
            <Search className="w-3.5 h-3.5" /> Search
          </button>
          {(action || actor || from || to) && (
            <button
              type="button"
              onClick={() => {
                setAction("");
                setActor("");
                setFrom("");
                setTo("");
                if (page !== 1) setPage(1);
                else setTimeout(() => void load(), 0);
              }}
              className="px-3 py-2 rounded-full border border-maroon/20 bg-ivory text-maroon-deep text-xs font-semibold"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh"
            className="inline-flex items-center px-3 py-2 rounded-full border border-maroon/25 text-maroon-deep text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <a
            href={`/api/studio/audit?${query({ format: "csv" })}`}
            onClick={() => toast.info("Preparing the CSV export (up to 50,000 rows).")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-maroon/25 text-maroon-deep text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </a>
        </div>
      </form>

      {loading ? (
        <StudioTableSkeleton />
      ) : error ? (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-900 rounded-2xl p-4 text-sm flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="px-3 py-1.5 rounded-full bg-red-800 text-white text-xs font-semibold">
            Try again
          </button>
        </div>
      ) : (
        <div className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-maroon/5 text-[#4E3B41]">
                <tr>
                  <th className="px-3 py-2 font-semibold">When (IST)</th>
                  <th className="px-3 py-2 font-semibold">Who</th>
                  <th className="px-3 py-2 font-semibold">Action</th>
                  <th className="px-3 py-2 font-semibold">Target</th>
                  <th className="px-3 py-2 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {(data?.rows ?? []).map((r) => (
                  <tr key={r.id} className="border-t border-maroon/10 align-top">
                    <td className="px-3 py-2 whitespace-nowrap">{formatIstDateTime(r.createdAt)}</td>
                    <td className="px-3 py-2">
                      {r.actorCode ?? "System"}
                      {r.actorRole ? <span className="ml-1 text-[10px] text-[#8A6D3B]">{r.actorRole}</span> : null}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">{r.action}</td>
                    <td className="px-3 py-2 font-mono text-[11px] break-all">
                      {r.targetTable}
                      {r.targetId ? ` · ${r.targetId.slice(0, 13)}${r.targetId.length > 13 ? "…" : ""}` : ""}
                    </td>
                    <td className="px-3 py-2">
                      {r.metadata && Object.keys(r.metadata).length ? (
                        <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} className="underline text-maroon-deep">
                          {open === r.id ? "Hide" : "View"}
                        </button>
                      ) : (
                        <span className="text-[#8A7A7F]">—</span>
                      )}
                      {open === r.id && (
                        <pre className="mt-1 max-w-[28rem] whitespace-pre-wrap break-words rounded-lg bg-ivory border border-maroon/10 p-2 text-[10px]">
                          {JSON.stringify(r.metadata, null, 2)}
                        </pre>
                      )}
                    </td>
                  </tr>
                ))}
                {(data?.rows ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-[#5A444B]">
                      No audit entries match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-3 py-2 border-t border-maroon/10 text-[11px] text-[#4E3B41]">
            <span>
              {total.toLocaleString("en-IN")} entries · page {page} of {pages}
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-full border border-maroon/25 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded-full border border-maroon/25 disabled:opacity-40"
              >
                Next
              </button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
