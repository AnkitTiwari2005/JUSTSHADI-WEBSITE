"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Film, Globe, KeyRound, Plus, RotateCcw, Shield, Trash2, Upload, Users, Video } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { compressShowcaseVideo, type CompressedShowcaseVideo } from "@/lib/client-video-compress";
import { StudioTableSkeleton } from "./StudioSkeletons";
import {
  formatIstDateTime,
  SITE_EDITORIAL_IMAGES,
  type ShowcaseMediaConfigDTO,
  type StaffRole,
  type StudioCmsResponse,
  type StudioTeamMember,
} from "./studioTypes";

export function StudioCmsTeamTab({
  staffRole,
  onSettingsUpdated,
}: {
  staffRole: StaffRole;
  onSettingsUpdated: () => void;
}) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<"stories" | "blogs" | "faqs_jobs" | "services" | "seo" | "site_analytics" | "team">("stories");
  const [loading, setLoading] = useState(true);
  const [cms, setCms] = useState<StudioCmsResponse | null>(null);
  const [team, setTeam] = useState<StudioTeamMember[]>([]);
  const [dirQuery, setDirQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ entity: string; id: string; label: string } | null>(null);
  const [serviceDrafts, setServiceDrafts] = useState<Record<string, { priceLabel: string; priceInr: string; tagline: string }>>({});
  const [resetLinkCard, setResetLinkCard] = useState<{ label: string; url: string } | null>(null);

  const [storyForm, setStoryForm] = useState({
    coupleNames: "",
    cityLabel: "Rohini, Delhi NCR",
    marriedDateLabel: "Married 2026",
    quote: "",
    photoStorageKey: "/images/hero-story-couple.webp",
    consentDocumentKey: "",
  });

  const [blogForm, setBlogForm] = useState({
    editingId: "",
    title: "",
    slug: "",
    excerpt: "",
    bodyMarkdown: "",
    seoTitle: "",
    seoDescription: "",
    isPublished: true,
  });

  const [faqForm, setFaqForm] = useState({ question: "", answer: "", sortOrder: "20" });
  const [jobForm, setJobForm] = useState({ title: "", locationType: "Rohini Sector 15 · Full-time", description: "" });
  const [seoEdit, setSeoEdit] = useState<{ path: string; seoTitle: string; seoDescription: string; introBody: string } | null>(null);

  const [siteForm, setSiteForm] = useState({
    siteSeoTitle: "",
    siteSeoDescription: "",
    supportPhone: "011-41424098",
    whatsappDisplay: "92502 31375",
    deskHours: "Mon–Sun, 10:00 AM – 8:00 PM IST",
    ga4MeasurementId: "",
    gscVerification: "",
  });

  const [inviteForm, setInviteForm] = useState({
    mobile: "",
    email: "",
    assignedRole: "RM" as "RM" | "MODERATOR",
  });
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [showcaseCfg, setShowcaseCfg] = useState<ShowcaseMediaConfigDTO | null>(null);
  const [videoKeepAudio, setVideoKeepAudio] = useState(false);
  const [compressingVideo, setCompressingVideo] = useState(false);
  const [compressProgress, setCompressProgress] = useState<{ stage: string; pct: number } | null>(null);
  const [compressedDraft, setCompressedDraft] = useState<(CompressedShowcaseVideo & { previewUrl: string }) | null>(null);
  const [uploadingShowcaseVideo, setUploadingShowcaseVideo] = useState(false);
  const compressAbortRef = useRef<AbortController | null>(null);

  const isSuperAdmin = staffRole === "SUPER_ADMIN";
  const canEditContent = staffRole === "SUPER_ADMIN" || staffRole === "RM";

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [res, tRes] = await Promise.all([
        fetch("/api/studio/cms", { cache: "no-store" }),
        isSuperAdmin ? fetch("/api/studio/team", { cache: "no-store" }) : Promise.resolve(null),
      ]);
      const j = (await res.json().catch(() => ({}))) as StudioCmsResponse;
      if (res.ok && j.ok) {
        setCms(j);
        const nextSvc: Record<string, { priceLabel: string; priceInr: string; tagline: string }> = {};
        for (const s of j.services ?? []) {
          nextSvc[s.slug] = {
            priceLabel: s.priceLabel,
            priceInr: s.priceInr === null ? "" : String(s.priceInr),
            tagline: s.tagline,
          };
        }
        setServiceDrafts(nextSvc);
        setSiteForm({
          siteSeoTitle: j.settings?.siteSeoTitle ?? "",
          siteSeoDescription: j.settings?.siteSeoDescription ?? "",
          supportPhone: j.settings?.deskConfig?.supportPhone ?? "011-41424098",
          whatsappDisplay: j.settings?.deskConfig?.whatsappDisplay ?? "92502 31375",
          deskHours: j.settings?.deskConfig?.deskHours ?? "Mon–Sun, 10:00 AM – 8:00 PM IST",
          ga4MeasurementId: j.settings?.deskConfig?.ga4MeasurementId ?? "",
          gscVerification: j.settings?.deskConfig?.gscVerification ?? "",
        });
        setShowcaseCfg(j.settings?.deskConfig?.showcaseMedia ?? { type: "image" });
      }
      if (tRes) {
        const tJson = (await tRes.json().catch(() => ({}))) as { ok?: boolean; staff?: StudioTeamMember[] };
        if (tRes.ok && tJson.ok) setTeam(tJson.staff ?? []);
      }
    } catch {
      toast.error("Failed to fetch CMS & Team settings.");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const addStory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/studio/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "story", payload: storyForm }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Unable to save story.");
      return;
    }
    toast.success("Success story published.");
    setStoryForm({ ...storyForm, coupleNames: "", quote: "", consentDocumentKey: "" });
    await loadAll();
  };

  const toggleStoryField = async (id: string, payload: Record<string, unknown>) => {
    const res = await fetch("/api/studio/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "story", id, payload }),
    });
    if (res.ok) {
      toast.success("Story updated.");
      await loadAll();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Failed to update story.");
    }
  };

  const saveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(blogForm.editingId);
    const res = await fetch("/api/studio/cms", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        isEdit
          ? { entity: "blog", id: blogForm.editingId, payload: blogForm }
          : { entity: "blog", payload: blogForm }
      ),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Failed saving blog article.");
      return;
    }
    toast.success(isEdit ? "Article updated." : "Article published.");
    setBlogForm({
      editingId: "",
      title: "",
      slug: "",
      excerpt: "",
      bodyMarkdown: "",
      seoTitle: "",
      seoDescription: "",
      isPublished: true,
    });
    await loadAll();
  };

  const addFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/studio/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "faq", payload: { ...faqForm, sortOrder: Number(faqForm.sortOrder) } }),
    });
    if (res.ok) {
      toast.success("FAQ added.");
      setFaqForm({ question: "", answer: "", sortOrder: "20" });
      await loadAll();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Unable to save FAQ.");
    }
  };

  const toggleFaqPublished = async (id: string, isPublished: boolean) => {
    const res = await fetch("/api/studio/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "faq", id, payload: { isPublished } }),
    });
    if (res.ok) {
      toast.success(isPublished ? "FAQ published." : "FAQ hidden.");
      await loadAll();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Unable to update FAQ.");
    }
  };

  const addJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/studio/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "job", payload: jobForm }),
    });
    if (res.ok) {
      toast.success("Job opening published.");
      setJobForm({ title: "", locationType: "Rohini Sector 15 · Full-time", description: "" });
      await loadAll();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Unable to publish role.");
    }
  };

  const toggleJobActive = async (id: string, isActive: boolean) => {
    const res = await fetch("/api/studio/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "job", id, payload: { isActive } }),
    });
    if (res.ok) {
      toast.success(isActive ? "Role re-opened." : "Role closed.");
      await loadAll();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Unable to update job role.");
    }
  };

  const saveService = async (slug: string) => {
    const d = serviceDrafts[slug];
    if (!d) return;
    const rawPrice = d.priceInr.trim() ? Number(d.priceInr) : null;
    const res = await fetch("/api/studio/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "service",
        payload: {
          slug,
          priceLabel: d.priceLabel,
          priceInr: rawPrice !== null && Number.isFinite(rawPrice) ? rawPrice : null,
          tagline: d.tagline,
        },
      }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Unable to update service.");
      return;
    }
    toast.success("Concierge service updated cleanly.");
    await loadAll();
    onSettingsUpdated();
  };

  const saveSeoDirectory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seoEdit) return;
    const res = await fetch("/api/studio/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "seo_directory", payload: seoEdit }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Failed updating directory SEO.");
      return;
    }
    toast.success(`SEO updated for ${seoEdit.path}`);
    setSeoEdit(null);
    await loadAll();
  };

  const saveSiteAndAnalytics = async (e: React.FormEvent) => {
    e.preventDefault();
    const [r1, r2] = await Promise.all([
      fetch("/api/studio/cms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "site_seo",
          payload: { siteSeoTitle: siteForm.siteSeoTitle, siteSeoDescription: siteForm.siteSeoDescription },
        }),
      }),
      fetch("/api/studio/cms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "desk_config",
          payload: {
            supportPhone: siteForm.supportPhone,
            whatsappDisplay: siteForm.whatsappDisplay,
            deskHours: siteForm.deskHours,
            ga4MeasurementId: siteForm.ga4MeasurementId,
            gscVerification: siteForm.gscVerification,
          },
        }),
      }),
    ]);
    if (!r1.ok || !r2.ok) {
      const err = (await (r2.ok ? r1 : r2).json().catch(() => ({}))) as { error?: string };
      toast.error(err.error ?? "Failed to update Site & Analytics settings.");
      return;
    }
    toast.success("Site SEO, contact details & GA4 Analytics saved.");
    onSettingsUpdated();
    await loadAll();
  };

  const inviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/studio/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(inviteForm),
    });
    const j = (await res.json().catch(() => ({}))) as { activationUrl?: string; memberCode?: string; error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Failed to invite staff account.");
      return;
    }
    setInviteLink(j.activationUrl ?? null);
    toast.success(`Invited ${j.memberCode} as ${inviteForm.assignedRole}.`);
    setInviteForm({ mobile: "", email: "", assignedRole: "RM" });
    await loadAll();
  };

  const updateStaff = async (
    staffUserId: string,
    payload: {
      assignedRole?: "RM" | "MODERATOR";
      accountStatus?: "ACTIVE" | "SUSPENDED";
      revokeSessions?: boolean;
      reissueActivation?: boolean;
    },
    staffLabel?: string
  ) => {
    const res = await fetch("/api/studio/team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staffUserId, ...payload }),
    });
    const j = (await res.json().catch(() => ({}))) as { activationUrl?: string; error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Team update failed.");
      return;
    }
    if (j.activationUrl) {
      setResetLinkCard({ label: staffLabel ?? "Staff Account", url: j.activationUrl });
      toast.success("Fresh 48-hour password reset / activation link issued.");
    } else {
      toast.success("Staff RBAC & sessions updated.");
    }
    await loadAll();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/studio/cms?entity=${deleteTarget.entity}&id=${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Deleted record.");
      setDeleteTarget(null);
      await loadAll();
    } else {
      toast.error("Delete requires Super Admin permissions.");
    }
  };

  if (loading && !cms) return <StudioTableSkeleton rows={6} />;

  const titleLen = (blogForm.seoTitle || blogForm.title).length;
  const descLen = (blogForm.seoDescription || blogForm.excerpt).length;

  return (
    <div className="space-y-5">
      <div role="tablist" className="flex flex-wrap gap-2">
        {[
          ["stories", `Success Stories (${cms?.stories.length ?? 0})`],
          ["blogs", `Blog Articles (${cms?.posts.length ?? 0})`],
          ["faqs_jobs", `FAQs (${cms?.faqs.length ?? 0}) & Careers (${cms?.jobs.length ?? 0})`],
          ...(isSuperAdmin ? [["services", `Services (${cms?.services.length ?? 0})`]] : []),
          ...(isSuperAdmin ? [["seo", `SEO Directories (${cms?.directories.length ?? 0})`]] : []),
          ...(isSuperAdmin ? [["site_analytics", "Site Contact, Showcase Video & Analytics"]] : []),
          ...(isSuperAdmin ? [["team", `Staff Team & RBAC (${team.length})`]] : []),
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={subTab === id}
            onClick={() => setSubTab(id as typeof subTab)}
            className={`min-h-[40px] px-4 rounded-full text-xs font-semibold border ${
              subTab === id ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-cream text-maroon-deep border-maroon/20"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === "stories" && (
        <div className="grid lg:grid-cols-2 gap-6">
          {canEditContent && (
            <form onSubmit={addStory} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs h-fit">
              <h2 className="font-serif text-lg font-bold text-maroon-deep flex items-center gap-1.5">
                <Plus className="w-4 h-4" /> Publish Verified Success Story
              </h2>
              <input aria-label="Couple Names (e.g. Rohan & Ananya)"
                required
                placeholder="Couple Names (e.g. Rohan & Ananya) *"
                value={storyForm.coupleNames}
                onChange={(e) => setStoryForm({ ...storyForm, coupleNames: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="City"
                  placeholder="City"
                  value={storyForm.cityLabel}
                  onChange={(e) => setStoryForm({ ...storyForm, cityLabel: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                />
                <input aria-label="Wedding Label"
                  placeholder="Wedding Label"
                  value={storyForm.marriedDateLabel}
                  onChange={(e) => setStoryForm({ ...storyForm, marriedDateLabel: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                />
              </div>
              <select
                aria-label="Story visual asset"
                value={storyForm.photoStorageKey}
                onChange={(e) => setStoryForm({ ...storyForm, photoStorageKey: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
              >
                {SITE_EDITORIAL_IMAGES.map((img) => (
                  <option key={img} value={img}>
                    {img}
                  </option>
                ))}
              </select>
              <input aria-label="Written Consent Reference ID (Required)"
                required
                placeholder="Written Consent Reference ID (Required) *"
                value={storyForm.consentDocumentKey}
                onChange={(e) => setStoryForm({ ...storyForm, consentDocumentKey: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
              />
              <textarea aria-label="Verified family quote"
                required
                rows={3}
                placeholder="Verified family quote..."
                value={storyForm.quote}
                onChange={(e) => setStoryForm({ ...storyForm, quote: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
              />
              <button type="submit" className="w-full min-h-[42px] rounded-full bg-maroon-deep text-ivory font-semibold">
                Publish Success Story
              </button>
            </form>
          )}

          <div className="space-y-3 text-xs">
            {(cms?.stories ?? []).map((st) => (
              <div key={st.id} className="bg-cream border border-maroon/15 rounded-2xl p-4 flex gap-3">
                <img
                  src={st.photoStorageKey}
                  alt={st.coupleNames}
                  className="w-20 h-20 rounded-xl object-cover shrink-0 border border-maroon/15"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="font-serif text-base text-maroon-deep">{st.coupleNames}</strong>
                    <span className="text-[11px] text-[#542C3D]">Consent: {st.consentDocumentKey}</span>
                  </div>
                  <p className="text-[#542C3D] italic">&ldquo;{st.quote}&rdquo;</p>
                  {canEditContent && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void toggleStoryField(st.id, { isPublished: !st.isPublished })}
                        className="px-2.5 py-1 rounded-full bg-ivory border border-maroon/20 font-semibold"
                      >
                        {st.isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleStoryField(st.id, { isFeatured: !st.isFeatured })}
                        className="px-2.5 py-1 rounded-full bg-ivory border border-maroon/20 font-semibold"
                      >
                        {st.isFeatured ? "Featured ★" : "Set Featured"}
                      </button>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ entity: "story", id: st.id, label: st.coupleNames })}
                          aria-label={`Delete story ${st.coupleNames}`}
                          className="px-2.5 py-1 rounded-full bg-red-800 text-white font-semibold"
                        >
                          <Trash2 className="w-3 h-3 inline" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "blogs" && (
        <div className="grid lg:grid-cols-2 gap-6">
          {canEditContent && (
            <form onSubmit={saveBlog} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs h-fit">
              <div className="flex justify-between items-center">
                <h2 className="font-serif text-lg font-bold text-maroon-deep">
                  {blogForm.editingId ? "Edit Editorial Article" : "Write New Editorial Article"}
                </h2>
                {blogForm.editingId && (
                  <button
                    type="button"
                    onClick={() =>
                      setBlogForm({
                        editingId: "",
                        title: "",
                        slug: "",
                        excerpt: "",
                        bodyMarkdown: "",
                        seoTitle: "",
                        seoDescription: "",
                        isPublished: true,
                      })
                    }
                    className="underline font-semibold text-maroon-deep"
                  >
                    New Draft
                  </button>
                )}
              </div>
              <input aria-label="Article Headline"
                required
                placeholder="Article Headline *"
                value={blogForm.title}
                onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
              />
              {!blogForm.editingId && (
                <input aria-label="Optional custom URL slug"
                  placeholder="Optional custom URL slug"
                  value={blogForm.slug}
                  onChange={(e) => setBlogForm({ ...blogForm, slug: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory font-mono text-xs"
                />
              )}
              <input aria-label="Short Excerpt (1-2 lines)"
                placeholder="Short Excerpt (1-2 lines)"
                value={blogForm.excerpt}
                onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
              />
              <textarea aria-label="Markdown Article Body"
                required
                rows={5}
                placeholder="Markdown Article Body *"
                value={blogForm.bodyMarkdown}
                onChange={(e) => setBlogForm({ ...blogForm, bodyMarkdown: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs font-mono"
              />
              <div className="p-3 rounded-xl bg-white border border-maroon/15 space-y-1.5">
                <div className="text-[11px] font-bold uppercase text-[#542C3D] flex justify-between">
                  <span>Google SERP Preview</span>
                  <span className={titleLen > 60 ? "text-amber-700" : "text-emerald-700"}>{titleLen}/60 chars</span>
                </div>
                <div className="text-blue-800 text-sm font-medium truncate">
                  {blogForm.seoTitle || blogForm.title || "Article Title | JustShadi Journal"}
                </div>
                <div className="text-gray-700 text-xs line-clamp-2">
                  {blogForm.seoDescription || blogForm.excerpt || "Meta summary preview appears here."}
                </div>
                <input aria-label="SEO Title Override"
                  placeholder="SEO Title Override"
                  value={blogForm.seoTitle}
                  onChange={(e) => setBlogForm({ ...blogForm, seoTitle: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-maroon/15 bg-ivory mt-1"
                />
                <div className="flex justify-between text-[10px] text-[#542C3D]">
                  <span>Meta Description</span>
                  <span className={descLen > 155 ? "text-amber-700" : "text-emerald-700"}>{descLen}/155 chars</span>
                </div>
                <input aria-label="SEO Description Override"
                  placeholder="SEO Description Override"
                  value={blogForm.seoDescription}
                  onChange={(e) => setBlogForm({ ...blogForm, seoDescription: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-maroon/15 bg-ivory"
                />
              </div>
              <label className="inline-flex items-center gap-2 font-semibold text-maroon-deep">
                <input
                  type="checkbox"
                  checked={blogForm.isPublished}
                  onChange={(e) => setBlogForm({ ...blogForm, isPublished: e.target.checked })}
                />
                Published live on /blog (uncheck to save as Draft)
              </label>
              <button type="submit" className="w-full min-h-[42px] rounded-full bg-maroon-deep text-ivory font-semibold">
                {blogForm.editingId ? "Update Article" : blogForm.isPublished ? "Publish Article" : "Save Draft"}
              </button>
            </form>
          )}

          <div className="space-y-3 text-xs">
            {(cms?.posts ?? []).map((post) => (
              <div key={post.id} className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="font-serif text-base font-bold text-maroon-deep">{post.title}</div>
                    <div className="font-mono text-[11px] text-[#542C3D]">/blog/{post.slug}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      post.isPublished ? "bg-emerald-100 text-emerald-900" : "bg-parchment text-[#542C3D]"
                    }`}
                  >
                    {post.isPublished ? "Published" : "Draft"}
                  </span>
                </div>
                <p className="text-[#542C3D]">{post.excerpt}</p>
                {canEditContent && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setBlogForm({
                          editingId: post.id,
                          title: post.title,
                          slug: post.slug,
                          excerpt: post.excerpt,
                          bodyMarkdown: post.bodyMarkdown,
                          seoTitle: post.seoTitle,
                          seoDescription: post.seoDescription,
                          isPublished: post.isPublished,
                        })
                      }
                      className="px-3 py-1 rounded-full bg-maroon-deep text-ivory font-semibold"
                    >
                      Edit
                    </button>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ entity: "blog", id: post.id, label: post.title })}
                        className="px-3 py-1 rounded-full bg-red-800 text-white font-semibold"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "faqs_jobs" && (
        <div className="grid lg:grid-cols-2 gap-6 text-xs">
          <div className="space-y-4">
            {canEditContent && (
              <form onSubmit={addFaq} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2.5">
                <h3 className="font-serif text-lg font-bold text-maroon-deep">Add FAQ</h3>
                <input aria-label="Question"
                  required
                  placeholder="Question"
                  value={faqForm.question}
                  onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                />
                <textarea aria-label="Answer"
                  required
                  rows={3}
                  placeholder="Answer"
                  value={faqForm.answer}
                  onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                />
                <button type="submit" className="min-h-[38px] px-4 rounded-full bg-maroon-deep text-ivory font-semibold">
                  Publish FAQ
                </button>
              </form>
            )}
            <div className="space-y-2">
              {(cms?.faqs ?? []).map((f) => (
                <div key={f.id} className="bg-cream border border-maroon/15 rounded-xl p-3.5 space-y-1">
                  <div className="flex justify-between gap-2 font-bold text-maroon-deep">
                    <span>{f.question}</span>
                    <span className="flex items-center gap-2 shrink-0">
                      {canEditContent && (
                        <button
                          type="button"
                          onClick={() => void toggleFaqPublished(f.id, !f.isPublished)}
                          className="text-maroon-deep hover:underline"
                        >
                          {f.isPublished ? "Hide" : "Publish"}
                        </button>
                      )}
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ entity: "faq", id: f.id, label: f.question })}
                          className="text-red-700 hover:underline"
                        >
                          Delete
                        </button>
                      )}
                    </span>
                  </div>
                  <p className="text-[#542C3D]">{f.answer}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {canEditContent && (
              <form onSubmit={addJob} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2.5">
                <h3 className="font-serif text-lg font-bold text-maroon-deep">Post Careers Role</h3>
                <input aria-label="Role Title"
                  required
                  placeholder="Role Title"
                  value={jobForm.title}
                  onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                />
                <input aria-label="Location & Type"
                  placeholder="Location & Type"
                  value={jobForm.locationType}
                  onChange={(e) => setJobForm({ ...jobForm, locationType: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                />
                <textarea aria-label="Description"
                  rows={2}
                  placeholder="Description"
                  value={jobForm.description}
                  onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                />
                <button type="submit" className="min-h-[38px] px-4 rounded-full bg-maroon-deep text-ivory font-semibold">
                  Publish Job Opening
                </button>
              </form>
            )}
            <div className="space-y-2">
              {(cms?.jobs ?? []).map((j) => (
                <div key={j.id} className="bg-cream border border-maroon/15 rounded-xl p-3.5 space-y-1">
                  <div className="flex justify-between gap-2 font-bold text-maroon-deep">
                    <span>
                      {j.title} {!j.isActive && <span className="text-red-700">(Closed)</span>}
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {canEditContent && (
                        <button
                          type="button"
                          onClick={() => void toggleJobActive(j.id, !j.isActive)}
                          className="text-maroon-deep hover:underline"
                        >
                          {j.isActive ? "Close" : "Re-open"}
                        </button>
                      )}
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ entity: "job", id: j.id, label: j.title })}
                          className="text-red-700 hover:underline"
                        >
                          Delete
                        </button>
                      )}
                    </span>
                  </div>
                  <div className="text-[#875000]">{j.locationType}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === "services" && isSuperAdmin && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {(cms?.services ?? []).map((svc) => {
            const d = serviceDrafts[svc.slug];
            if (!d) return null;
            return (
              <div key={svc.slug} className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <strong className="font-serif text-base text-maroon-deep">{svc.name}</strong>
                  <span className="font-mono text-[10px] text-[#542C3D]">/services/{svc.slug}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="font-semibold text-[#542C3D]">Display Label</span>
                    <input
                      value={d.priceLabel}
                      onChange={(e) => setServiceDrafts({ ...serviceDrafts, [svc.slug]: { ...d, priceLabel: e.target.value } })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-maroon/20 bg-ivory"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[#542C3D]">Amount (₹)</span>
                    <input
                      type="number"
                      value={d.priceInr}
                      onChange={(e) => setServiceDrafts({ ...serviceDrafts, [svc.slug]: { ...d, priceInr: e.target.value } })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-maroon/20 bg-ivory tabular-nums"
                    />
                  </label>
                </div>
                <label className="space-y-1 block">
                  <span className="font-semibold text-[#542C3D]">Tagline</span>
                  <textarea
                    rows={2}
                    value={d.tagline}
                    onChange={(e) => setServiceDrafts({ ...serviceDrafts, [svc.slug]: { ...d, tagline: e.target.value } })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-maroon/20 bg-ivory"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void saveService(svc.slug)}
                  className="w-full min-h-[36px] rounded-full bg-maroon-deep text-ivory font-semibold"
                >
                  Save &amp; Revalidate Service
                </button>
              </div>
            );
          })}
        </div>
      )}

      {subTab === "seo" && isSuperAdmin && (
        <div className="space-y-4 text-xs">
          {seoEdit && (
            <form onSubmit={saveSeoDirectory} className="bg-cream border-2 border-maroon/25 rounded-2xl p-4 space-y-2.5">
              <div className="flex justify-between items-center">
                <strong className="font-mono text-maroon-deep">{seoEdit.path}</strong>
                <button type="button" onClick={() => setSeoEdit(null)} className="underline">
                  Close
                </button>
              </div>
              <input aria-label="SEO Title (<=80)"
                value={seoEdit.seoTitle}
                onChange={(e) => setSeoEdit({ ...seoEdit, seoTitle: e.target.value })}
                placeholder="SEO Title (<=80)"
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory"
              />
              <input aria-label="Meta Description (<=180)"
                value={seoEdit.seoDescription}
                onChange={(e) => setSeoEdit({ ...seoEdit, seoDescription: e.target.value })}
                placeholder="Meta Description (<=180)"
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory"
              />
              <textarea aria-label="Directory intro copy"
                rows={2}
                value={seoEdit.introBody}
                onChange={(e) => setSeoEdit({ ...seoEdit, introBody: e.target.value })}
                placeholder="Directory intro copy..."
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory"
              />
              <button type="submit" className="min-h-[38px] px-4 rounded-full bg-maroon-deep text-ivory font-semibold">
                Save & Revalidate Directory
              </button>
            </form>
          )}

          <div className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-3">
            <input aria-label="Search 86 /matrimony/... SEO routes"
              type="search"
              value={dirQuery}
              onChange={(e) => setDirQuery(e.target.value)}
              placeholder="Search 86 /matrimony/... SEO routes..."
              className="w-full sm:w-80 px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
            />
            <div role="region" tabIndex={0} aria-label="SEO directories" className="overflow-x-auto max-h-96">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#FCE9E3] border-b border-maroon/15 text-[#542C3D]">
                  <tr>
                    <th className="py-2 px-3 font-bold uppercase">Route</th>
                    <th className="py-2 px-3 font-bold uppercase">SEO Title</th>
                    <th className="py-2 px-3 text-right font-bold uppercase">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-maroon/10">
                  {(cms?.directories ?? [])
                    .filter((d) => !dirQuery.trim() || d.path.includes(dirQuery.trim().toLowerCase()))
                    .map((d) => (
                      <tr key={d.id} className="hover:bg-ivory">
                        <td className="py-2 px-3 font-mono text-maroon-deep">{d.path}</td>
                        <td className="py-2 px-3">{d.seoTitle}</td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setSeoEdit({
                                path: d.path,
                                seoTitle: d.seoTitle,
                                seoDescription: d.seoDescription,
                                introBody: d.introBody ?? "",
                              })
                            }
                            className="px-3 py-1 rounded-full bg-maroon-deep text-ivory font-semibold"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === "site_analytics" && isSuperAdmin && (
        <div className="grid lg:grid-cols-2 gap-6 items-start">
        <form onSubmit={saveSiteAndAnalytics} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-4 text-xs">
          <h2 className="font-serif text-lg font-bold text-maroon-deep flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-[#875000]" /> Brand SEO, Rohini Contact & Google Analytics (DPDP Consented)
          </h2>
          <label className="block space-y-1">
            <span className="font-semibold text-maroon-deep">Global Site SEO Title</span>
            <input
              value={siteForm.siteSeoTitle}
              onChange={(e) => setSiteForm({ ...siteForm, siteSeoTitle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-maroon-deep">Global Meta Description</span>
            <textarea
              rows={2}
              value={siteForm.siteSeoDescription}
              onChange={(e) => setSiteForm({ ...siteForm, siteSeoDescription: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory"
            />
          </label>
          <div className="grid sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Landline</span>
              <input
                value={siteForm.supportPhone}
                onChange={(e) => setSiteForm({ ...siteForm, supportPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">WhatsApp Desk</span>
              <input
                value={siteForm.whatsappDisplay}
                onChange={(e) => setSiteForm({ ...siteForm, whatsappDisplay: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Desk Hours</span>
              <input
                value={siteForm.deskHours}
                onChange={(e) => setSiteForm({ ...siteForm, deskHours: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory"
              />
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">GA4 Measurement ID (`G-...`)</span>
              <input
                placeholder="G-XXXXXXXXXX"
                value={siteForm.ga4MeasurementId}
                onChange={(e) => setSiteForm({ ...siteForm, ga4MeasurementId: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Search Console Verification Token</span>
              <input
                value={siteForm.gscVerification}
                onChange={(e) => setSiteForm({ ...siteForm, gscVerification: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory font-mono"
              />
            </label>
          </div>
          <button type="submit" className="min-h-[42px] px-6 rounded-full bg-maroon-deep text-ivory font-semibold">
            Save Brand, Contact & Analytics Config
          </button>
        </form>

        <div className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-bold text-maroon-deep flex items-center gap-1.5">
                <Film className="w-4 h-4 text-[#875000]" /> Homepage Bottom Showcase Media
              </h2>
              <p className="text-[11px] text-[#542C3D] mt-0.5 leading-relaxed">
                By default the homepage bottom card shows the Rajasthani haveli couple portrait. Upload any MP4/MOV/WebM clip here—it is auto-transcoded in your browser to the lightest VP9 WebM / MP4 format with crisp WebP poster before saving.
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full font-bold uppercase text-[10px] shrink-0 ${
                showcaseCfg?.type === "video" ? "bg-emerald-100 text-emerald-900" : "bg-parchment text-maroon-deep"
              }`}
            >
              {showcaseCfg?.type === "video" ? "Video Active" : "Default Image"}
            </span>
          </div>

          <div className="rounded-2xl overflow-hidden border border-gold/40 bg-ivory aspect-[16/10] relative">
            {compressedDraft ? (
              <video
                src={compressedDraft.previewUrl}
                controls
                playsInline
                muted={!videoKeepAudio}
                className="w-full h-full object-cover"
              />
            ) : showcaseCfg?.type === "video" && showcaseCfg.videoBlobKey ? (
              <video
                src={`/api/public/showcase-video?v=${encodeURIComponent(showcaseCfg.updatedAt ?? "1")}`}
                poster={showcaseCfg.posterBlobKey ? `/api/public/showcase-video?poster=1&v=${encodeURIComponent(showcaseCfg.updatedAt ?? "1")}` : "/images/story-haveli-couple.webp"}
                controls
                playsInline
                muted={showcaseCfg.mutedByDefault !== false}
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src="/images/story-haveli-couple.webp"
                alt="Default homepage bottom showcase image"
                className="w-full h-full object-cover object-top"
              />
            )}
          </div>

          {showcaseCfg?.type === "video" && !compressedDraft && (
            <div className="p-3 rounded-xl bg-ivory border border-maroon/12 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="text-maroon-deep font-medium tabular-nums">
                Active: <strong>{showcaseCfg.mimeType ?? "video/webm"}</strong> ·{" "}
                {((showcaseCfg.byteSize ?? 0) / (1024 * 1024)).toFixed(2)} MB
                {showcaseCfg.originalByteSize && showcaseCfg.originalByteSize > (showcaseCfg.byteSize ?? 0)
                  ? ` (saved ${Math.round((1 - (showcaseCfg.byteSize ?? 0) / showcaseCfg.originalByteSize) * 100)}%)`
                  : ""}
                {showcaseCfg.width && showcaseCfg.height ? ` · ${showcaseCfg.width}x${showcaseCfg.height}` : ""}
              </div>
              <button
                type="button"
                disabled={uploadingShowcaseVideo}
                onClick={async () => {
                  setUploadingShowcaseVideo(true);
                  try {
                    const res = await fetch("/api/studio/showcase-video", { method: "DELETE" });
                    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
                    if (!res.ok || !j.ok) {
                      toast.error(j.error ?? "Failed restoring default homepage image.");
                      return;
                    }
                    setShowcaseCfg({ type: "image" });
                    onSettingsUpdated();
                    toast.success("Homepage bottom showcase restored to default image.");
                  } finally {
                    setUploadingShowcaseVideo(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-maroon/25 text-maroon-deep font-bold hover:bg-cream disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3" /> Restore Default Image
              </button>
            </div>
          )}

          <label className="flex items-center gap-2 text-[11px] font-medium text-maroon-deep cursor-pointer select-none">
            <input
              type="checkbox"
              checked={videoKeepAudio}
              onChange={(e) => setVideoKeepAudio(e.target.checked)}
              className="accent-maroon"
            />
            Keep audio track (off = lightest file size &amp; instant muted auto-play)
          </label>

          {compressProgress && (
            <div className="p-3 rounded-xl bg-ivory border border-gold/45 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-maroon-deep">
                <span>{compressProgress.stage}</span>
                <span className="tabular-nums">{compressProgress.pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-parchment overflow-hidden">
                <div
                  className="h-full bg-maroon transition-all duration-200"
                  style={{ width: `${compressProgress.pct}%` }}
                />
              </div>
              {compressingVideo && (
                <button
                  type="button"
                  onClick={() => compressAbortRef.current?.abort()}
                  className="text-[11px] font-bold text-red-700 underline"
                >
                  Cancel compression
                </button>
              )}
            </div>
          )}

          {compressedDraft && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-2 text-[11px]">
              <div className="font-bold text-emerald-950">
                Optimized Ready: {compressedDraft.codecLabel} · {compressedDraft.width}x{compressedDraft.height} ·{" "}
                {compressedDraft.durationSec}s
              </div>
              <div className="text-emerald-900 tabular-nums">
                Size reduced from <strong>{(compressedDraft.originalBytes / (1024 * 1024)).toFixed(2)} MB</strong> to{" "}
                <strong>{(compressedDraft.compressedBytes / (1024 * 1024)).toFixed(2)} MB</strong>
                {compressedDraft.originalBytes > compressedDraft.compressedBytes
                  ? ` (${Math.round((1 - compressedDraft.compressedBytes / compressedDraft.originalBytes) * 100)}% lighter)`
                  : ""}
                {compressedDraft.trimmedTo60s ? " · Trimmed cleanly to 60s web highlight" : ""}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={uploadingShowcaseVideo}
                  onClick={async () => {
                    setUploadingShowcaseVideo(true);
                    try {
                      const fd = new FormData();
                      const ext = compressedDraft.mimeType === "video/mp4" ? "mp4" : "webm";
                      fd.append("video", compressedDraft.videoBlob, `showcase.${ext}`);
                      if (compressedDraft.posterBlob) {
                        fd.append("poster", compressedDraft.posterBlob, "poster.webp");
                      }
                      fd.append("originalByteSize", String(compressedDraft.originalBytes));
                      fd.append("durationSec", String(compressedDraft.durationSec));
                      fd.append("width", String(compressedDraft.width));
                      fd.append("height", String(compressedDraft.height));
                      fd.append("mutedByDefault", videoKeepAudio ? "false" : "true");

                      const res = await fetch("/api/studio/showcase-video", { method: "POST", body: fd });
                      const j = (await res.json().catch(() => ({}))) as {
                        ok?: boolean;
                        error?: string;
                        showcaseMedia?: ShowcaseMediaConfigDTO;
                      };
                      if (!res.ok || !j.ok) {
                        toast.error(j.error ?? "Failed saving compressed showcase video.");
                        return;
                      }
                      URL.revokeObjectURL(compressedDraft.previewUrl);
                      setCompressedDraft(null);
                      setCompressProgress(null);
                      setShowcaseCfg(j.showcaseMedia ?? { type: "video" });
                      onSettingsUpdated();
                      toast.success("Compressed showcase video is now live on the homepage!");
                    } finally {
                      setUploadingShowcaseVideo(false);
                    }
                  }}
                  className="min-h-[38px] px-4 rounded-full bg-maroon-deep text-ivory font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingShowcaseVideo ? "Publishing..." : "Publish Video to Homepage"}
                </button>
                <button
                  type="button"
                  disabled={uploadingShowcaseVideo}
                  onClick={() => {
                    URL.revokeObjectURL(compressedDraft.previewUrl);
                    setCompressedDraft(null);
                    setCompressProgress(null);
                  }}
                  className="min-h-[38px] px-4 rounded-full border border-maroon/25 text-maroon-deep font-semibold"
                >
                  Discard Draft
                </button>
              </div>
            </div>
          )}

          <label className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full bg-ivory border border-dashed border-maroon/35 hover:border-maroon cursor-pointer font-bold text-maroon-deep">
            <Video className="w-4 h-4 text-[#875000]" />
            <span>{compressingVideo ? "Compressing video in browser..." : "Select & Auto-Compress Video Clip"}</span>
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              disabled={compressingVideo || uploadingShowcaseVideo}
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (compressedDraft) {
                  URL.revokeObjectURL(compressedDraft.previewUrl);
                  setCompressedDraft(null);
                }
                const controller = new AbortController();
                compressAbortRef.current = controller;
                setCompressingVideo(true);
                setCompressProgress({ stage: "Starting optimizer", pct: 2 });
                try {
                  const res = await compressShowcaseVideo(file, {
                    keepAudio: videoKeepAudio,
                    signal: controller.signal,
                    onProgress: (stage, pct) => setCompressProgress({ stage, pct }),
                  });
                  setCompressedDraft({
                    ...res,
                    previewUrl: URL.createObjectURL(res.videoBlob),
                  });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : "Could not optimize video.";
                  if (!/cancelled/i.test(msg)) toast.error(msg);
                  setCompressProgress(null);
                } finally {
                  compressAbortRef.current = null;
                  setCompressingVideo(false);
                }
              }}
            />
          </label>
        </div>
        </div>
      )}

      {subTab === "team" && isSuperAdmin && (
        <div className="grid lg:grid-cols-5 gap-6 text-xs">
          <form onSubmit={inviteStaff} className="lg:col-span-2 bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 h-fit">
            <h2 className="font-serif text-lg font-bold text-maroon-deep flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-[#875000]" /> Invite Rohini Staff Member
            </h2>
            <input aria-label="10-Digit Mobile"
              required
              placeholder="10-Digit Mobile *"
              value={inviteForm.mobile}
              onChange={(e) => setInviteForm({ ...inviteForm, mobile: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
            />
            <input aria-label="Staff Email Address"
              required
              type="email"
              placeholder="Staff Email Address *"
              value={inviteForm.email}
              onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
            />
            <select
              aria-label="Assign staff role"
              value={inviteForm.assignedRole}
              onChange={(e) => setInviteForm({ ...inviteForm, assignedRole: e.target.value as "RM" | "MODERATOR" })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs font-semibold"
            >
              <option value="RM">Relationship Manager (RM)</option>
              <option value="MODERATOR">Photo & Safety Moderator</option>
            </select>
            <button type="submit" className="w-full min-h-[42px] rounded-full bg-maroon-deep text-ivory font-semibold">
              Create Staff & Issue 48h Activation Link
            </button>
            {inviteLink && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-1.5">
                <div className="font-bold text-emerald-950">One-Time Staff Activation Link:</div>
                <div className="font-mono text-[11px] break-all select-all text-emerald-900">{inviteLink}</div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(inviteLink).catch(() => {});
                    toast.info("Staff invite link copied.");
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-800 text-white font-semibold"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
            )}
          </form>

          <div className="lg:col-span-3 bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-bold text-maroon-deep flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#875000]" /> Active Rohini Team Roster
            </h3>
            {resetLinkCard && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-emerald-950">
                    48h Reset / Activation Link for {resetLinkCard.label}:
                  </span>
                  <button
                    type="button"
                    onClick={() => setResetLinkCard(null)}
                    className="text-emerald-900 underline text-[11px]"
                  >
                    Dismiss
                  </button>
                </div>
                <div className="font-mono text-[11px] break-all select-all text-emerald-900">{resetLinkCard.url}</div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(resetLinkCard.url).catch(() => {});
                    toast.info("Reset link copied.");
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-800 text-white font-semibold"
                >
                  <Copy className="w-3 h-3" /> Copy Link
                </button>
              </div>
            )}
            <div className="space-y-2.5">
              {team.map((m) => (
                <div key={m.id} className="p-3.5 rounded-xl bg-ivory border border-maroon/12 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Shield className="w-3.5 h-3.5 text-[#875000]" />
                      <strong className="text-maroon-deep">{m.email ?? m.memberCode}</strong>
                      <span className="px-2 py-0.5 rounded-full bg-parchment font-bold text-maroon-deep">{m.staffRole}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          m.accountStatus === "ACTIVE" ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-900"
                        }`}
                      >
                        {m.accountStatus}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#542C3D] tabular-nums mt-0.5">
                      {m.memberCode} · {m.phoneE164} · {m.activeSessions} active sessions · Last login {formatIstDateTime(m.lastLoginAt)}
                    </div>
                  </div>

                  {m.staffRole !== "SUPER_ADMIN" && (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void updateStaff(m.id, { assignedRole: m.staffRole === "RM" ? "MODERATOR" : "RM" })
                        }
                        className="px-2.5 py-1.5 rounded-full border border-maroon/20 bg-cream font-semibold"
                      >
                        Switch to {m.staffRole === "RM" ? "MODERATOR" : "RM"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateStaff(
                            m.id,
                            { reissueActivation: true },
                            m.email ?? m.memberCode
                          )
                        }
                        className="px-2.5 py-1.5 rounded-full border border-maroon/20 bg-cream font-semibold"
                      >
                        Reset Password Link
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateStaff(m.id, { revokeSessions: true })}
                        className="px-2.5 py-1.5 rounded-full border border-maroon/20 bg-cream font-semibold"
                      >
                        Revoke Sessions
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateStaff(m.id, {
                            accountStatus: m.accountStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                          })
                        }
                        className={`px-2.5 py-1.5 rounded-full font-semibold ${
                          m.accountStatus === "ACTIVE" ? "bg-red-800 text-white" : "bg-emerald-800 text-white"
                        }`}
                      >
                        {m.accountStatus === "ACTIVE" ? "Suspend" : "Restore"}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.entity ?? "item"}?`}
        description={`Remove "${deleteTarget?.label ?? ""}" permanently from JustShadi CMS?`}
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
