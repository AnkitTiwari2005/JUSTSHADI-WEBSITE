import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SourceBiodataSidePane } from "./SourceBiodataSidePane";

test("SourceBiodataSidePane renders image document toolbar with Open, Enlarge, Zoom, and Document/Text tabs", () => {
  const html = renderToStaticMarkup(
    <SourceBiodataSidePane
      bioDocs={[
        {
          id: "doc-1",
          mediaType: "BIODATA_DOC",
          mimeType: "image/jpeg",
          isPrimary: false,
          visibility: "ON_REQUEST",
          approvalStatus: "APPROVED",
          previewUrl: "/api/media/doc-1",
          createdAt: "2026-12-30T07:00:00.000Z",
        },
        {
          id: "doc-2",
          mediaType: "BIODATA_DOC",
          mimeType: "image/png",
          isPrimary: false,
          visibility: "ON_REQUEST",
          approvalStatus: "APPROVED",
          previewUrl: "/api/media/doc-2",
          createdAt: "2026-12-30T07:05:00.000Z",
        },
      ]}
      queueDocs={[
        {
          id: "q-1",
          queueNumber: 1047,
          sourceFormat: "pdf",
          filename: "vishal-biodata.pdf",
          rawText: "Name: Vishal Gupta\nGotra: Goyal",
          approvedAt: "2026-12-30T07:10:00.000Z",
          createdAt: "2026-12-30T07:00:00.000Z",
        },
      ]}
      textNotes={[]}
      onEnlarge={() => {}}
    />
  );

  assert.ok(html.includes("Document"));
  assert.ok(html.includes("Text read"));
  assert.ok(html.includes("Doc 1"));
  assert.ok(html.includes("Doc 2"));
  assert.ok(html.includes("Open"));
  assert.ok(html.includes("Enlarge"));
  assert.ok(html.includes("100%"));
  assert.ok(html.includes("/api/media/doc-1"));
});

test("SourceBiodataSidePane falls back cleanly to Text read when only queueDocs / text notes exist", () => {
  const html = renderToStaticMarkup(
    <SourceBiodataSidePane
      bioDocs={[]}
      queueDocs={[
        {
          id: "q-2",
          queueNumber: 2048,
          sourceFormat: "whatsapp",
          filename: "ansh-whatsapp.txt",
          rawText: "",
          approvedAt: null,
          createdAt: "2026-12-30T07:00:00.000Z",
        },
      ]}
      textNotes={[
        {
          id: "note-1",
          category: "BIODATA_SOURCE",
          note: "Dr. Anshul Gupta\nGotra: Goyal",
          authorLabel: "Rohini Studio",
          createdAt: "2026-12-30T07:02:00.000Z",
        },
      ]}
      onEnlarge={() => {}}
    />
  );

  assert.ok(html.includes("Text read"));
  assert.ok(html.includes("ansh-whatsapp.txt"));
  assert.ok(html.includes("Saved Original Biodata Text"));
  assert.ok(html.includes("Dr. Anshul Gupta"));
  assert.ok(html.includes("Copy All"));
});
