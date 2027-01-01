/** "auto" looks at the page first and adds Hindi only when it finds Hindi. */
export type OcrLanguageMode = "auto" | "eng" | "eng+hin";

export interface ExtractedImageCandidate {
  id: string;
  file: File;
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  sourceLabel: string;
  autoSelected: boolean;
  score: number;
}

export interface ExtractionProgress {
  phase: "reading" | "parsing_pdf" | "parsing_office" | "running_ocr" | "extracting_images" | "done";
  message: string;
  percent?: number;
}

export interface BiodataExtractionResult {
  text: string;
  images: ExtractedImageCandidate[];
  format: string;
  pageCount?: number;
  usedOcr: boolean;
  confidenceNote?: string;
}

export type ImageCompressFn = (
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
  sourceLabel: string
) => Promise<ExtractedImageCandidate | null>;
