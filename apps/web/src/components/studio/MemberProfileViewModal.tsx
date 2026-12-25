"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Briefcase,
  Check,
  Compass,
  Copy,
  Download,
  Edit3,
  Heart,
  Mail,
  MapPin,
  Phone,
  Printer,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import { computeAgeFromDob } from "@justshadi/shared";
import { useToast } from "@/components/ToastProvider";
import { formatIstDateTime, type StudioMemberDetailResponse } from "./studioTypes";

interface MemberProfileViewModalProps {
  memberId: string | null;
  onClose: () => void;
  onEditInInspector: (memberId: string) => void;
}

function fmtHeight(cm: number | null | undefined): string {
  if (!cm || cm <= 0) return "—";
  const totalIn = Math.round(cm / 2.54);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  return `${ft}'${inch}" (${cm} cm)`;
}

function fmtLabel(raw: string | null | undefined): string {
  if (!raw) return "—";
  return raw.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function initialsOf(firstName: string, lastName: string): string {
  return `${firstName?.trim().charAt(0) ?? ""}${lastName?.trim().charAt(0) ?? ""}`.toUpperCase() || "JS";
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeFileSlug(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "profile";
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  const clean = value?.trim();
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 border-b border-maroon/8 last:border-b-0 text-xs">
      <span className="text-[#5A444B] shrink-0">{label}</span>
      <span className="font-semibold text-maroon-deep text-right break-words">
        {clean && clean !== "—" ? clean : "—"}
      </span>
    </div>
  );
}

export function MemberProfileViewModal({
  memberId,
  onClose,
  onEditInInspector,
}: MemberProfileViewModalProps) {
  const { toast } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<StudioMemberDetailResponse | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const loadDetail = useCallback(async (id: string) => {
    setLoading(true);
    setActivePhotoIdx(0);
    setBrokenUrls({});
    setCopied(false);
    try {
      const res = await fetch(`/api/studio/members/${id}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as StudioMemberDetailResponse;
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Unable to load member profile.");
        setDetail(null);
        return;
      }
      setDetail(data);
    } catch {
      toast.error("Network error loading profile.");
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (memberId) {
      if (!el.open && typeof el.showModal === "function") el.showModal();
      void loadDetail(memberId);
    } else {
      if (el.open) el.close();
      setDetail(null);
      setLightboxUrl(null);
    }
  }, [memberId, loadDetail]);

  const photos = useMemo(
    () => (detail?.media ?? []).filter((m) => m.mediaType === "PHOTO"),
    [detail?.media]
  );

  const activePhoto = photos[activePhotoIdx] ?? photos[0] ?? null;
  const activePhotoOk = Boolean(activePhoto && !brokenUrls[activePhoto.previewUrl]);
  const p = detail?.profile ?? null;
  const age = p?.dob ? computeAgeFromDob(p.dob) : null;
  const fullName = p ? `${p.firstName} ${p.lastName}`.trim() : detail?.user.memberCode ?? "Member Profile";

  const copyWhatsAppSummary = async () => {
    if (!detail || !p) return;
    const lines = [
      `*JustShadi Verified Profile · ${detail.user.memberCode}*`,
      `${p.gender === "bride" ? "Bride" : "Groom"}${age ? ` · ${age} yrs` : ""}${p.heightCm ? ` · ${fmtHeight(p.heightCm)}` : ""}`,
      `Community: ${fmtLabel(p.communitySlug)}${p.ownGotra ? ` (Gotra: ${p.ownGotra})` : ""}`,
      `City: ${fmtLabel(p.citySlug)}${p.nativeCity ? ` (Native: ${p.nativeCity})` : ""}`,
      p.educationDetail ? `Education: ${p.educationDetail}${p.college ? ` (${p.college})` : ""}` : "",
      p.occupationTitle ? `Career: ${p.occupationTitle}${p.incomeBracketPersonal ? ` · ${p.incomeBracketPersonal}` : ""}` : "",
      p.manglikStatus ? `Manglik: ${fmtLabel(p.manglikStatus)}` : "",
      p.diet ? `Diet: ${fmtLabel(p.diet)}` : "",
      `Contact via JustShadi Rohini Desk: 011-41424098`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      toast.success("Privacy-safe WhatsApp summary copied.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy summary.");
    }
  };

  const downloadBiodata = async () => {
    if (!detail || !p || downloading) return;
    setDownloading(true);
    try {
      let photoDataUrl: string | null = null;
      if (activePhotoOk && activePhoto) {
        try {
          const resp = await fetch(activePhoto.previewUrl, { cache: "no-store" });
          if (resp.ok) {
            const blob = await resp.blob();
            const rawDataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(String(reader.result ?? ""));
              reader.onerror = () => reject(new Error("read failed"));
              reader.readAsDataURL(blob);
            });
            photoDataUrl = rawDataUrl.startsWith("data:image/") ? rawDataUrl : null;
          }
        } catch {
          photoDataUrl = null;
        }
      }

      const row = (label: string, val: string | null | undefined) => {
        const clean = (val ?? "").trim();
        return `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(clean && clean !== "—" ? clean : "—")}</td></tr>`;
      };
      const photoHtml = photoDataUrl
        ? `<img src="${photoDataUrl}" alt="${escapeHtml(fullName)}" class="portrait"/>`
        : `<div class="monogram">${escapeHtml(initialsOf(p.firstName, p.lastName))}</div>`;

      const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(fullName)} — JustShadi Biodata (${escapeHtml(detail.user.memberCode)})</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; padding: 24px; background: #FAF6EF; color: #261419; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; line-height: 1.45; }
  .sheet { max-width: 820px; margin: 0 auto; background: #FFFDF9; border: 2px solid #C8963E; border-radius: 18px; overflow: hidden; box-shadow: 0 12px 32px rgba(45,8,18,0.12); }
  .bar { padding: 12px 24px; text-align: right; background: #FAF6EF; border-bottom: 1px solid #E5D6BC; }
  .bar button { background: #2D0812; color: #F3D283; border: none; padding: 8px 16px; border-radius: 999px; font-weight: 700; cursor: pointer; }
  .hero { display: flex; gap: 24px; align-items: center; padding: 26px; background: linear-gradient(135deg,#2D0812,#410F1D); color: #FAF6EF; }
  .portrait { width: 150px; height: 200px; object-fit: cover; object-position: top; border-radius: 14px; border: 2px solid #E2B45C; flex-shrink: 0; }
  .monogram { width: 150px; height: 200px; border-radius: 14px; border: 2px solid #E2B45C; background: #521526; color: #F3DDA6; display: flex; align-items: center; justify-content: center; font: 700 44px Georgia, serif; flex-shrink: 0; }
  .eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase; color: #E2B45C; margin: 0 0 6px; }
  h1 { font: 700 30px/1.15 Georgia, serif; margin: 0 0 8px; color: #fff; }
  .sub { font-size: 14px; color: #F3E5AB; margin: 0 0 10px; }
  .badges { display: flex; flex-wrap: wrap; gap: 6px; }
  .badge { font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.22); }
  .contact { margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.15); font-size: 12px; color: #FAF6EF; }
  .body { padding: 22px 26px; }
  .bio { background: #FAF6EF; border: 1px solid #E5D6BC; border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; font-size: 13px; white-space: pre-wrap; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .card { background: #FFFDF9; border: 1px solid #E5D6BC; border-radius: 12px; padding: 14px 16px; break-inside: avoid; }
  .card h2 { font: 700 15px Georgia, serif; color: #2D0812; margin: 0 0 8px; padding-bottom: 6px; border-bottom: 1px solid #EDE1CB; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { text-align: left; color: #5A444B; font-weight: 500; padding: 4px 8px 4px 0; width: 42%; vertical-align: top; }
  td { text-align: right; color: #2D0812; font-weight: 600; padding: 4px 0; vertical-align: top; word-break: break-word; }
  .footer { padding: 14px 26px; background: #FAF6EF; border-top: 1px solid #E5D6BC; display: flex; justify-content: space-between; font-size: 11px; color: #5A444B; }
  @media (max-width: 640px) { .hero { flex-direction: column; text-align: center; } .grid { grid-template-columns: 1fr; } }
  @media print { body { padding: 0; background: #fff; } .bar { display: none; } .sheet { box-shadow: none; border-radius: 0; max-width: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="bar"><button onclick="window.print()">Print / Save as PDF</button></div>
    <div class="hero">
      ${photoHtml}
      <div>
        <p class="eyebrow">JustShadi Family Biodata · ${escapeHtml(detail.user.memberCode)}</p>
        <h1>${escapeHtml(fullName)}</h1>
        <p class="sub">${escapeHtml(p.gender === "bride" ? "Bride" : "Groom")}${age ? ` · ${age} yrs` : ""}${p.heightCm ? ` · ${escapeHtml(fmtHeight(p.heightCm))}` : ""} · ${escapeHtml(fmtLabel(p.citySlug))}</p>
        <div class="badges">
          ${p.blueShieldVerified ? `<span class="badge">Blue-Shield ID Verified</span>` : ""}
          ${p.officeBiodataVerified ? `<span class="badge">Office Verified</span>` : ""}
          ${p.isElite ? `<span class="badge">Elite Advisory</span>` : ""}
          <span class="badge">${escapeHtml(fmtLabel(p.communitySlug))}</span>
        </div>
        <div class="contact">Phone: ${escapeHtml(detail.user.phoneE164)} &nbsp;·&nbsp; Email: ${escapeHtml(detail.user.email ?? "—")}</div>
      </div>
    </div>
    <div class="body">
      ${p.bioShort ? `<div class="bio">${escapeHtml(p.bioShort)}</div>` : ""}
      <div class="grid">
        <div class="card"><h2>Personal &amp; Lifestyle</h2><table>
          ${row("Date of Birth", p.dob)}
          ${row("Marital Status", fmtLabel(p.maritalStatus))}
          ${row("Height", fmtHeight(p.heightCm))}
          ${row("Weight", p.weightKg ? `${p.weightKg} kg` : "—")}
          ${row("Diet", fmtLabel(p.diet))}
          ${row("Complexion", p.complexion)}
          ${row("Blood Group", p.bloodGroup)}
          ${row("Mother Tongue", p.motherTongue)}
        </table></div>
        <div class="card"><h2>Heritage, Gotra &amp; Kundli</h2><table>
          ${row("Religion", fmtLabel(p.religion))}
          ${row("Community", fmtLabel(p.communitySlug))}
          ${row("Sub-Caste", p.subCaste)}
          ${row("Own / Maternal Gotra", `${p.ownGotra ?? "—"} / ${p.maternalGotra ?? "—"}`)}
          ${row("Grandmother Gotra", p.grandmotherGotra)}
          ${row("Birth Time / Place", `${p.birthTimeUnknown ? "Unknown" : p.birthTime ?? "—"} · ${p.birthPlace ?? "—"}`)}
          ${row("Rashi / Nakshatra", `${p.rashi ?? "—"} / ${p.nakshatra ?? "—"}${p.charan ? ` P${p.charan}` : ""}`)}
          ${row("Manglik Status", fmtLabel(p.manglikStatus))}
        </table></div>
        <div class="card"><h2>Education &amp; Career</h2><table>
          ${row("Education", p.educationDetail)}
          ${row("College / University", p.college)}
          ${row("Occupation", p.occupationTitle)}
          ${row("Employer / Business", p.employerName)}
          ${row("Personal Income", p.incomeBracketPersonal)}
          ${row("Family Income", p.incomeBracketFamily)}
        </table></div>
        <div class="card"><h2>Family Background</h2><table>
          ${row("Father's Occupation", p.fatherOccupation)}
          ${row("Mother's Occupation", p.motherOccupation)}
          ${row("Siblings", p.siblingsSummary)}
          ${row("Current City", fmtLabel(p.citySlug))}
          ${row("Native Place", p.nativeCity)}
          ${row("State / Region", fmtLabel(p.stateSlug))}
        </table></div>
      </div>
    </div>
    <div class="footer">
      <span>JustShadi · Bhagyodya Matrimonial &amp; Astrology Centre</span>
      <span>Office A7/14, Sector 15, Rohini, Delhi 110089 · 011-41424098</span>
    </div>
  </div>
</body>
</html>`;

      const fileBlob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(fileBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `JustShadi-${safeFileSlug(detail.user.memberCode)}-${safeFileSlug(fullName)}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`Downloaded biodata card for ${fullName}.`);
    } catch {
      toast.error("Could not generate download.");
    } finally {
      setDownloading(false);
    }
  };

  if (!memberId) return null;

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby="view-profile-title"
        onCancel={(e) => {
          e.preventDefault();
          onClose();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) onClose();
        }}
        className="m-auto w-[min(96vw,58rem)] max-h-[92vh] rounded-3xl border border-gold/45 bg-[#FAF6EF] p-0 text-ink shadow-2xl overflow-hidden backdrop:bg-[#1E050C]/70 backdrop:backdrop-blur-sm print:w-full print:max-w-none print:max-h-none print:rounded-none print:border-0 print:shadow-none print:bg-white"
      >
        <div className="max-h-[92vh] overflow-y-auto print:max-h-none print:overflow-visible">
          {/* Top Action Bar */}
          <div className="sticky top-0 z-20 px-5 sm:px-7 py-3 bg-[#2D0812] text-[#FAF6EF] border-b border-[#E2B45C]/30 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono font-bold text-[#F3D283]">{detail?.user.memberCode ?? "Loading..."}</span>
              {detail?.user.accountStatus && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    detail.user.accountStatus === "ACTIVE"
                      ? "bg-emerald-500/20 text-emerald-100 border border-emerald-400/35"
                      : "bg-red-500/20 text-red-100 border border-red-400/35"
                  }`}
                >
                  {detail.user.accountStatus}
                </span>
              )}
              {detail?.subscriptions[0]?.planCode && (
                <span className="px-2 py-0.5 rounded-full bg-[#E2B45C]/20 text-[#F6E2B3] border border-[#E2B45C]/35 text-[10px] font-bold">
                  {detail.subscriptions[0].planCode}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {p && (
                <>
                  <button
                    type="button"
                    onClick={() => void copyWhatsAppSummary()}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? "Copied" : "WhatsApp Summary"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={() => void downloadBiodata()}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15 disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloading ? "Preparing..." : "Download"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print / PDF
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  const id = memberId;
                  onClose();
                  onEditInInspector(id);
                }}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3.5 rounded-full bg-[#E2B45C] hover:bg-[#D4A446] text-[#2D0812] text-[11px] font-bold"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Profile
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile preview"
                className="min-h-[34px] min-w-[34px] rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-8 space-y-4">
              <div className="h-44 rounded-2xl bg-maroon/8 animate-pulse" />
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="h-40 rounded-2xl bg-maroon/8 animate-pulse" />
                <div className="h-40 rounded-2xl bg-maroon/8 animate-pulse" />
              </div>
            </div>
          ) : !detail || !p ? (
            <div className="p-10 text-center text-sm text-[#5A444B]">
              Could not load this member&apos;s profile details.
            </div>
          ) : (
            <div className="p-5 sm:p-7 space-y-6 print:p-6">
              {/* Royal Editorial Hero Masthead */}
              <div className="rounded-3xl bg-gradient-to-br from-[#2D0812] via-[#3F0E1B] to-[#26060F] text-[#FAF6EF] p-5 sm:p-7 border border-[#C8963E]/45 shadow-lg">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  {/* Clean Portrait Frame (zero overlays over face!) */}
                  <div className="md:col-span-4 flex flex-col items-center gap-3">
                    {activePhotoOk && activePhoto ? (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(activePhoto.previewUrl)}
                        aria-label={`Enlarge photo of ${fullName}`}
                        className="w-44 sm:w-52 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-[#E2B45C]/65 bg-[#3D0D1A] shadow-xl cursor-zoom-in transition-transform hover:scale-[1.015]"
                      >
                        <img
                          src={activePhoto.previewUrl}
                          alt={fullName}
                          onError={() =>
                            setBrokenUrls((prev) => ({ ...prev, [activePhoto.previewUrl]: true }))
                          }
                          className="w-full h-full object-cover object-top"
                        />
                      </button>
                    ) : (
                      <div className="w-44 sm:w-52 aspect-[3/4] rounded-2xl border-2 border-[#E2B45C]/55 bg-gradient-to-br from-[#521526] to-[#2B0711] flex flex-col items-center justify-center gap-2 shadow-xl">
                        <span className="font-serif text-5xl font-bold text-[#F3DDA6] tracking-wider">
                          {initialsOf(p.firstName, p.lastName)}
                        </span>
                        <span className="text-[11px] uppercase tracking-[0.2em] text-[#F3DDA6]/75">
                          No Photo Uploaded
                        </span>
                      </div>
                    )}

                    {photos.length > 1 && (
                      <div className="flex flex-wrap justify-center gap-2 print:hidden">
                        {photos.map((ph, idx) => (
                          <button
                            key={ph.id}
                            type="button"
                            onClick={() => setActivePhotoIdx(idx)}
                            aria-label={`View photo ${idx + 1}`}
                            className={`w-11 h-11 rounded-xl overflow-hidden border-2 transition-all ${
                              idx === activePhotoIdx
                                ? "border-[#F3D283] scale-105"
                                : "border-white/25 opacity-75 hover:opacity-100"
                            }`}
                          >
                            {!brokenUrls[ph.previewUrl] ? (
                              <img
                                src={ph.previewUrl}
                                alt=""
                                onError={() => setBrokenUrls((prev) => ({ ...prev, [ph.previewUrl]: true }))}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <span className="w-full h-full flex items-center justify-center bg-[#521526] text-[10px] font-bold text-[#F3DDA6]">
                                {idx + 1}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Identity & Trust Highlights */}
                  <div className="md:col-span-8 space-y-4">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E2B45C]">
                        JustShadi Family Biodata · {detail.user.memberCode}
                      </p>
                      <h2 id="view-profile-title" className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight">
                        {fullName}
                      </h2>
                      <p className="text-sm text-[#F3E5AB]/90 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span>{p.gender === "bride" ? "Bride" : "Groom"}</span>
                        {age && <span>· {age} yrs</span>}
                        {p.heightCm && <span>· {fmtHeight(p.heightCm)}</span>}
                        <span className="inline-flex items-center gap-1">
                          · <MapPin className="w-3.5 h-3.5 text-[#E2B45C]" /> {fmtLabel(p.citySlug)}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                      {p.blueShieldVerified && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/20 border border-sky-300/40 text-sky-100">
                          <ShieldCheck className="w-3.5 h-3.5" /> Blue-Shield ID Verified
                        </span>
                      )}
                      {p.officeBiodataVerified && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E2B45C]/20 border border-[#E2B45C]/45 text-[#F6E2B3]">
                          <Sparkles className="w-3.5 h-3.5" /> Office Verified
                        </span>
                      )}
                      {p.isElite && (
                        <span className="px-2.5 py-1 rounded-full bg-amber-300/25 border border-amber-200/50 text-amber-100">
                          Elite Advisory
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[#FAF6EF]">
                        {p.profileCompletionPct}% Complete
                      </span>
                    </div>

                    {/* Key Glance Tiles */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                      <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2">
                        <div className="text-[10px] uppercase tracking-wider text-[#F3DDA6]/75">Community</div>
                        <div className="text-xs font-bold text-white truncate">{fmtLabel(p.communitySlug)}</div>
                      </div>
                      <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2">
                        <div className="text-[10px] uppercase tracking-wider text-[#F3DDA6]/75">Own Gotra</div>
                        <div className="text-xs font-bold text-white truncate">{p.ownGotra ?? "Not set"}</div>
                      </div>
                      <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2 col-span-2 sm:col-span-1">
                        <div className="text-[10px] uppercase tracking-wider text-[#F3DDA6]/75">Income</div>
                        <div className="text-xs font-bold text-white truncate">{p.incomeBracketPersonal ?? "Disclosed on consent"}</div>
                      </div>
                    </div>

                    {/* Staff Contact Strip (Private Desk Info) */}
                    <div className="pt-2 border-t border-white/12 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#FAF6EF]/90">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-[#E2B45C]" /> {detail.user.phoneE164}
                      </span>
                      <span className="inline-flex items-center gap-1.5 break-all">
                        <Mail className="w-3.5 h-3.5 text-[#E2B45C]" /> {detail.user.email ?? "No email recorded"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bio / Family Introduction */}
              {p.bioShort && (
                <section className="bg-cream border border-gold/30 rounded-2xl p-5 space-y-1.5">
                  <h3 className="font-serif text-base font-bold text-maroon-deep">About &amp; Family Note</h3>
                  <p className="text-sm text-[#423035] leading-relaxed whitespace-pre-wrap">{p.bioShort}</p>
                </section>
              )}

              {/* 2-Column Structured Biodata Details */}
              <div className="grid md:grid-cols-2 gap-4">
                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <User className="w-4 h-4 text-[#9A6E1C]" /> Personal &amp; Lifestyle
                  </h3>
                  <InfoRow label="Date of Birth" value={p.dob} />
                  <InfoRow label="Marital Status" value={fmtLabel(p.maritalStatus)} />
                  <InfoRow label="Height" value={fmtHeight(p.heightCm)} />
                  <InfoRow label="Weight" value={p.weightKg ? `${p.weightKg} kg` : "—"} />
                  <InfoRow label="Diet" value={fmtLabel(p.diet)} />
                  <InfoRow label="Complexion" value={p.complexion} />
                  <InfoRow label="Blood Group" value={p.bloodGroup} />
                  <InfoRow label="Mother Tongue" value={p.motherTongue} />
                </section>

                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <Compass className="w-4 h-4 text-[#9A6E1C]" /> Heritage, Gotra &amp; Kundli
                  </h3>
                  <InfoRow label="Religion" value={fmtLabel(p.religion)} />
                  <InfoRow label="Community" value={fmtLabel(p.communitySlug)} />
                  <InfoRow label="Sub-Caste" value={p.subCaste} />
                  <InfoRow label="Own / Maternal Gotra" value={`${p.ownGotra ?? "—"} / ${p.maternalGotra ?? "—"}`} />
                  <InfoRow label="Grandmother Gotra" value={p.grandmotherGotra} />
                  <InfoRow label="Birth Time / Place" value={`${p.birthTimeUnknown ? "Unknown" : p.birthTime ?? "—"} · ${p.birthPlace ?? "—"}`} />
                  <InfoRow label="Rashi / Nakshatra" value={`${p.rashi ?? "—"} / ${p.nakshatra ?? "—"}${p.charan ? ` P${p.charan}` : ""}`} />
                  <InfoRow label="Manglik Status" value={fmtLabel(p.manglikStatus)} />
                </section>

                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <Briefcase className="w-4 h-4 text-[#9A6E1C]" /> Education &amp; Career
                  </h3>
                  <InfoRow label="Education" value={p.educationDetail} />
                  <InfoRow label="College / University" value={p.college} />
                  <InfoRow label="Occupation" value={p.occupationTitle} />
                  <InfoRow label="Employer / Business" value={p.employerName} />
                  <InfoRow label="Personal Income" value={p.incomeBracketPersonal} />
                  <InfoRow label="Family Income" value={p.incomeBracketFamily} />
                </section>

                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <Users className="w-4 h-4 text-[#9A6E1C]" /> Family Background
                  </h3>
                  <InfoRow label="Father's Occupation" value={p.fatherOccupation} />
                  <InfoRow label="Mother's Occupation" value={p.motherOccupation} />
                  <InfoRow label="Siblings" value={p.siblingsSummary} />
                  <InfoRow label="Current City" value={fmtLabel(p.citySlug)} />
                  <InfoRow label="Native Place" value={p.nativeCity} />
                  <InfoRow label="State / Region" value={fmtLabel(p.stateSlug)} />
                </section>
              </div>

              {/* Partner Preferences & Account Meta */}
              {detail.preferences && (
                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <Heart className="w-4 h-4 text-[#9A6E1C]" /> Partner Preferences
                  </h3>
                  <div className="grid sm:grid-cols-3 gap-3 text-xs text-[#423035]">
                    <div>
                      Seeking: <strong className="text-maroon-deep capitalize">{detail.preferences.preferredGender}</strong> ({detail.preferences.ageMin}–{detail.preferences.ageMax} yrs)
                    </div>
                    <div>
                      Height Range: <strong className="text-maroon-deep">{detail.preferences.heightMinCm}–{detail.preferences.heightMaxCm} cm</strong>
                    </div>
                    <div>
                      Gotra Exclusion: <strong className="text-maroon-deep">{detail.preferences.excludeSameGotra ? "Own" : "No"}{detail.preferences.excludeMaternalGotra ? " + Maternal" : ""}</strong> · Min {detail.preferences.preferKundliGunaMin} Gunas
                    </div>
                  </div>
                </section>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A444B] pt-1 border-t border-maroon/10">
                <span>
                  Created: {formatIstDateTime(detail.user.createdAt)} · Last Login: {formatIstDateTime(detail.user.lastLoginAt)}
                </span>
                <span>JustShadi · Office A7/14, Sector 15, Rohini, Delhi 110089</span>
              </div>
            </div>
          )}
        </div>
      </dialog>

      {/* Click-to-Enlarge Portrait Lightbox */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged member photo"
          className="fixed inset-0 z-[70] bg-[#1A040A]/90 flex items-center justify-center p-4 print:hidden"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-2xl max-h-[88vh] bg-cream rounded-2xl p-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close enlarged photo"
              className="absolute top-3 right-3 min-h-[40px] min-w-[40px] rounded-full bg-maroon-deep text-ivory flex items-center justify-center shadow"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={lightboxUrl} alt={fullName} className="max-h-[82vh] w-auto rounded-xl object-contain" />
          </div>
        </div>
      )}
    </>
  );
}
