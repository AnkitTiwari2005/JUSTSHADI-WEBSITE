"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Briefcase } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

export function CareersApplyClient({
  jobs,
}: {
  jobs: { id: string; sortOrder: number; title: string; locationType: string; description: string }[];
}) {
  const { toast } = useToast();
  const [selectedJobId, setSelectedJobId] = useState(jobs[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [okMsg, setOkMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  if (jobs.length === 0) {
    return (
      <div className="bg-cream border border-gold/40 rounded-3xl p-8 text-center space-y-3 shadow-card max-w-2xl">
        <Briefcase className="w-8 h-8 text-gold-dark mx-auto" />
        <h2 className="font-serif text-2xl font-bold text-maroon-deep">No Active Openings Published Today</h2>
        <p className="text-sm text-ink-muted">
          We periodically hire Relationship Managers, Kundli Scholars, and Engineers for our Rohini desk. You may share an introductory note via Contact Us or check back soon.
        </p>
        <Link href="/contact" className="inline-flex min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold items-center">
          Contact Our Rohini Office →
        </Link>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    setOkMsg("");
    setErrMsg("");
    try {
      const res = await fetch("/api/careers/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: fd.get("jobId"),
          applicantName: fd.get("applicantName"),
          mobile: fd.get("mobile"),
          email: fd.get("email"),
          note: fd.get("note"),
          website: "",
        }),
      });
      const j = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        const m = j.error ?? "Please verify application fields.";
        setErrMsg(m);
        toast.error(m);
      } else {
        const m = j.message ?? "Application received!";
        setOkMsg(m);
        toast.success(m);
        form.reset();
      }
    } catch {
      const m = "Network error submitting job application.";
      setErrMsg(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {jobs.map((job, idx) => (
          <div key={job.id} className="bg-cream border border-maroon/12 rounded-3xl p-6 shadow-card flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-gold-dark flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5" /> {String(idx + 1).padStart(2, "0")} · Open Role
              </div>
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">{job.title}</h2>
              <div className="text-xs font-semibold text-ink-muted">{job.locationType}</div>
              <p className="text-xs text-ink-muted leading-relaxed">{job.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedJobId(job.id)}
              className="min-h-[40px] px-4 rounded-full bg-maroon-deep text-ivory text-xs font-bold self-start"
            >
              Select to Apply ↓
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={onSubmit} className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 shadow-card space-y-4 text-sm max-w-3xl">
        <h3 className="font-serif text-2xl font-bold text-maroon-deep">Apply Directly (Synced to Studio HR Inbox)</h3>
        <div>
          <label className="block text-xs font-bold uppercase mb-1">Role *</label>
          <select aria-label="Role" name="jobId" value={selectedJobId} onChange={(e) => setSelectedJobId(e.target.value)} required className="w-full min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white">
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>{j.title}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <input aria-label="Full Name" name="applicantName" required placeholder="Full Name *" className="min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white" />
          <input aria-label="10-digit Mobile" name="mobile" required type="tel" placeholder="10-digit Mobile *" className="min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white" />
          <input aria-label="Email Address" name="email" required type="email" placeholder="Email Address *" className="min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white" />
        </div>
        <textarea aria-label="Relevant matchmaking, customer advisory, or engineering experience (plus LinkedIn/portfolio link)" name="note" rows={3} placeholder="Relevant matchmaking, customer advisory, or engineering experience (plus LinkedIn/portfolio link)..." className="w-full p-3.5 rounded-xl border border-maroon/20 bg-white" />
        {errMsg && <div className="p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold">{errMsg}</div>}
        {okMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {okMsg}
          </div>
        )}
        <button disabled={busy} type="submit" className="min-h-[46px] px-7 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
          {busy ? "Submitting..." : "Submit Application →"}
        </button>
      </form>
    </div>
  );
}
