"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig, motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FilePlus2,
  ListChecks,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import {
  extractBiodataFromFile,
  preparePortraitFileCandidate,
  prewarmBiodataOcrWorker,
  rotatePortraitCandidate90,
} from "@/lib/biodata-extract/index";
import type { ExtractedImageCandidate, OcrLanguageMode } from "@/lib/biodata-extract/types";
import { parseBiodataText } from "@/lib/biodata-parser";
import { compressPhotoForUpload } from "@/lib/client-photo";
import {
  INITIAL_CORE_FORM,
  formatTabSummaryMeta,
  mapParsedBiodataToForms,
} from "@/lib/biodata-tab-mapper";
import { computeAgeFromDob } from "@justshadi/shared";
import { isScriptableImage, viewableCopy } from "@/lib/safe-file";
import { BiodataDocumentPane } from "./BiodataDocumentPane";
import { BiodataPhotosCard } from "./BiodataPhotosCard";
import { BiodataQueueView, type HydratedQueueItem } from "./BiodataQueueView";
import { BiodataTabFormPane } from "./BiodataTabFormPane";
import {
  BIODATA_ACCEPT,
  getTabMissingReasons,
  getTabStatus,
  type BiodataWorkspaceTab,
  type CoreIntakeFormState,
  type CreatedWorkspaceLink,
  type DuplicateMatchItem,
} from "./biodataWorkspaceTypes";
import { INITIAL_EXTENDED_FORM, type ExtendedIntakeFormState } from "./ExtendedIntakeFields";
import { PhotoLightboxModal } from "./PhotoLightboxModal";
import type { IntakeDraftPrefill, StaffRole, StudioLeadsResponse } from "./studioTypes";

type StudioLeadItem = StudioLeadsResponse["leads"][number];

const MAX_OPEN_TABS = 25;
// The shared queue stores this many per biodata; allowing more here would mean dropping some on save.
const MAX_PHOTOS_PER_TAB = 6;

/** Queue copies are recompressed where needed so that one item always fits in a single request. */
async function queuePhotos(photos: ExtractedImageCandidate[]) {
  return Promise.all(
    photos.slice(0, MAX_PHOTOS_PER_TAB).map(async (p) => {
      if (p.file.size <= 450 * 1024) return { mimeType: p.file.type || "image/jpeg", dataBase64: p.dataUrl };
      const small = await compressPhotoForUpload(p.file, { maxSide: 1200, targetBytes: 420 * 1024 });
      return { mimeType: small.file.type || "image/jpeg", dataBase64: small.dataUrl };
    })
  );
}

function photosFromQueue(item: HydratedQueueItem): ExtractedImageCandidate[] {
  return item.photos.map((ph, idx) => {
    const f = fileFromDataUrl(ph.dataUrl, `${item.filename || "portrait"}-${idx + 1}.jpg`, ph.mimeType);
    return {
      id: ph.key,
      file: f,
      dataUrl: ph.dataUrl,
      width: 600,
      height: 800,
      sizeBytes: f.size,
      sourceLabel: `Queue #${item.queueNumber}`,
      autoSelected: true,
      score: 90,
    };
  });
}
const DRAFT_STORAGE_KEY = "js_studio_biodata_tabs_v2";

function createEmptyTab(overrides: Partial<BiodataWorkspaceTab> = {}): BiodataWorkspaceTab {
  return {
    id: `tab-${Math.random().toString(36).slice(2, 9)}`,
    title: "New Walk-in Entry",
    filename: "",
    format: "Manual",
    sourceFile: null,
    pdfBytes: null,
    imagePreviewUrl: null,
    pageCount: 0,
    usedOcr: false,
    ocrLanguage: "auto",
    confidenceNote: "",
    rawText: "",
    parsed: null,
    autoFilledKeys: [],
    checkKeys: [],
    additionalMobiles: [],
    coreForm: { ...INITIAL_CORE_FORM },
    extendedForm: { ...INITIAL_EXTENDED_FORM },
    staffNotes: "",
    photos: [],
    checked: false,
    loading: false,
    loadingMessage: "",
    saving: false,
    error: null,
    createdLink: null,
    duplicates: [],
    ...overrides,
  };
}

function isTabPristine(tab: BiodataWorkspaceTab): boolean {
  return (
    !tab.sourceFile &&
    !tab.rawText.trim() &&
    !tab.coreForm.firstName.trim() &&
    !tab.coreForm.mobile.trim() &&
    tab.photos.length === 0 &&
    !tab.createdLink
  );
}

interface PersistedTabSnapshot {
  id: string;
  leadId?: string;
  queueItemId?: string;
  queueNumber?: number;
  queueStatus?: BiodataWorkspaceTab["queueStatus"];
  firstCheckedById?: string | null;
  title: string;
  filename: string;
  format: string;
  rawText: string;
  autoFilledKeys: string[];
  checkKeys: string[];
  coreForm: CoreIntakeFormState;
  extendedForm: ExtendedIntakeFormState;
  staffNotes: string;
  checked: boolean;
  createdLink: CreatedWorkspaceLink | null;
}

function buildQueueDraftPayload(tab: BiodataWorkspaceTab) {
  return {
    coreForm: tab.coreForm,
    extendedForm: tab.extendedForm,
    staffNotes: tab.staffNotes,
    autoFilledKeys: tab.autoFilledKeys,
    checkKeys: tab.checkKeys,
    additionalMobiles: tab.additionalMobiles,
    ...(tab.leadId ? { leadId: tab.leadId } : {}),
  };
}

