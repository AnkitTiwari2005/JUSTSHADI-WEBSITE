"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig, motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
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
import type { IntakeDraftPrefill } from "./studioTypes";

const MAX_OPEN_TABS = 25;
const MAX_PHOTOS_PER_TAB = 12;
const ACCEPTED_EXTENSIONS = ".pdf,.docx,.doc,.rtf,.odt,.txt,.csv,.html,.htm,image/*";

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

export function StudioIntakeTab({ prefill }: { prefill?: IntakeDraftPrefill | null }) {
  const { toast } = useToast();

  const [tabs, setTabs] = useState<BiodataWorkspaceTab[]>(() => [createEmptyTab({ id: "tab-initial" })]);
  const [activeTabId, setActiveTabId] = useState<string>("tab-initial");
  const [tabFilter, setTabFilter] = useState<"all" | "attention" | "ready">("all");
  const [mobilePane, setMobilePane] = useState<"document" | "photos" | "form">("document");
  const [draggingZone, setDraggingZone] = useState(false);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [cropSignal, setCropSignal] = useState(0);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    "first_name,last_name,gender,dob,mobile,community_slug,own_gotra,city_slug,height_cm,education,occupation,diet\n"
  );
  const [csvSubmitting, setCsvSubmitting] = useState(false);

  const [createdLinks, setCreatedLinks] = useState<CreatedWorkspaceLink[]>([]);
  const [skippedRows, setSkippedRows] = useState<string[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;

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
          if (j.skipped?.length) setSkippedRows((prev) => [...j.skipped!, ...prev]);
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
          error: null,
        }));
        setCreatedLinks((prev) => [fullCreated, ...prev]);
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
    [patchTab, toast]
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

      const csvFiles = incoming.filter((f) => f.name.toLowerCase().endsWith(".csv"));
      const docOrImgFiles = incoming.filter((f) => !f.name.toLowerCase().endsWith(".csv"));

      if (csvFiles.length > 0) {
        const text = await csvFiles[0]!.text();
        setCsvText(text);
        setCsvOpen(true);
        toast.info(`Loaded ${csvFiles[0]!.name} into CSV Bulk Importer below.`);
      }

      if (docOrImgFiles.length === 0) return;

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
      if (lightboxIndex !== null) return;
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
  }, [activeTab, lightboxIndex, patchTab, createProfileForTab]);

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
    toast.success(`Parsed ${parsed.confidence.parsedFieldCount} fields from text.`);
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

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setCsvSubmitting(true);
    try {
      const res = await fetch("/api/studio/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "csv", csvText }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        importedCount?: number;
        createdLinks?: CreatedWorkspaceLink[];
        skipped?: string[];
        error?: string;
      };
      if (!res.ok) {
        if (j.skipped?.length) setSkippedRows(j.skipped);
        toast.error(j.error ?? "CSV import failed.");
        return;
      }
      setCreatedLinks((prev) => [...(j.createdLinks ?? []), ...prev]);
      setSkippedRows(j.skipped ?? []);
      toast.success(`Imported ${j.importedCount ?? 0} profiles (${j.skipped?.length ?? 0} skipped).`);
    } catch {
      toast.error("Network error running CSV import.");
    } finally {
      setCsvSubmitting(false);
    }
  };

  const downloadCsvSample = () => {
    const sample =
      "first_name,last_name,gender,dob,mobile,community_slug,own_gotra,maternal_gotra,marital_status,city_slug,height_cm,education,occupation,income,diet\n" +
      "Ananya,Singhal,bride,1998-08-19,9811200011,agarwal,Singhal,Bansal,never_married,rohini,163,MBA IIM,Finance Manager,22 LPA,pure_veg\n";
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "justshadi-biodata-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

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
        {/* Full-Workspace Drag Overlay (only appears while dragging files — saves 90px idle space) */}
        {draggingZone && (
          <div className="fixed inset-0 z-40 bg-maroon-deep/45 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
            <div className="bg-cream border-2 border-dashed border-gold rounded-3xl px-8 py-10 text-center shadow-lift max-w-md space-y-2">
              <Upload className="w-8 h-8 text-maroon-deep mx-auto" aria-hidden="true" />
              <div className="font-serif text-xl font-bold text-maroon-deep">
                Drop Biodata Files Anywhere
              </div>
              <p className="text-xs text-[#59464B]">
                Supports PDF, Word (.docx/.doc/.odt), RTF, HTML, WhatsApp text, CSV, or photos (up to {MAX_OPEN_TABS} open tabs).
              </p>
            </div>
          </div>
        )}

        {/* Unified Compact Cockpit Header + Multi-Tab Strip */}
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

              <button
                type="button"
                onClick={() => setCsvOpen((v) => !v)}
                className="min-h-[34px] px-3 rounded-xl border border-maroon/20 bg-ivory hover:bg-parchment text-xs font-semibold text-maroon-deep inline-flex items-center gap-1.5 transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                CSV Bulk
                {csvOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              <label
                title="Drop biodata files anywhere on screen or click to browse PDF, Word, RTF, HTML, CSV, or photos"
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

          {/* Optional batch filter & mobile actions when multiple tabs are open */}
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

        {/* Possible Duplicate Warning Banner */}
        {activeTab && activeTab.duplicates.length > 0 && !activeTab.createdLink && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong>Possible duplicate:</strong>{" "}
                {activeTab.duplicates
                  .map(
                    (d) =>
                      `${d.firstName} ${d.lastName} (${d.memberCode}${d.citySlug ? ` · ${d.citySlug}` : ""}${
                        d.blueShieldVerified ? " · Verified" : ""
                      })`
                  )
                  .join(" · ")}
              </div>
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

        {/* Mobile/Tablet View Switcher (< 1024px) eliminating infinite scroll fatigue */}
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

        {/* Locked Desktop/Laptop Split Cockpit (`lg:` 1024px+ fits cleanly inside 1280x720 without outer scroll!) */}
        {activeTab && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch lg:h-[calc(100vh-228px)] lg:min-h-[450px]">
            {/* Left: Independent Document Viewer */}
            <div
              className={`${
                mobilePane === "document" ? "block" : "hidden"
              } lg:block lg:col-span-6 lg:h-full lg:min-h-0`}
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
                onErrorToast={(msg) => toast.error(msg)}
              />
            </div>

            {/* Right: Compact Photos Filmstrip + Independent Form + Sticky Verification Dock */}
            <div
              className={`${
                mobilePane === "photos" || mobilePane === "form" ? "flex" : "hidden"
              } lg:flex lg:col-span-6 flex-col gap-3 lg:h-full lg:min-h-0`}
            >
              <div className={`${mobilePane === "photos" ? "block" : "hidden"} lg:block shrink-0`}>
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

              <div
                className={`${
                  mobilePane === "form" ? "flex" : "hidden"
                } lg:flex flex-col lg:flex-1 lg:min-h-0`}
              >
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
                  onChangeStaffNotes={(staffNotes) => patchTab(activeTab.id, (t) => ({ ...t, staffNotes }))}
                  onToggleChecked={() => patchTab(activeTab.id, (t) => ({ ...t, checked: !t.checked }))}
                  onSubmitSingle={() => void createProfileForTab(activeTab.id)}
                  onDiscardTab={() => closeTabById(activeTab.id)}
                  onAddPhotoFiles={(fl) => void handleAddPhotosToActiveTab(fl)}
                  onRemovePhoto={handleRemovePhoto}
                  onCopyActivationUrl={(url) => {
                    void navigator.clipboard.writeText(url).catch(() => {});
                    toast.info("Activation link copied.");
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Optional CSV Bulk Importer Accordion */}
        {csvOpen && (
          <form onSubmit={handleCsvImport} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-bold text-maroon-deep">
                CSV Bulk Biodata Import (Up to 250 Rows)
              </h3>
              <button
                type="button"
                onClick={downloadCsvSample}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-maroon/20 bg-ivory font-semibold text-maroon-deep"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" /> CSV Template
              </button>
            </div>
            <textarea
              rows={8}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              aria-label="CSV biodata rows"
              className="w-full p-3 rounded-xl border border-maroon/20 bg-ivory font-mono text-xs"
            />
            <button
              type="submit"
              disabled={csvSubmitting}
              className="w-full min-h-[44px] rounded-full bg-maroon-deep text-ivory font-semibold text-xs hover:bg-maroon-deep/90 disabled:opacity-60"
            >
              {csvSubmitting ? "Importing..." : "Validate & Bulk Import CSV"}
            </button>
          </form>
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

        {skippedRows.length > 0 && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs text-amber-950 space-y-1">
            <div className="font-bold">Skipped Rows ({skippedRows.length})</div>
            {skippedRows.map((s, i) => (
              <div key={i}>• {s}</div>
            ))}
          </div>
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
