"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig, motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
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
  rotatePortraitCandidate90,
} from "@/lib/biodata-extract/index";
import type { ExtractedImageCandidate, OcrLanguageMode } from "@/lib/biodata-extract/types";
import { parseBiodataText } from "@/lib/biodata-parser";
import {
  INITIAL_CORE_FORM,
  formatTabSummaryMeta,
  mapParsedBiodataToForms,
} from "@/lib/biodata-tab-mapper";
import { BiodataDocumentPane } from "./BiodataDocumentPane";
import { BiodataPhotosCard } from "./BiodataPhotosCard";
import { BiodataTabFormPane } from "./BiodataTabFormPane";
import {
  getTabMissingReasons,
  getTabStatus,
  type BiodataWorkspaceTab,
  type CoreIntakeFormState,
  type CreatedWorkspaceLink,
  type DuplicateMatchItem,
} from "./biodataWorkspaceTypes";
import { INITIAL_EXTENDED_FORM, type ExtendedIntakeFormState } from "./ExtendedIntakeFields";
import { PhotoLightboxModal } from "./PhotoLightboxModal";
import type { IntakeDraftPrefill, StudioLeadsResponse } from "./studioTypes";

type StudioLeadItem = StudioLeadsResponse["leads"][number];

const MAX_OPEN_TABS = 25;
const MAX_PHOTOS_PER_TAB = 12;
const ACCEPTED_EXTENSIONS = ".pdf,.docx,.doc,.rtf,.odt,.txt,.html,.htm,image/*";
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
    ocrLanguage: "eng",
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

export function StudioIntakeTab({
  prefill,
  onOpenMember,
  onProfileCreated,
}: {
  prefill?: IntakeDraftPrefill | null;
  onOpenMember?: (userId: string) => void;
  onProfileCreated?: () => void;
}) {
  const { toast } = useToast();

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
        })
      );
      setTabs(restored);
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
    return () => {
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

  useEffect(() => {
    void loadPendingLeads();
  }, [loadPendingLeads]);

  // Lead -> Intake prefill cleanly opens/replaces pristine tab
  useEffect(() => {
    if (!prefill) return;
    const citySlug = prefill.citySlug
      ? prefill.citySlug.toLowerCase().replace(/[^a-z0-9]+/g, "-")
      : "new-delhi";
    const freshTab = createEmptyTab({
      title: [prefill.firstName, prefill.lastName].filter(Boolean).join(" ") || "Lead Biodata",
      coreForm: {
        ...INITIAL_CORE_FORM,
        firstName: prefill.firstName ?? "",
        lastName: prefill.lastName ?? "",
        mobile: prefill.mobile ?? "",
        citySlug,
      },
      staffNotes: prefill.notes ?? "",
    });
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
        if (created.userId && current.photos.length > 0) {
          const uploadSingle = async (p: ExtractedImageCandidate, isPrimary: boolean) => {
            const fd = new FormData();
            fd.append("file", p.file);
            fd.append("visibility", "ALL_SIGNED_IN");
            fd.append("setPrimary", isPrimary ? "true" : "false");
            const up = await fetch(`/api/studio/members/${created.userId}`, {
              method: "POST",
              body: fd,
            }).catch(() => null);
            return Boolean(up?.ok);
          };

          if (await uploadSingle(current.photos[0]!, true)) uploadedPhotos++;
          if (current.photos.length > 1) {
            const restResults = await Promise.all(
              current.photos.slice(1).map((p) => uploadSingle(p, false))
            );
            uploadedPhotos += restResults.filter(Boolean).length;
          }
        }

        const fullCreated: CreatedWorkspaceLink = { ...created, uploadedPhotos };
        patchTab(tabId, (t) => ({
          ...t,
          saving: false,
          checked: true,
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
    [onProfileCreated, patchTab, toast]
  );

  const extractIntoTab = useCallback(
    async (tabId: string, file: File, ocrLanguage: OcrLanguageMode, opts: { quiet?: boolean } = {}) => {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      const isPdf = ext === "pdf" || file.type === "application/pdf";
      const isImg =
        file.type.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "bmp", "heic", "heif"].includes(ext);

      let pdfBytes: Uint8Array | null = null;
      if (isPdf) {
        pdfBytes = new Uint8Array(await file.arrayBuffer());
      }
      const imagePreviewUrl = isImg ? URL.createObjectURL(file) : null;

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
          photos: res.images.length > 0 ? res.images.slice(0, MAX_PHOTOS_PER_TAB) : t.photos,
        }));

        if (!opts.quiet) {
          toast.success(
            `Loaded ${tabTitle}: ${parsed.confidence.parsedFieldCount} fields${
              res.images.length > 0 ? ` + ${res.images.length} photo(s)` : ""
            } (${res.format}).`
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

      const docOrImgFiles = incoming.filter((f) => !f.name.toLowerCase().endsWith(".csv"));
      if (docOrImgFiles.length === 0) {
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
      for (const tab of newTabs) {
        if (tab.sourceFile) {
          await extractIntoTab(tab.id, tab.sourceFile, "eng", { quiet: quietBatch });
        }
      }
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
    if (!overrideRawText && activeTab.sourceFile && activeTab.usedOcr) {
      void extractIntoTab(activeTab.id, activeTab.sourceFile, activeTab.ocrLanguage);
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
      const citySlug = (l.city || "new-delhi").toLowerCase().replace(/[^a-z0-9]+/g, "-");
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
        autoFilledKeys: ["firstName", ...(lastName ? ["lastName"] : []), "mobile", "citySlug"],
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

        {/* Clean Unified Command & Tab Header (zero CSV clutter!) */}
        <section className="bg-cream border border-maroon/15 rounded-2xl p-3 sm:px-4 sm:py-3 shadow-sm space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-maroon-deep">
                Biodata Workspace
              </h2>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#4E3B41] tabular-nums">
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
                onClick={openQueueModal}
                className="min-h-[34px] px-3 rounded-xl border border-maroon/20 bg-ivory hover:bg-parchment text-xs font-semibold text-maroon-deep inline-flex items-center gap-1.5 transition-colors"
              >
                <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                <span>From Queue</span>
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
                  accept={ACCEPTED_EXTENSIONS}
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
            <div role="tablist" aria-label="Open biodata tabs" className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1">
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
                      role="tab"
                      aria-selected={active}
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
                  onPatchCore={(key: keyof CoreIntakeFormState, val) =>
                    patchTab(activeTab.id, (t) => ({
                      ...t,
                      coreForm: { ...t.coreForm, [key]: val },
                    }))
                  }
                  onSetExtended={(updater) =>
                    patchTab(activeTab.id, (t) => ({
                      ...t,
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
                  onDiscardTab={() => closeTabById(activeTab.id)}
                  onAddPhotoFiles={(fl) => void handleAddPhotosToActiveTab(fl)}
                  onRemovePhoto={handleRemovePhoto}
                  onOpenMember={onOpenMember}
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
      </div>
    </MotionConfig>
  );
}