function fileFromDataUrl(dataUrl: string, filename: string, mimeFallback: string): File {
  const [header, b64] = dataUrl.split(",");
  const mimeMatch = header?.match(/^data:([^;]+);base64$/i);
  const mime = mimeMatch?.[1] || mimeFallback;
  const bin = atob(b64 ?? "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], filename, { type: mime });
}

export function StudioIntakeTab({
  prefill,
  staffRole = "RM",
  staffUserId,
  onOpenMember,
  onProfileCreated,
}: {
  prefill?: IntakeDraftPrefill | null;
  staffRole?: StaffRole;
  staffUserId?: string;
  onOpenMember?: (userId: string) => void;
  onProfileCreated?: () => void;
}) {
  const { toast } = useToast();

  const [subView, setSubView] = useState<"workspace" | "queue">("workspace");
  const [queuePendingCount, setQueuePendingCount] = useState(0);
  const [secondCheckEnabled, setSecondCheckEnabled] = useState(false);
  const [queueRefreshSignal, setQueueRefreshSignal] = useState(0);
  const [savingDraft, setSavingDraft] = useState(false);
  const [rejectReasonInput, setRejectReasonInput] = useState("");
  const [rejectingTabId, setRejectingTabId] = useState<string | null>(null);
  const [rejectingBusy, setRejectingBusy] = useState(false);
  const rejectingRef = useRef(false);

  const [tabs, setTabs] = useState<BiodataWorkspaceTab[]>(() => [createEmptyTab({ id: "tab-initial" })]);
  const [activeTabId, setActiveTabId] = useState<string>("tab-initial");
  const [tabFilter, setTabFilter] = useState<"all" | "attention" | "ready">("all");
  const [mobilePane, setMobilePane] = useState<"document" | "photos" | "form">("document");
  const [draggingZone, setDraggingZone] = useState(false);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [cropSignal, setCropSignal] = useState(0);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [createdLinks, setCreatedLinks] = useState<CreatedWorkspaceLink[]>([]);

  // Pending CRM Leads Queue (adapted cleanly from justshadi.in's "Add from queue")
  const [pendingLeads, setPendingLeads] = useState<StudioLeadItem[]>([]);
  const [queueOpen, setQueueOpen] = useState(false);
  const [queueLoading, setQueueLoading] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const queueDialogRef = useRef<HTMLDialogElement>(null);
  const dragDepthRef = useRef(0);
  const hindiWarnedAtRef = useRef(0);
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;

  // Restore any unsaved text/form drafts from sessionStorage on initial mount cleanly
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { activeTabId?: string; tabs?: PersistedTabSnapshot[] };
      if (!Array.isArray(saved.tabs) || saved.tabs.length === 0) return;
      const restored = saved.tabs.slice(0, MAX_OPEN_TABS).map((s) =>
        createEmptyTab({
          id: s.id,
          leadId: s.leadId,
          queueItemId: s.queueItemId,
          queueNumber: s.queueNumber,
          queueStatus: s.queueStatus,
          firstCheckedById: s.firstCheckedById,
          title: s.title,
          filename: s.filename,
          format: s.format || "Manual",
          rawText: s.rawText ?? "",
          autoFilledKeys: s.autoFilledKeys ?? [],
          checkKeys: s.checkKeys ?? [],
          coreForm: { ...INITIAL_CORE_FORM, ...s.coreForm },
          extendedForm: { ...INITIAL_EXTENDED_FORM, ...s.extendedForm },
          staffNotes: s.staffNotes ?? "",
          checked: Boolean(s.checked),
          createdLink: s.createdLink ?? null,
          photosPending: Boolean(s.queueItemId && !s.createdLink),
        })
      );
      setTabs(restored);
      const queued = restored.filter((t) => t.photosPending).map((t) => t.queueItemId!);
      if (queued.length > 0) {
        void fetch("/api/studio/intake-queue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "open_items", itemIds: queued }),
        })
          .then((r) => (r.ok ? (r.json() as Promise<{ items?: HydratedQueueItem[] }>) : null))
          .then((j) => {
            const byId = new Map((j?.items ?? []).map((i) => [i.id, i]));
            setTabs((prev) =>
              prev.map((t) => {
                const item = t.photosPending && t.queueItemId ? byId.get(t.queueItemId) : undefined;
                return item ? { ...t, photos: [...photosFromQueue(item), ...t.photos], photosPending: false } : t;
              })
            );
          })
          .catch(() => null);
      }
      setActiveTabId(
        saved.activeTabId && restored.some((t) => t.id === saved.activeTabId)
          ? saved.activeTabId
          : restored[0]!.id
      );
    } catch {
      // ignore storage quota / parse error
    }
  }, []);

  // Debounced autosave of non-binary workspace tab state to sessionStorage
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const cleanTabs: PersistedTabSnapshot[] = tabs
          .filter((t) => !isTabPristine(t))
          .slice(0, MAX_OPEN_TABS)
          .map((t) => ({
            id: t.id,
            leadId: t.leadId,
            queueItemId: t.queueItemId,
            queueNumber: t.queueNumber,
            queueStatus: t.queueStatus,
            firstCheckedById: t.firstCheckedById,
            title: t.title,
            filename: t.filename,
            format: t.format,
            rawText: t.rawText.slice(0, 18_000),
            autoFilledKeys: t.autoFilledKeys,
            checkKeys: t.checkKeys,
            coreForm: t.coreForm,
            extendedForm: t.extendedForm,
            staffNotes: t.staffNotes,
            checked: t.checked,
            createdLink: t.createdLink,
          }));
        if (cleanTabs.length === 0) {
          sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        } else {
          sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ activeTabId, tabs: cleanTabs }));
        }
      } catch {
        // ignore quota limits
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [tabs, activeTabId]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null,
    [tabs, activeTabId]
  );

  const patchTab = useCallback((tabId: string, updater: (t: BiodataWorkspaceTab) => BiodataWorkspaceTab) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? updater(t) : t)));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => prewarmBiodataOcrWorker("eng"), 900);
    return () => {
      window.clearTimeout(timer);
      for (const t of tabsRef.current) {
        if (t.imagePreviewUrl) URL.revokeObjectURL(t.imagePreviewUrl);
      }
    };
  }, []);

  const loadPendingLeads = useCallback(async () => {
    setQueueLoading(true);
    try {
      const res = await fetch("/api/studio/leads", { cache: "no-store" });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; leads?: StudioLeadItem[] };
      if (res.ok && j.ok && Array.isArray(j.leads)) {
        setPendingLeads(j.leads.filter((l) => l.status !== "CONVERTED" && l.status !== "CLOSED"));
      }
    } catch {
      // ignore offline transient fetch
    } finally {
      setQueueLoading(false);
    }
  }, []);

  const loadQueueSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/studio/intake-queue?status=TO_CHECK", { cache: "no-store" });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        secondCheckEnabled?: boolean;
        kpis?: { toCheck?: number; secondCheck?: number };
      };
      if (res.ok && j.ok) {
        setSecondCheckEnabled(Boolean(j.secondCheckEnabled));
        setQueuePendingCount((j.kpis?.toCheck ?? 0) + (j.kpis?.secondCheck ?? 0));
      }
    } catch {
      // ignore offline transient fetch
    }
  }, []);

  useEffect(() => {
    void loadPendingLeads();
    void loadQueueSummary();
  }, [loadPendingLeads, loadQueueSummary, queueRefreshSignal]);

  // Lead -> Intake prefill cleanly opens/replaces pristine tab
  useEffect(() => {
    if (!prefill) return;
    const citySlug = prefill.citySlug
      ? prefill.citySlug.toLowerCase().replace(/[^a-z0-9]+/g, "-")
      : "";
    const freshTab = createEmptyTab({
      leadId: prefill.leadId,
      title: [prefill.firstName, prefill.lastName].filter(Boolean).join(" ") || "Lead Biodata",
      format: "Lead CRM",
      coreForm: {
        ...INITIAL_CORE_FORM,
        firstName: prefill.firstName ?? "",
        lastName: prefill.lastName ?? "",
        mobile: prefill.mobile ?? "",
        citySlug,
      },
      staffNotes: prefill.notes ?? "",
    });
    setSubView("workspace");
    setTabs((prev) => {
      if (prev.length === 1 && isTabPristine(prev[0]!)) {
        return [freshTab];
      }
      return [...prev.slice(0, MAX_OPEN_TABS - 1), freshTab];
    });
    setActiveTabId(freshTab.id);
    setMobilePane("form");
  }, [prefill]);

  // Live Possible Duplicate Check (by mobile + full name) for the active tab
  const activeMobileDigits = (activeTab?.coreForm.mobile ?? "").replace(/\D/g, "").slice(-10);
  const activeFullName = [activeTab?.coreForm.firstName ?? "", activeTab?.coreForm.lastName ?? ""]
    .join(" ")
    .trim();

  useEffect(() => {
    if (!activeTab) return;
    const tabId = activeTab.id;
    const queries: string[] = [];
    if (/^[6-9]\d{9}$/.test(activeMobileDigits)) queries.push(activeMobileDigits);
    if (activeFullName.length >= 4) queries.push(activeFullName);

    if (queries.length === 0) {
      if (activeTab.duplicates.length > 0) {
        patchTab(tabId, (t) => ({ ...t, duplicates: [] }));
      }
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const seen = new Map<string, DuplicateMatchItem>();
        for (const q of queries) {
          const res = await fetch(`/api/studio/members?q=${encodeURIComponent(q)}&limit=5`, { cache: "no-store" });
          if (!res.ok) continue;
          const j = (await res.json().catch(() => ({}))) as { members?: DuplicateMatchItem[] };
          for (const m of j.members ?? []) {
            if (!seen.has(m.userId)) seen.set(m.userId, m);
          }
        }
        if (!cancelled) {
          patchTab(tabId, (t) => ({ ...t, duplicates: Array.from(seen.values()) }));
        }
      } catch {
        // ignore transient network check error
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeTab?.id, activeMobileDigits, activeFullName, patchTab]);

  const createProfileForTab = useCallback(
    async (tabId: string): Promise<CreatedWorkspaceLink | null> => {
      const current = tabsRef.current.find((t) => t.id === tabId);
      if (!current || current.createdLink) return null;
      if (current.photosPending) {
        toast.info("This item's photos have not loaded from the queue. Re-open it from the Queue first.");
        return null;
      }

      if (
        secondCheckEnabled &&
        staffRole !== "SUPER_ADMIN" &&
        current.queueStatus !== "SECOND_CHECK"
      ) {
        toast.info("Second check before approval is enabled — use 'Submit for 2nd Check' first.");
        return null;
      }

      const missing = getTabMissingReasons(current);
      if (missing.length > 0) {
        toast.error(`${current.title}: ${missing[0]}`);
        return null;
      }

      patchTab(tabId, (t) => ({ ...t, saving: true, error: null }));

      try {
        const res = await fetch("/api/studio/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "single",
            queueItemId: current.queueItemId || undefined,
            sourceFormat: current.format || "Workspace",
            filename: current.filename || "",
            photoCount: current.photos.length,
            row: {
              ...current.coreForm,
              heightCm: current.coreForm.heightCm ? Number(current.coreForm.heightCm) : undefined,
              weightKg: current.coreForm.weightKg ? Number(current.coreForm.weightKg) : undefined,
              subCaste: current.extendedForm.subCaste || undefined,
              religion: current.extendedForm.religion || undefined,
              maritalStatus: current.extendedForm.maritalStatus || undefined,
              maternalGotra: current.extendedForm.maternalGotra || undefined,
              grandmotherGotra: current.extendedForm.grandmotherGotra || undefined,
              complexion: current.extendedForm.complexion || undefined,
              bloodGroup: current.extendedForm.bloodGroup || undefined,
              motherTongue: current.extendedForm.motherTongue || undefined,
              stateSlug: current.extendedForm.stateSlug || undefined,
              nativeCity: current.extendedForm.nativeCity || undefined,
              countryCode: current.extendedForm.countryCode || undefined,
              nriResidencyStatus: current.extendedForm.nriResidencyStatus || undefined,
              ownHouse: current.extendedForm.ownHouse,
              educationTier: current.extendedForm.educationTier || undefined,
              college: current.extendedForm.college || undefined,
              professionSector: current.extendedForm.professionSector || undefined,
              employerName: current.extendedForm.employerName || undefined,
              incomeBracketPersonal: current.extendedForm.incomeBracketPersonal || undefined,
              birthTime: current.extendedForm.birthTime || undefined,
              birthTimeUnknown: current.extendedForm.birthTimeUnknown,
              birthPlace: current.extendedForm.birthPlace || undefined,
              rashi: current.extendedForm.rashi || undefined,
              nakshatra: current.extendedForm.nakshatra || undefined,
              manglikStatus: current.extendedForm.manglikStatus || undefined,
              familyType: current.extendedForm.familyType || undefined,
              fatherOccupation: current.extendedForm.fatherOccupation || undefined,
              motherOccupation: current.extendedForm.motherOccupation || undefined,
              siblingsSummary: current.extendedForm.siblingsSummary || undefined,
              hobbies: current.extendedForm.hobbiesText
                .split(/[,/]+/)
                .map((s) => s.trim())
                .filter((s) => s.length >= 2)
                .slice(0, 8),
              bioShort: current.extendedForm.bioShort || undefined,
              staffNotes: current.staffNotes || undefined,
              leadId: current.leadId || undefined,
            },
          }),
        });

        const j = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          createdLinks?: CreatedWorkspaceLink[];
          skipped?: string[];
          error?: string;
        };

        if (!res.ok || !j.createdLinks?.length) {
          const msg = j.skipped?.[0] ?? j.error ?? "Failed to create profile.";
          patchTab(tabId, (t) => ({ ...t, saving: false, error: msg }));
          toast.error(`${current.title}: ${msg}`);
          return null;
        }

        const created = j.createdLinks[0]!;
        let uploadedPhotos = 0;
        const postSaveTasks: Array<Promise<void>> = [];

        if (created.userId && current.photos.length > 0) {
          const uploadSingle = async (p: ExtractedImageCandidate, isPrimary: boolean) => {
            const fd = new FormData();
            fd.append("file", p.file);
            fd.append("setPrimary", isPrimary ? "true" : "false");
            const up = await fetch(`/api/studio/members/${created.userId}`, {
              method: "POST",
              body: fd,
            }).catch(() => null);
            return Boolean(up?.ok);
          };

          if (await uploadSingle(current.photos[0]!, true)) uploadedPhotos++;
          if (current.photos.length > 1) {
            postSaveTasks.push(
              Promise.all(current.photos.slice(1).map((p) => uploadSingle(p, false))).then((restResults) => {
                uploadedPhotos += restResults.filter(Boolean).length;
              })
            );
          }
        }

        // Persist the original uploaded biodata file (PDF/image <= 3.5 MB) and extracted text concurrently
        if (created.userId) {
          const src = current.sourceFile;
          const canStoreBinary =
            src &&
            src.size > 0 &&
            src.size <= 3.5 * 1024 * 1024 &&
            (/\.(pdf|jpe?g|png|webp)$/i.test(src.name) ||
              ["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(src.type.toLowerCase()));
          if (canStoreBinary) {
            const docFd = new FormData();
            docFd.append("file", src);
            docFd.append("mediaType", "BIODATA_DOC");
            postSaveTasks.push(
              fetch(`/api/studio/members/${created.userId}`, {
                method: "POST",
                body: docFd,
              }).then(() => undefined, () => undefined)
            );
          }
          if (!current.queueItemId && current.rawText.trim().length >= 10) {
            const label = current.filename ? `[${current.filename}]\n` : "";
            postSaveTasks.push(
              fetch(`/api/studio/members/${created.userId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "add_note",
                  category: "BIODATA_SOURCE",
                  note: `${label}${current.rawText.trim()}`.slice(0, 4000),
                }),
              }).then(() => undefined, () => undefined)
            );
          }
        }

        if (postSaveTasks.length > 0) {
          await Promise.all(postSaveTasks);
        }

        const failedPhotos = current.photos.length - uploadedPhotos;
        if (failedPhotos > 0) {
          toast.error(
            `${failedPhotos} photo(s) did not upload for ${created.firstName}. ${
              current.queueItemId ? `Copies are kept on Queue #${current.queueNumber}; ` : ""
            }add them from the member's page.`
          );
        }
        if (current.queueItemId && failedPhotos === 0) {
          // The server approved the item with the account. Its photo copies are released only once all of them arrived.
          await fetch("/api/studio/intake-queue", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "mark_approved", itemId: current.queueItemId }),
          }).catch(() => null);
        }
        setQueueRefreshSignal((n) => n + 1);

        if (current.leadId) {
          void loadPendingLeads();
        }

        const fullCreated: CreatedWorkspaceLink = { ...created, uploadedPhotos };
        patchTab(tabId, (t) => ({
          ...t,
          saving: false,
          checked: true,
          queueStatus: "APPROVED",
          createdLink: fullCreated,
          duplicates: [],
          error: null,
        }));
        setCreatedLinks((prev) => [fullCreated, ...prev]);
        onProfileCreated?.();
        toast.success(
          `Created ${created.firstName} (${created.memberCode})${
            uploadedPhotos > 0 ? ` + ${uploadedPhotos} photo(s)` : ""
          }.`
        );
        return fullCreated;
      } catch {
        patchTab(tabId, (t) => ({ ...t, saving: false, error: "Network error creating biodata." }));
        toast.error(`${current.title}: Network error.`);
        return null;
      }
    },
    [loadPendingLeads, onProfileCreated, patchTab, secondCheckEnabled, staffRole, toast]
  );

  const extractIntoTab = useCallback(
    async (
      tabId: string,
      file: File,
      ocrLanguage: OcrLanguageMode,
      opts: { quiet?: boolean; forceOcr?: boolean } = {}
    ) => {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      const isPdf = ext === "pdf" || file.type === "application/pdf";
      const isImg =
        file.type.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "bmp", "heic", "heif"].includes(ext);

      let pdfBytes: Uint8Array | null = null;
      if (isPdf) {
        pdfBytes = new Uint8Array(await file.arrayBuffer());
      }
      // A preview can be opened in its own tab, so it is only made for a true bitmap, typed by its bytes.
      const preview = isImg ? await viewableCopy(file) : null;
      const imagePreviewUrl = preview?.type.startsWith("image/") ? URL.createObjectURL(preview) : null;

      patchTab(tabId, (t) => ({
        ...t,
        loading: true,
        loadingMessage: `Reading ${file.name}...`,
        pdfBytes,
        imagePreviewUrl: imagePreviewUrl ?? t.imagePreviewUrl,
      }));

      try {
        const res = await extractBiodataFromFile(file, {
          ocrLanguage,
          forceOcr: opts.forceOcr,
          onProgress: (p) => patchTab(tabId, (t) => ({ ...t, loadingMessage: p.message })),
        });
        const parsed = parseBiodataText(res.text, { filenameHint: file.name });
        const mapped = mapParsedBiodataToForms(parsed);
        const tabTitle = [mapped.coreForm.firstName, mapped.coreForm.lastName].filter(Boolean).join(" ") || file.name;

        patchTab(tabId, (t) => ({
          ...t,
          loading: false,
          loadingMessage: "",
          title: tabTitle,
          format: res.format,
          pageCount: res.pageCount ?? (isImg ? 1 : 0),
          usedOcr: res.usedOcr,
          ocrLanguage,
          confidenceNote: res.confidenceNote ?? "",
          rawText: res.text,
          parsed,
          autoFilledKeys: mapped.autoFilledKeys,
          checkKeys: mapped.checkKeys,
          additionalMobiles: parsed.additionalMobiles,
          coreForm: mapped.coreForm,
          extendedForm: mapped.extendedForm,
          staffNotes: mapped.staffNotes,
          // Page scans and images of the biodata itself carry phone numbers and addresses: never attach them by default.
          photos: res.images.some((i) => i.autoSelected)
            ? res.images.filter((i) => i.autoSelected).slice(0, MAX_PHOTOS_PER_TAB)
            : t.photos,
        }));

        if (!opts.quiet) {
          toast.success(
            `Loaded ${tabTitle}: ${parsed.confidence.parsedFieldCount} fields${
              res.images.some((i) => i.autoSelected) ? ` + ${res.images.filter((i) => i.autoSelected).length} photo(s)` : ""
            } (${res.format}).${res.images.some((i) => i.autoSelected) ? "" : " No portrait attached — use Crop or Add."}`
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Could not extract ${file.name}`;
        patchTab(tabId, (t) => ({ ...t, loading: false, loadingMessage: "", error: msg }));
        toast.error(msg);
      }
    },
    [patchTab, toast]
  );

  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      if (incoming.some(isScriptableImage)) {
        toast.error("SVG files are not accepted. Please upload a PDF, Word file or photo.");
      }
      const docOrImgFiles = incoming.filter((f) => !f.name.toLowerCase().endsWith(".csv") && !isScriptableImage(f));
      if (docOrImgFiles.length === 0) {
        if (incoming.every(isScriptableImage)) return;
        toast.info("Drop PDF, Word (.docx/.doc), RTF, or image biodata files to open tabs.");
        return;
      }

      const currentTabs = tabsRef.current;
      const replacePristine = currentTabs.length === 1 && isTabPristine(currentTabs[0]!);
      const room = replacePristine ? MAX_OPEN_TABS : MAX_OPEN_TABS - currentTabs.length;
      if (room <= 0) {
        toast.error(`Maximum ${MAX_OPEN_TABS} open tabs reached — close finished tabs first.`);
        return;
      }

      const accepted = docOrImgFiles.slice(0, room);
      if (accepted.length < docOrImgFiles.length) {
        toast.info(`Opened first ${accepted.length} files (limit ${MAX_OPEN_TABS} open tabs at once).`);
      }

      const newTabs = accepted.map((f) =>
        createEmptyTab({
          title: f.name.replace(/\.[^.]+$/, ""),
          filename: f.name,
          sourceFile: f,
          loading: true,
          loadingMessage: `Queued ${f.name}...`,
        })
      );

      setTabs((prev) => (replacePristine ? newTabs : [...prev, ...newTabs]));
      setActiveTabId(newTabs[0]!.id);
      setTabFilter("all");
      setMobilePane("document");

      const quietBatch = newTabs.length > 1;
      // Fast-lane digital documents concurrently while pre-decoding images/PDFs; internal OCR queue serializes safely.
      const isScanCandidate = (f: File) =>
        f.type.startsWith("image/") || /\.(pdf|jpe?g|png|webp|bmp|heic|heif)$/i.test(f.name);
      const fastTabs = newTabs.filter((t) => t.sourceFile && !isScanCandidate(t.sourceFile));
      const scanTabs = newTabs.filter((t) => t.sourceFile && isScanCandidate(t.sourceFile));

      const runConcurrent = async (list: typeof newTabs, limit: number) => {
        let cursor = 0;
        const workers = Array.from({ length: Math.min(limit, list.length) }, async () => {
          while (cursor < list.length) {
            const next = list[cursor++];
            if (next?.sourceFile) {
              await extractIntoTab(next.id, next.sourceFile, "auto", { quiet: quietBatch });
            }
          }
        });
        await Promise.all(workers);
      };

      await Promise.all([runConcurrent(fastTabs, 4), runConcurrent(scanTabs, 2)]);
      if (quietBatch) {
        toast.success(`Opened ${newTabs.length} biodata tabs cleanly.`);
      }
    },
    [extractIntoTab, toast]
  );

  // Keyboard shortcuts (`Alt+ArrowLeft/Right` switch tabs, `Ctrl+Enter` toggle checked, `Ctrl+S` create profile)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (lightboxIndex !== null || queueOpen) return;
      if (!activeTab) return;

      if (e.altKey && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        const list = tabsRef.current;
        if (list.length < 2) return;
        e.preventDefault();
        const curIdx = list.findIndex((t) => t.id === activeTab.id);
        const nextIdx =
          e.key === "ArrowRight"
            ? (curIdx + 1) % list.length
            : (curIdx - 1 + list.length) % list.length;
        setActiveTabId(list[nextIdx]!.id);
      } else if (e.ctrlKey && e.key === "Enter") {
        e.preventDefault();
        patchTab(activeTab.id, (t) => ({ ...t, checked: !t.checked }));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void createProfileForTab(activeTab.id);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, lightboxIndex, queueOpen, patchTab, createProfileForTab]);

  async function handleAddPhotosToActiveTab(files: FileList | File[]) {
    if (!activeTab) return;
    const room = MAX_PHOTOS_PER_TAB - activeTab.photos.length;
    if (room <= 0) {
      toast.info(`Maximum ${MAX_PHOTOS_PER_TAB} photos attached.`);
      return;
    }
    const added: ExtractedImageCandidate[] = [];
    for (const f of Array.from(files).slice(0, room)) {
      try {
        const cand = await preparePortraitFileCandidate(f, {
          sourceLabel: f.name,
          autoSelected: true,
          score: 90,
        });
        added.push(cand);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : `Skipped ${f.name}`);
      }
    }
    if (added.length > 0) {
      patchTab(activeTab.id, (t) => ({
        ...t,
        photos: [...t.photos, ...added].slice(0, MAX_PHOTOS_PER_TAB),
      }));
      toast.success(`Added ${added.length} portrait photo(s).`);
    }
  }

  function handleMakeMainPhoto(id: string) {
    if (!activeTab) return;
    patchTab(activeTab.id, (t) => {
      const idx = t.photos.findIndex((p) => p.id === id);
      if (idx <= 0) return t;
      const target = t.photos[idx]!;
      return { ...t, photos: [target, ...t.photos.slice(0, idx), ...t.photos.slice(idx + 1)] };
    });
  }

  async function handleRotatePhoto(id: string) {
    if (!activeTab) return;
    const target = activeTab.photos.find((p) => p.id === id);
    if (!target) return;
    const rotated = await rotatePortraitCandidate90(target);
    patchTab(activeTab.id, (t) => ({
      ...t,
      photos: t.photos.map((p) => (p.id === id ? rotated : p)),
    }));
  }

  function handleRemovePhoto(id: string) {
    if (!activeTab) return;
    patchTab(activeTab.id, (t) => ({
      ...t,
      photos: t.photos.filter((p) => p.id !== id),
    }));
  }

  function handleReReadActiveTab(overrideRawText?: string) {
    if (!activeTab) return;
    if (!overrideRawText && activeTab.sourceFile && (activeTab.usedOcr || activeTab.ocrLanguage === "eng+hin")) {
      void extractIntoTab(activeTab.id, activeTab.sourceFile, activeTab.ocrLanguage, { forceOcr: true });
      return;
    }
    const textSource = overrideRawText ?? activeTab.rawText;
    const parsed = parseBiodataText(textSource, {
      filenameHint: activeTab.filename || undefined,
    });
    const mapped = mapParsedBiodataToForms(parsed, activeTab.coreForm.mobile || undefined);
    const title = [mapped.coreForm.firstName, mapped.coreForm.lastName].filter(Boolean).join(" ") || activeTab.title;
    patchTab(activeTab.id, (t) => ({
      ...t,
      rawText: textSource,
      title,
      parsed,
      autoFilledKeys: mapped.autoFilledKeys,
      checkKeys: mapped.checkKeys,
      additionalMobiles: parsed.additionalMobiles,
      coreForm: mapped.coreForm,
      extendedForm: mapped.extendedForm,
      staffNotes: mapped.staffNotes,
    }));
    toast.success(`Parsed ${parsed.confidence.parsedFieldCount} fields cleanly.`);
  }

  function closeTabById(tabId: string) {
    setTabs((prev) => {
      const closing = prev.find((t) => t.id === tabId);
      if (closing?.imagePreviewUrl) URL.revokeObjectURL(closing.imagePreviewUrl);
      const remaining = prev.filter((t) => t.id !== tabId);
      if (remaining.length === 0) {
        const blank = createEmptyTab();
        setActiveTabId(blank.id);
        return [blank];
      }
      if (activeTabId === tabId) {
        const idx = prev.findIndex((t) => t.id === tabId);
        const fallback = remaining[Math.max(0, Math.min(idx, remaining.length - 1))]!;
        setActiveTabId(fallback.id);
      }
      return remaining;
    });
  }

  async function handleBatchSubmitChecked() {
    const readyTabs = tabs.filter(
      (t) => t.checked && !t.createdLink && getTabMissingReasons(t).length === 0
    );
    if (readyTabs.length === 0) {
      toast.info("Tick 'I cross-checked every field with the biodata' on completed tabs first.");
      return;
    }
    setBatchSubmitting(true);
    let okCount = 0;
    for (const tab of readyTabs) {
      const res = await createProfileForTab(tab.id);
      if (res) okCount++;
    }
    setBatchSubmitting(false);
    toast.info(`Batch complete: created ${okCount} of ${readyTabs.length} checked profile(s).`);
  }

  /** Creates the queue item for a tab, or updates it. Returns its id and number, or null after telling the user why. */
  async function persistTabToQueue(tab: BiodataWorkspaceTab): Promise<{ id: string; queueNumber?: number; isNew: boolean } | null> {
    const fields = {
      candidateName: [tab.coreForm.firstName, tab.coreForm.lastName].filter(Boolean).join(" ") || tab.title,
      gender: tab.coreForm.gender,
      age: computeAgeFromDob(tab.coreForm.dob),
      cityLabel: tab.coreForm.citySlug,
      mobile: tab.coreForm.mobile,
      rawText: tab.rawText,
      draftPayload: buildQueueDraftPayload(tab),
    };
    try {
      // While queue photos are still unloaded, leave the stored ones alone.
      const photos = tab.photosPending ? undefined : await queuePhotos(tab.photos);
      const res = await fetch("/api/studio/intake-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          tab.queueItemId
            ? { action: "save_draft", itemId: tab.queueItemId, ...fields, photos }
            : { action: "enqueue", items: [{ filename: tab.filename, sourceFormat: tab.format, ...fields, photos }] }
        ),
      });
      const j = (await res.json().catch(() => ({}))) as { created?: { id: string; queueNumber: number }[]; error?: string };
      if (res.ok && tab.queueItemId) return { id: tab.queueItemId, queueNumber: tab.queueNumber, isNew: false };
      if (res.ok && j.created?.[0]) return { ...j.created[0], isNew: true };
      toast.error(j.error ?? "Failed saving to the Queue.");
    } catch {
      toast.error("Network error saving to the Queue.");
    }
    return null;
  }

  async function saveActiveTabToQueue() {
    if (!activeTab) return;
    setSavingDraft(true);
    try {
      const saved = await persistTabToQueue(activeTab);
      if (!saved) return;
      if (saved.isNew) {
        patchTab(activeTab.id, (t) => ({ ...t, queueItemId: saved.id, queueNumber: saved.queueNumber, queueStatus: "IN_PROGRESS" }));
        toast.success(`Saved to Shared Queue as #${saved.queueNumber}.`);
      } else {
        toast.success(`Saved Queue #${activeTab.queueNumber} draft.`);
      }
      setQueueRefreshSignal((n) => n + 1);
    } finally {
      setSavingDraft(false);
    }
  }

  async function submitActiveTabForSecondCheck() {
    if (!activeTab) return;
    const missing = getTabMissingReasons(activeTab);
    if (missing.length > 0) {
      toast.error(`${activeTab.title}: ${missing[0]}`);
      return;
    }
    setSavingDraft(true);
    try {
      // Save first, so the second checker sees the photos and text as they are now.
      const saved = await persistTabToQueue(activeTab);
      if (!saved) return;
      if (saved.isNew) patchTab(activeTab.id, (t) => ({ ...t, queueItemId: saved.id, queueNumber: saved.queueNumber }));
      const res = await fetch("/api/studio/intake-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_second_check",
          itemId: saved.id,
          candidateName: [activeTab.coreForm.firstName, activeTab.coreForm.lastName].filter(Boolean).join(" ") || activeTab.title,
          gender: activeTab.coreForm.gender,
          age: computeAgeFromDob(activeTab.coreForm.dob),
          cityLabel: activeTab.coreForm.citySlug,
          mobile: activeTab.coreForm.mobile,
          draftPayload: buildQueueDraftPayload(activeTab),
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(j.error ?? "Could not send to 2nd check.");
        return;
      }
      toast.success("Submitted for 2nd review in Shared Queue.");
      setQueueRefreshSignal((n) => n + 1);
      closeTabById(activeTab.id);
    } finally {
      setSavingDraft(false);
    }
  }

  async function confirmRejectActiveTab() {
    if (!rejectingTabId || rejectingRef.current) return;
    const target = tabsRef.current.find((t) => t.id === rejectingTabId);
    if (!target) {
      setRejectingTabId(null);
      return;
    }

    // Do not pollute the shared queue with completely blank unsaved tabs.
    if (!target.queueItemId && isTabPristine(target)) {
      toast.info("Closed empty tab without logging a rejection.");
      setRejectingTabId(null);
      setRejectReasonInput("");
      closeTabById(target.id);
      return;
    }

    rejectingRef.current = true;
    setRejectingBusy(true);
    try {
      const reason = rejectReasonInput.trim() || "Incomplete or unclear biodata";
      if (target.queueItemId) {
        const res = await fetch("/api/studio/intake-queue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reject_item", itemId: target.queueItemId, reason }),
        }).catch(() => null);
        if (!res?.ok) {
          const j = (await res?.json().catch(() => null)) as { error?: string } | null;
          toast.error(j?.error ?? "Could not reject this item.");
          return;
        }
      } else {
        const name = [target.coreForm.firstName, target.coreForm.lastName].filter(Boolean).join(" ") || target.title;
        const enqRes = await fetch("/api/studio/intake-queue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "enqueue",
            items: [
              {
                filename: target.filename,
                sourceFormat: target.format,
                candidateName: name,
                gender: target.coreForm.gender,
                age: computeAgeFromDob(target.coreForm.dob),
                cityLabel: target.coreForm.citySlug,
                mobile: target.coreForm.mobile,
                rawText: target.rawText,
                draftPayload: buildQueueDraftPayload(target),
              },
            ],
          }),
        }).catch(() => null);
        const enq = (await enqRes?.json().catch(() => null)) as { created?: { id: string }[]; error?: string } | null;
        const newId = enq?.created?.[0]?.id;
        if (!enqRes?.ok || !newId) {
          toast.error(enq?.error ?? "Could not log this rejection in the queue.");
          return;
        }
        const rejRes = await fetch("/api/studio/intake-queue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reject_item", itemId: newId, reason }),
        }).catch(() => null);
        if (!rejRes?.ok) {
          // Attach the newly created queue item id so retrying rejects that row instead of creating duplicates.
          patchTab(target.id, (t) => ({ ...t, queueItemId: newId, queueStatus: "TO_CHECK" }));
          const j = (await rejRes?.json().catch(() => null)) as { error?: string } | null;
          toast.error(j?.error ?? "Saved to queue, but failed to mark Rejected. Please retry.");
          return;
        }
      }
      toast.info(`Marked "${target.title}" as Rejected.`);
      setRejectingTabId(null);
      setRejectReasonInput("");
      setQueueRefreshSignal((n) => n + 1);
      closeTabById(target.id);
    } finally {
      rejectingRef.current = false;
      setRejectingBusy(false);
    }
  }

  async function enqueueFilesFromQueueView(fileList: FileList | File[]) {
    const picked = Array.from(fileList);
    if (picked.some(isScriptableImage)) {
      toast.error("SVG files are not accepted. Please upload a PDF, Word file or photo.");
      if (picked.every(isScriptableImage)) return;
    }
    const incoming = picked.filter((f) => !f.name.toLowerCase().endsWith(".csv") && !isScriptableImage(f));
    if (incoming.length === 0) {
      toast.info("Drop PDF, Word, RTF, or image biodata files.");
      return;
    }
    const batch = incoming.slice(0, 25);
    let queuedCount = 0;
    const failed: string[] = [];

    let cursor = 0;
    const workerCount = Math.min(3, batch.length);
    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        while (cursor < batch.length) {
          const file = batch[cursor++];
          if (!file) continue;
          try {
            const extracted = await extractBiodataFromFile(file, { ocrLanguage: "auto" });
            const parsed = parseBiodataText(extracted.text, { filenameHint: file.name });
            const mapped = mapParsedBiodataToForms(parsed);
            const name =
              [mapped.coreForm.firstName, mapped.coreForm.lastName].filter(Boolean).join(" ") ||
              file.name.replace(/\.[^.]+$/, "");
            const item = {
              filename: file.name,
              sourceFormat: extracted.format,
              candidateName: name,
              gender: mapped.coreForm.gender,
              age: computeAgeFromDob(mapped.coreForm.dob),
              cityLabel: mapped.coreForm.citySlug,
              mobile: mapped.coreForm.mobile,
              rawText: extracted.text,
              draftPayload: {
                coreForm: mapped.coreForm,
                extendedForm: mapped.extendedForm,
                staffNotes: mapped.staffNotes,
                autoFilledKeys: mapped.autoFilledKeys,
                checkKeys: mapped.checkKeys,
                additionalMobiles: parsed.additionalMobiles,
              },
              photos: await queuePhotos(extracted.images.filter((i) => i.autoSelected)),
            };
            const res = await fetch("/api/studio/intake-queue", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "enqueue", items: [item] }),
            });
            if (res.ok) queuedCount++;
            else {
              const j = (await res.json().catch(() => null)) as { error?: string } | null;
              failed.push(j?.error ? `${file.name} (${j.error})` : file.name);
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : "";
            failed.push(msg ? `${file.name} (${msg})` : file.name);
          }
        }
      })
    );
    if (failed.length) toast.error(`Not added (${failed.length}): ${failed.slice(0, 5).join(", ")}`);
    if (queuedCount) toast.success(`Added ${queuedCount} biodata item(s) to the Rohini Queue.`);
    setQueueRefreshSignal((n) => n + 1);
  }

  async function hydrateQueueItemsIntoWorkspace(items: HydratedQueueItem[]) {
    if (items.length === 0) return;
    const hydratedTabs = items.map((item) => {
      const dp = item.draftPayload ?? {};
      const coreForm: CoreIntakeFormState = { ...INITIAL_CORE_FORM, ...(dp.coreForm as Partial<CoreIntakeFormState>) };
      const extendedForm: ExtendedIntakeFormState = {
        ...INITIAL_EXTENDED_FORM,
        ...(dp.extendedForm as Partial<ExtendedIntakeFormState>),
      };
      const photos = photosFromQueue(item);
      return createEmptyTab({
        queueItemId: item.id,
        queueNumber: item.queueNumber,
        queueStatus: item.status,
        firstCheckedById: item.firstCheckedById,
        leadId: dp.leadId,
        title: item.candidateName || item.filename || `Queue #${item.queueNumber}`,
        filename: item.filename,
        format: item.sourceFormat || "Queue",
        rawText: item.rawText,
        coreForm,
        extendedForm,
        staffNotes: dp.staffNotes ?? "",
        autoFilledKeys: dp.autoFilledKeys ?? [],
        checkKeys: dp.checkKeys ?? [],
        additionalMobiles: dp.additionalMobiles ?? [],
        photos,
      });
    });

    setTabs((prev) => {
      const existingByQid = new Map(prev.filter((t) => t.queueItemId).map((t) => [t.queueItemId!, t]));
      const replacePristine = prev.length === 1 && isTabPristine(prev[0]!);
      const base = replacePristine ? [] : [...prev];
      for (const ht of hydratedTabs) {
        if (ht.queueItemId && existingByQid.has(ht.queueItemId)) continue;
        if (base.length < MAX_OPEN_TABS) base.push(ht);
      }
      return base.length > 0 ? base : hydratedTabs;
    });
    setActiveTabId(hydratedTabs[0]!.id);
    setSubView("workspace");
    toast.success(`Opened ${hydratedTabs.length} queue item(s) in Workspace tabs.`);
  }

  function openQueueModal() {
    setSelectedLeadIds([]);
    setQueueOpen(true);
    void loadPendingLeads();
    if (queueDialogRef.current && !queueDialogRef.current.open) {
      queueDialogRef.current.showModal();
    }
  }

  function closeQueueModal() {
    setQueueOpen(false);
    if (queueDialogRef.current?.open) queueDialogRef.current.close();
  }

  function importSelectedQueueLeads() {
    const picked = pendingLeads.filter((l) => selectedLeadIds.includes(l.id));
    if (picked.length === 0) return;

    const currentTabs = tabsRef.current;
    const replacePristine = currentTabs.length === 1 && isTabPristine(currentTabs[0]!);
    const room = replacePristine ? MAX_OPEN_TABS : MAX_OPEN_TABS - currentTabs.length;
    if (room <= 0) {
      toast.error(`Maximum ${MAX_OPEN_TABS} open tabs allowed — close finished tabs first.`);
      closeQueueModal();
      return;
    }

    const newTabs = picked.slice(0, room).map((l) => {
      const parts = l.name.trim().split(/\s+/);
      const firstName = parts[0] ?? "";
      const lastName = parts.slice(1).join(" ");
      const citySlug = (l.city ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const rawText = [
        `Name: ${l.name}`,
        `Mobile: ${l.mobile}`,
        l.city ? `City: ${l.city}` : "",
        l.topic ? `Looking for / Topic: ${l.topic}` : "",
        l.message ? `Message: ${l.message}` : "",
        l.staffNotes ? `Staff notes: ${l.staffNotes}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      return createEmptyTab({
        leadId: l.id,
        title: l.name || "Enquiry Lead",
        format: "Leads Queue",
        rawText,
        coreForm: {
          ...INITIAL_CORE_FORM,
          firstName,
          lastName,
          mobile: l.mobile,
          citySlug,
        },
        staffNotes: [l.topic, l.message, l.staffNotes].filter(Boolean).join(" — "),
        autoFilledKeys: ["firstName", ...(lastName ? ["lastName"] : []), "mobile", ...(citySlug ? ["citySlug"] : [])],
        checkKeys: ["gender", "dob"],
      });
    });

    setTabs((prev) => (replacePristine ? newTabs : [...prev, ...newTabs]));
    setActiveTabId(newTabs[0]!.id);
    setTabFilter("all");
    setMobilePane("form");
    closeQueueModal();
    toast.success(`Added ${newTabs.length} enquiry lead(s) into workspace tabs.`);
  }

  const summaryCounts = useMemo(() => {
    let toCheck = 0;
    let needsDetails = 0;
    let created = 0;
    let checkedReady = 0;
    for (const t of tabs) {
      const st = getTabStatus(t);
      if (st === "created") created++;
      else if (st === "needs_details") needsDetails++;
      else if (st === "checked") {
        checkedReady++;
        toCheck++;
      } else if (st === "to_check") {
        toCheck++;
      }
    }
    return { open: tabs.length, toCheck, needsDetails, created, checkedReady };
  }, [tabs]);

  const visibleTabs = useMemo(() => {
    if (tabFilter === "all") return tabs;
    return tabs.filter((t) => {
      const st = getTabStatus(t);
      if (tabFilter === "attention") return st === "needs_details";
      return st === "checked" && !t.createdLink;
    });
  }, [tabs, tabFilter]);

  const activeMissingCount = activeTab ? getTabMissingReasons(activeTab).length : 0;

  return (
    <MotionConfig reducedMotion="user">
      <div
        onDragEnter={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          dragDepthRef.current += 1;
          setDraggingZone(true);
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
        }}
        onDragLeave={() => {
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) setDraggingZone(false);
        }}
        onDrop={(e) => {
          dragDepthRef.current = 0;
          setDraggingZone(false);
          if (e.dataTransfer.files?.length) {
            e.preventDefault();
            void handleUploadFiles(e.dataTransfer.files);
          }
        }}
        className="relative space-y-3"
      >
        {/* Full-Workspace Drag Overlay */}
        {draggingZone && (
          <div className="fixed inset-0 z-40 bg-maroon-deep/45 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
            <div className="bg-cream border-2 border-dashed border-gold rounded-3xl px-8 py-10 text-center shadow-lift max-w-md space-y-2">
              <Upload className="w-8 h-8 text-maroon-deep mx-auto" aria-hidden="true" />
              <div className="font-serif text-xl font-bold text-maroon-deep">
                Drop Biodata Files Anywhere
              </div>
              <p className="text-xs text-[#59464B]">
                Supports PDF, Word (.docx/.doc/.odt), RTF, HTML, WhatsApp text, or photos (up to {MAX_OPEN_TABS} open tabs).
              </p>
            </div>
          </div>
        )}

        {/* Pending Leads Queue Picker Modal (Adapted from justshadi.in "Add from queue") */}
        <dialog
          ref={queueDialogRef}
          aria-label="Open biodata leads from queue"
          onClose={() => setQueueOpen(false)}
          onClick={(e) => {
            if (e.target === queueDialogRef.current) closeQueueModal();
          }}
          className="m-auto p-0 rounded-2xl w-[94vw] max-w-xl bg-cream border border-maroon/20 shadow-lift backdrop:bg-maroon-deep/55"
        >
          <div className="px-4 py-3 border-b border-maroon/12 flex items-center justify-between gap-2 bg-ivory/80">
            <div>
              <h3 className="font-serif text-base font-bold text-maroon-deep">Open Pending Enquiries in Tabs</h3>
              <p className="text-[11px] text-[#59464B]">
                Select families from the Leads CRM queue to pre-fill biodata tabs immediately.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close leads queue"
              onClick={closeQueueModal}
              className="min-h-[34px] min-w-[34px] rounded-full hover:bg-parchment flex items-center justify-center text-maroon-deep"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
            {queueLoading ? (
              <div className="py-10 text-center">
                <Loader2 className="w-5 h-5 animate-spin text-maroon mx-auto" aria-hidden="true" />
              </div>
            ) : pendingLeads.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#59464B]">
                All leads are converted or closed right now. Upload PDF/Word files or use Walk-in Entry.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#59464B]">{pendingLeads.length} pending enquiry(ies)</span>
                  <button
                    type="button"
                    onClick={() => {
                      const room = MAX_OPEN_TABS - (tabs.length === 1 && isTabPristine(tabs[0]!) ? 0 : tabs.length);
                      setSelectedLeadIds(pendingLeads.slice(0, Math.max(1, room)).map((l) => l.id));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-parchment hover:bg-ivory text-maroon-deep font-semibold border border-maroon/15"
                  >
                    Tick all pending
                  </button>
                </div>

                <div className="divide-y divide-maroon/10 border border-maroon/15 rounded-xl bg-ivory overflow-hidden">
                  {pendingLeads.map((lead) => {
                    const checked = selectedLeadIds.includes(lead.id);
                    return (
                      <label
                        key={lead.id}
                        className={`flex items-start gap-3 px-3.5 py-2.5 cursor-pointer text-xs hover:bg-cream transition-colors ${
                          checked ? "bg-[#FDF8EC]" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedLeadIds((prev) =>
                              e.target.checked ? [...prev, lead.id] : prev.filter((id) => id !== lead.id)
                            )
                          }
                          className="mt-0.5 w-4 h-4 accent-maroon shrink-0"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2 font-bold text-maroon-deep">
                            <span>{lead.name}</span>
                            <span className="font-mono text-[11px] font-semibold text-[#59464B]">{lead.mobile}</span>
                            <span className="px-1.5 py-0.5 rounded bg-parchment text-[10px] font-bold">
                              {lead.status}
                            </span>
                          </span>
                          <span className="block text-[11px] text-[#59464B] truncate mt-0.5">
                            {[lead.city, lead.topic, lead.message].filter(Boolean).join(" · ") || "Walk-in / Callback"}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="px-4 py-3 border-t border-maroon/12 bg-ivory/80 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeQueueModal}
              className="min-h-[36px] px-3.5 rounded-xl border border-maroon/20 bg-cream text-xs font-semibold text-maroon-deep"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedLeadIds.length === 0}
              onClick={importSelectedQueueLeads}
              className="min-h-[36px] px-4 rounded-xl bg-maroon-deep text-ivory hover:bg-maroon text-xs font-bold disabled:opacity-45"
            >
              Open Ticked ({selectedLeadIds.length})
            </button>
          </div>
        </dialog>

        {/* Clean Top Sub-View Mode Strip + Unified Command Header */}
        {subView === "queue" ? (
          <BiodataQueueView
            staffRole={staffRole}
            refreshSignal={queueRefreshSignal}
            onOpenWorkspace={() => setSubView("workspace")}
            onEnqueueFiles={enqueueFilesFromQueueView}
            onHydrateItemsIntoWorkspace={hydrateQueueItemsIntoWorkspace}
            onOpenMember={onOpenMember}
            onSecondCheckChanged={(enabled) => setSecondCheckEnabled(enabled)}
            onQueueMetaChanged={(pending, sc) => {
              setQueuePendingCount(pending);
              setSecondCheckEnabled(sc);
            }}
          />
        ) : (
        <>
        <section className="bg-cream border border-maroon/15 rounded-2xl p-3 sm:px-4 sm:py-3 shadow-sm space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-maroon-deep">
                Biodata Workspace
              </h2>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#542C3D] tabular-nums">
                <span>
                  <strong className="text-maroon-deep">{summaryCounts.open}</strong> open
                </span>
                <span>
                  <strong className="text-gold-dark">{summaryCounts.toCheck}</strong> to check
                </span>
                <span>
                  <strong className="text-red-800">{summaryCounts.needsDetails}</strong> needs details
                </span>
                <span>
                  <strong className="text-emerald-800">{summaryCounts.created}</strong> profile created
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSubView("queue")}
                className="min-h-[34px] px-3 rounded-xl border border-maroon/25 bg-ivory hover:bg-parchment text-xs font-semibold text-maroon-deep inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Queue</span>
                {queuePendingCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-maroon-deep text-ivory text-[10px] font-bold tabular-nums">
                    {queuePendingCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={openQueueModal}
                className="min-h-[34px] px-3 rounded-xl border border-maroon/20 bg-ivory hover:bg-parchment text-xs font-semibold text-maroon-deep inline-flex items-center gap-1.5 transition-colors"
              >
                <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                <span>From Leads</span>
                {pendingLeads.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-gold-soft/75 text-maroon-deep text-[10px] font-bold tabular-nums">
                    {pendingLeads.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (tabs.length >= MAX_OPEN_TABS) {
                    toast.error(`Maximum ${MAX_OPEN_TABS} open tabs allowed.`);
                    return;
                  }
                  const blank = createEmptyTab();
                  setTabs((prev) => [...prev, blank]);
                  setActiveTabId(blank.id);
                  setTabFilter("all");
                  setMobilePane("document");
                }}
                className="min-h-[34px] px-3 rounded-xl border border-maroon/20 bg-ivory hover:bg-parchment text-xs font-semibold text-maroon-deep inline-flex items-center gap-1.5 transition-colors"
              >
                <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" /> Walk-in Entry
              </button>

              <label
                title="Drop biodata files anywhere on screen or click to browse PDF, Word, RTF, HTML, or photos"
                className="cursor-pointer min-h-[34px] px-3 rounded-xl border border-maroon/25 bg-cream hover:bg-ivory text-xs font-semibold text-maroon-deep inline-flex items-center gap-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" /> Add biodata files
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={BIODATA_ACCEPT}
                  aria-label="Upload Biodata File"
                  onChange={(e) => {
                    if (e.target.files?.length) void handleUploadFiles(e.target.files);
                    e.target.value = "";
                  }}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                disabled={batchSubmitting || summaryCounts.checkedReady === 0}
                onClick={() => void handleBatchSubmitChecked()}
                className="min-h-[34px] px-3.5 rounded-xl bg-maroon-deep text-ivory hover:bg-maroon text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-45"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {batchSubmitting ? "Submitting..." : `Submit checked (${summaryCounts.checkedReady})`}
              </button>
            </div>
          </div>

          {/* Open Biodata Tab Strip */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div role="group" aria-label="Open biodata tabs" className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1">
              {visibleTabs.map((t, idx) => {
                const active = activeTab?.id === t.id;
                const st = getTabStatus(t);
                const missingCount = getTabMissingReasons(t).length;
                const meta = formatTabSummaryMeta({
                  coreForm: t.coreForm,
                  loading: t.loading,
                  createdLink: t.createdLink,
                  checked: t.checked,
                  missingCount,
                });
                const displayName =
                  [t.coreForm.firstName, t.coreForm.lastName].filter(Boolean).join(" ") || t.title;
                const thumbPhoto = t.photos[0];

                return (
                  <div
                    key={t.id}
                    className={`group shrink-0 inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-all ${
                      active
                        ? "bg-ivory border-maroon-deep ring-1 ring-maroon-deep shadow-sm"
                        : "bg-ivory/60 border-maroon/15 hover:border-maroon/35 hover:bg-ivory"
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveTabId(t.id)}
                      className="flex items-center gap-2 text-left"
                    >
                      {thumbPhoto && st !== "loading" ? (
                        <span className="relative w-6 h-6 rounded-full overflow-hidden border border-gold/60 shrink-0 bg-parchment">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={thumbPhoto.dataUrl} alt="" className="w-full h-full object-cover object-top" />
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                            st === "created"
                              ? "bg-emerald-100 text-emerald-900"
                              : st === "checked"
                                ? "bg-emerald-700 text-white"
                                : st === "needs_details"
                                  ? "bg-red-100 text-red-900"
                                  : st === "loading"
                                    ? "bg-parchment text-maroon-deep"
                                    : "bg-gold-soft/60 text-maroon-deep"
                          }`}
                        >
                          {st === "loading" ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : st === "created" || st === "checked" ? (
                            <Check className="w-3 h-3" />
                          ) : st === "needs_details" ? (
                            <AlertCircle className="w-3 h-3" />
                          ) : (
                            idx + 1
                          )}
                        </span>
                      )}

                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-maroon-deep truncate max-w-[130px] leading-tight">
                          {displayName}
                        </span>
                        <span className="block text-[10px] text-[#59464B] whitespace-nowrap leading-tight">
                          {meta.ageGenderTag} · {meta.statusText}
                          {t.duplicates.length > 0 && !t.createdLink ? " · Dup?" : ""}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label={`Close tab ${displayName}`}
                      onClick={() => closeTabById(t.id)}
                      className="w-5 h-5 rounded-full hover:bg-maroon/10 text-[#59464B] hover:text-maroon-deep flex items-center justify-center shrink-0"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="hidden xl:flex items-center gap-2 shrink-0 text-[10px] text-[#59464B]">
              <span>Alt+←/→ tabs · Ctrl+S save · Ctrl+Enter check</span>
              {summaryCounts.created > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const kept = tabs.filter((t) => !t.createdLink);
                    if (kept.length === 0) {
                      const blank = createEmptyTab();
                      setTabs([blank]);
                      setActiveTabId(blank.id);
                    } else {
                      setTabs(kept);
                      if (!kept.some((t) => t.id === activeTab?.id)) setActiveTabId(kept[0]!.id);
                    }
                  }}
                  className="px-2 py-1 rounded-lg border border-maroon/20 bg-ivory hover:bg-parchment font-semibold text-maroon-deep"
                >
                  Close finished tabs
                </button>
              )}
            </div>
          </div>

          {(tabs.length > 3 || summaryCounts.created > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-maroon/10 text-[11px]">
              <div className="flex items-center gap-1.5">
                {tabs.length > 3 &&
                  (
                    [
                      { id: "all", label: `All (${tabs.length})` },
                      { id: "attention", label: `Needs details (${summaryCounts.needsDetails})` },
                      { id: "ready", label: `Checked (${summaryCounts.checkedReady})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTabFilter(f.id)}
                      className={`px-2 py-0.5 rounded-full font-semibold transition-colors ${
                        tabFilter === f.id
                          ? "bg-maroon-deep text-ivory"
                          : "bg-ivory text-[#59464B] hover:text-maroon-deep border border-maroon/15"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
              </div>

              {summaryCounts.created > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const kept = tabs.filter((t) => !t.createdLink);
                    if (kept.length === 0) {
                      const blank = createEmptyTab();
                      setTabs([blank]);
                      setActiveTabId(blank.id);
                    } else {
                      setTabs(kept);
                      if (!kept.some((t) => t.id === activeTab?.id)) setActiveTabId(kept[0]!.id);
                    }
                  }}
                  className="xl:hidden px-2.5 py-1 rounded-lg border border-maroon/20 bg-ivory hover:bg-parchment font-semibold text-maroon-deep"
                >
                  Close finished tabs
                </button>
              )}
            </div>
          )}
        </section>

        {/* Actionable Duplicate Warning Banner (click to compare inside Member Inspector Drawer!) */}
        {activeTab && activeTab.duplicates.length > 0 && !activeTab.createdLink && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
            <div className="flex flex-wrap items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span className="font-bold">Possible duplicate:</span>
              {activeTab.duplicates.map((d) => (
                <button
                  key={d.userId}
                  type="button"
                  onClick={() => onOpenMember?.(d.userId)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 font-semibold text-amber-950 transition-colors"
                >
                  <span>
                    {d.firstName} {d.lastName} ({d.memberCode}
                    {d.citySlug ? ` · ${d.citySlug}` : ""})
                  </span>
                  {onOpenMember && <ExternalLink className="w-3 h-3 text-amber-800" aria-hidden="true" />}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => patchTab(activeTab.id, (t) => ({ ...t, duplicates: [] }))}
              className="text-[11px] font-semibold underline text-amber-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mobile/Tablet View Switcher (< 1024px) */}
        {activeTab && (
          <div
            role="tablist"
            aria-label="Mobile workspace view"
            className="lg:hidden grid grid-cols-3 p-1 rounded-2xl bg-parchment border border-maroon/15"
          >
            {(
              [
                { id: "document", label: "Document" },
                { id: "photos", label: `Photos (${activeTab.photos.length})` },
                {
                  id: "form",
                  label: activeMissingCount > 0 ? `Verify (${activeMissingCount})` : "Verify Form",
                },
              ] as const
            ).map((pane) => {
              const active = mobilePane === pane.id;
              return (
                <button
                  key={pane.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMobilePane(pane.id)}
                  className={`relative min-h-[38px] px-2 rounded-xl text-xs font-bold transition-colors ${
                    active ? "text-maroon-deep" : "text-[#59464B]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-cockpit-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 bg-cream rounded-xl border border-maroon/15 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{pane.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Golden 5 : 7 Split Workspace — Sticky Left Document + Generous Comfortable Natural-Height Right Form! */}
        {activeTab && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left (5 cols): Sticky Viewport-Height Document Viewer */}
            <div
              className={`${
                mobilePane === "document" ? "block" : "hidden"
              } lg:block lg:col-span-5 lg:sticky lg:top-[64px] lg:h-[calc(100vh-88px)] lg:min-h-[500px]`}
            >
              <BiodataDocumentPane
                tab={activeTab}
                cropSignal={cropSignal}
                onChangeRawText={(rawText) => patchTab(activeTab.id, (t) => ({ ...t, rawText }))}
                onChangeOcrLanguage={(ocrLanguage) => patchTab(activeTab.id, (t) => ({ ...t, ocrLanguage }))}
                onReRead={(overrideRawText) => handleReReadActiveTab(overrideRawText)}
                onAddCroppedPhoto={(cand) => {
                  patchTab(activeTab.id, (t) => ({
                    ...t,
                    photos: [cand, ...t.photos].slice(0, MAX_PHOTOS_PER_TAB),
                  }));
                  toast.success("Cropped portrait added as Main photo.");
                }}
                onBrowseFiles={() => fileInputRef.current?.click()}
                onOpenQueueModal={openQueueModal}
                onErrorToast={(msg) => toast.error(msg)}
              />
            </div>

            {/* Right (7 cols): Full Spacious Photos Strip + Natural Flowing Form + Sticky Bottom Dock */}
            <div
              className={`${
                mobilePane === "photos" || mobilePane === "form" ? "block" : "hidden"
              } lg:block lg:col-span-7 space-y-4`}
            >
              <div className={`${mobilePane === "photos" ? "block" : "hidden"} lg:block`}>
                <BiodataPhotosCard
                  photos={activeTab.photos}
                  maxPhotos={MAX_PHOTOS_PER_TAB}
                  canCropFromDoc={Boolean(activeTab.pdfBytes || activeTab.imagePreviewUrl)}
                  onEnlarge={(idx) => setLightboxIndex(idx)}
                  onMakeMain={handleMakeMainPhoto}
                  onRemove={handleRemovePhoto}
                  onAddFiles={(fl) => void handleAddPhotosToActiveTab(fl)}
                  onTriggerCrop={() => {
                    setCropSignal((n) => n + 1);
                    setMobilePane("document");
                  }}
                />
              </div>

              <div className={`${mobilePane === "form" ? "block" : "hidden"} lg:block`}>
                <BiodataTabFormPane
                  tab={activeTab}
                  staffRole={staffRole}
                  staffUserId={staffUserId}
                  secondCheckEnabled={secondCheckEnabled}
                  savingDraft={savingDraft}
                  onPatchCore={(key: keyof CoreIntakeFormState, val) =>
                    patchTab(activeTab.id, (t) => ({
                      ...t,
                      error: null,
                      coreForm: { ...t.coreForm, [key]: val },
                    }))
                  }
                  onSetExtended={(updater) =>
                    patchTab(activeTab.id, (t) => ({
                      ...t,
                      error: null,
                      extendedForm:
                        typeof updater === "function"
                          ? (updater as (prev: ExtendedIntakeFormState) => ExtendedIntakeFormState)(t.extendedForm)
                          : updater,
                    }))
                  }
                  onMarkFieldVerified={(fieldKey) =>
                    patchTab(activeTab.id, (t) => {
                      if (!t.autoFilledKeys.includes(fieldKey) && !t.checkKeys.includes(fieldKey)) return t;
                      return {
                        ...t,
                        autoFilledKeys: t.autoFilledKeys.filter((k) => k !== fieldKey),
                        checkKeys: t.checkKeys.filter((k) => k !== fieldKey),
                      };
                    })
                  }
                  onChangeStaffNotes={(staffNotes) => patchTab(activeTab.id, (t) => ({ ...t, staffNotes }))}
                  onToggleChecked={() => patchTab(activeTab.id, (t) => ({ ...t, checked: !t.checked }))}
                  onSubmitSingle={() => void createProfileForTab(activeTab.id)}
                  onSubmitSecondCheck={() => void submitActiveTabForSecondCheck()}
                  onSaveDraftToQueue={() => void saveActiveTabToQueue()}
                  onRejectTab={() => {
                    setRejectReasonInput("");
                    setRejectingTabId(activeTab.id);
                  }}
                  onDiscardTab={() => closeTabById(activeTab.id)}
                  onAddPhotoFiles={(fl) => void handleAddPhotosToActiveTab(fl)}
                  onRemovePhoto={handleRemovePhoto}
                  onOpenMember={onOpenMember}
                  onDismissError={() => patchTab(activeTab.id, (t) => ({ ...t, error: null }))}
                  onCopyText={(text, label) => {
                    void navigator.clipboard.writeText(text).catch(() => {});
                    toast.info(`Copied ${label}.`);
                  }}
                  onHindiKeyboardWarning={() => {
                    const now = Date.now();
                    if (now - hindiWarnedAtRef.current > 8000) {
                      hindiWarnedAtRef.current = now;
                      toast.warning("Hindi keyboard active — press Windows + Space (or Alt + Shift) for English.");
                    }
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Created Activation Links Summary */}
        {createdLinks.length > 0 && (
          <section className="bg-emerald-50 border border-emerald-300 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-base font-bold text-emerald-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Generated 48-Hour Family Activation Links (
                {createdLinks.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  const text = createdLinks
                    .map((c) => `${c.firstName} (${c.memberCode}): ${c.activationUrl}`)
                    .join("\n");
                  void navigator.clipboard.writeText(text).catch(() => {});
                  toast.info("All activation links copied.");
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-800 text-white text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copy All Links
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {createdLinks.map((c, idx) => (
                <div
                  key={`${c.memberCode}-${idx}`}
                  className="p-2.5 rounded-xl bg-white border border-emerald-200 flex flex-wrap justify-between gap-2"
                >
                  <span className="font-semibold text-emerald-950">
                    {c.firstName} ({c.memberCode}) · {c.mobile}
                  </span>
                  <span className="font-mono text-[11px] break-all text-emerald-800 select-all">
                    {c.activationUrl}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Enlarged Photo Lightbox Modal */}
        {activeTab && (
          <PhotoLightboxModal
            photos={activeTab.photos}
            activeIndex={lightboxIndex}
            onClose={() => setLightboxIndex(null)}
            onChangeIndex={(idx) => setLightboxIndex(idx)}
            onMakeMain={handleMakeMainPhoto}
            onRotateRight={(id) => void handleRotatePhoto(id)}
            onRemove={handleRemovePhoto}
          />
        )}

        {rejectingTabId && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reject biodata reason"
            className="fixed inset-0 z-50 bg-maroon-deep/75 flex items-center justify-center p-4"
            onClick={() => {
              if (!rejectingBusy) setRejectingTabId(null);
            }}
          >
            <div
              className="w-full max-w-md bg-cream border border-maroon/20 rounded-2xl p-5 space-y-3 shadow-2xl text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-serif text-lg font-bold text-maroon-deep">Reject Biodata</h3>
              <p className="text-[#59464B]">Logs rejection reason into the Shared Queue history and closes this tab.</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Incomplete biodata details / missing DOB",
                  "Duplicate profile already on JustShadi",
                  "Unusable or unreadable scanned file",
                  "Phone number invalid or unreachable",
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectReasonInput(preset)}
                    className="px-2.5 py-1 rounded-full bg-ivory border border-maroon/15 text-[11px] font-medium text-maroon-deep"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                aria-label="Reason for rejecting biodata"
                rows={2}
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="Reason for rejecting this biodata..."
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={rejectingBusy}
                  onClick={() => setRejectingTabId(null)}
                  className="min-h-[38px] px-4 rounded-full border border-maroon/20 bg-ivory font-semibold text-maroon-deep disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={rejectingBusy}
                  onClick={() => void confirmRejectActiveTab()}
                  className="min-h-[38px] px-4 rounded-full bg-red-800 text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {rejectingBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  {rejectingBusy ? "Rejecting..." : "Confirm Reject"}
                </button>
              </div>
            </div>
          </div>
        )}
        </>
        )}
      </div>
    </MotionConfig>
  );
}
