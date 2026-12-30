// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import {
  DEFAULT_EXPORT_FORMAT,
  EXPORT_FORMAT_STORAGE_KEY,
  EXPORT_FORMATS,
  normalizeExportFormat,
  readExportFormat,
  writeExportFormat,
} from "@/lib/exportFormat";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  document.body.innerHTML = "";
  window.localStorage.removeItem(EXPORT_FORMAT_STORAGE_KEY);
  vi.restoreAllMocks();
});

function renderExportPanel() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      createElement(TopActionPanel, {
        panel: "export",
        projectName: "Test",
        shapeCount: 1,
        scopeLabel: "total",
        estimateShapes: [],
        onEstimatePrint: async () => ({ volumeMm3: 0, sideMm2: 0, flatMm2: 0, unionFailed: 0 }),
        onClose: () => {},
        onExport: () => {},
        onExportLyl: () => {},
        onExportStep: () => {},
        onExportDrawing: () => {},
        drawingExporting: false,
        onExportImage: () => {},
        sharedProjectsEnabled: false,
        lylExporting: false,
        stepExporting: false,
        onImportFiles: () => {},
        onPickFile: () => {},
        onPickProjectFile: () => {},
        onPickInsertProjectFile: () => {},
        onInsertDesignFile: () => {},
        onPickReferenceImage: () => {},
        workspaceHistoryLimit: 50,
        attachments: [],
        attachmentsLocked: false,
        onAttachmentsChange: () => {},
        onAttachmentDownload: () => {},
        onAttachmentView: () => {},
        onAttachmentNotice: () => {},
      }),
    );
  });
  return host;
}

describe("exportFormat helper (Discussion #2686)", () => {
  it("accepts every current export format", () => {
    for (const format of EXPORT_FORMATS) {
      expect(normalizeExportFormat(format)).toBe(format);
    }
  });

  it("falls back to stl for unknown, empty, null, or non-string values", () => {
    expect(normalizeExportFormat("gcode")).toBe(DEFAULT_EXPORT_FORMAT);
    expect(normalizeExportFormat("")).toBe(DEFAULT_EXPORT_FORMAT);
    expect(normalizeExportFormat("STL")).toBe(DEFAULT_EXPORT_FORMAT);
    expect(normalizeExportFormat(null)).toBe(DEFAULT_EXPORT_FORMAT);
    expect(normalizeExportFormat(undefined)).toBe(DEFAULT_EXPORT_FORMAT);
    expect(normalizeExportFormat(42)).toBe(DEFAULT_EXPORT_FORMAT);
  });

  it("falls back to an offered format without touching storage when the remembered format is unavailable", () => {
    const store = new Map<string, string>([[EXPORT_FORMAT_STORAGE_KEY, "drawing"]]);
    const setItem = vi.fn((key: string, value: string) => { store.set(key, value); });
    const fakeStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem,
    };

    expect(readExportFormat(fakeStorage, ["stl", "3mf", "obj"])).toBe("stl");
    expect(readExportFormat(fakeStorage, ["3mf", "obj"])).toBe("3mf");
    expect(setItem).not.toHaveBeenCalled();
    expect(store.get(EXPORT_FORMAT_STORAGE_KEY)).toBe("drawing");
  });

  it("reads and writes via storage and ignores throwing or missing storage", () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
    };

    expect(readExportFormat(fakeStorage)).toBe("stl");
    writeExportFormat("3mf", fakeStorage);
    expect(store.get(EXPORT_FORMAT_STORAGE_KEY)).toBe("3mf");
    expect(readExportFormat(fakeStorage)).toBe("3mf");

    const throwingStorage = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("quota"); },
    };
    expect(readExportFormat(throwingStorage)).toBe("stl");
    expect(() => writeExportFormat("step", throwingStorage)).not.toThrow();

    expect(readExportFormat(null)).toBe("stl");
    expect(() => writeExportFormat("step", null)).not.toThrow();
  });
});

describe("order of the formats in the export window", () => {
  it("offers layerling's own design format first, with STL still preselected", () => {
    const host = renderExportPanel();
    const labels = Array.from(host.querySelectorAll<HTMLButtonElement>(".export-format-slider button")).map((button) => button.textContent);
    expect(labels.slice(0, 3)).toEqual(["LYL", "STL", "3MF"]);
    expect(host.querySelector(".export-format-slider")?.getAttribute("data-format")).toBe("stl");
  });

  it("puts the marker under the button of each format", () => {
    const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8");
    EXPORT_FORMATS.forEach((format, index) => {
      const rule = css.match(new RegExp(`\\.export-format-slider\\[data-format="${format}"\\]::before \\{\\s*transform: translateX\\((\\d+)%\\)`));
      expect(rule ? Number(rule[1]) : 0, format).toBe(index * 100);
    });
  });
});

describe("TopActionPanel export format memory (Discussion #2686)", () => {
  it("starts with STL when nothing is stored and does not write on open", () => {
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    const host = renderExportPanel();
    const slider = host.querySelector(".export-format-slider");
    expect(slider?.getAttribute("data-format")).toBe("stl");
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it("preselects the remembered format when the export window opens", () => {
    window.localStorage.setItem(EXPORT_FORMAT_STORAGE_KEY, "3mf");
    const host = renderExportPanel();
    const slider = host.querySelector(".export-format-slider");
    expect(slider?.getAttribute("data-format")).toBe("3mf");
    const threeMf = Array.from(host.querySelectorAll<HTMLButtonElement>(".export-format-slider button"))
      .find((button) => button.textContent === "3MF");
    expect(threeMf?.getAttribute("aria-checked")).toBe("true");
  });

  it("remembers a clicked format across closing and reopening the panel", () => {
    const host = renderExportPanel();
    const stepButton = Array.from(host.querySelectorAll<HTMLButtonElement>(".export-format-slider button"))
      .find((button) => button.textContent === "STEP");
    expect(stepButton).toBeTruthy();
    act(() => stepButton!.click());
    expect(window.localStorage.getItem(EXPORT_FORMAT_STORAGE_KEY)).toBe("step");

    // Close and reopen the export window.
    act(() => root!.unmount());
    root = null;
    document.body.innerHTML = "";

    const reopened = renderExportPanel();
    expect(reopened.querySelector(".export-format-slider")?.getAttribute("data-format")).toBe("step");
  });

  it("falls back to STL for an unknown stored value without overwriting storage", () => {
    window.localStorage.setItem(EXPORT_FORMAT_STORAGE_KEY, "unknown-format");
    const host = renderExportPanel();
    expect(host.querySelector(".export-format-slider")?.getAttribute("data-format")).toBe("stl");
    expect(window.localStorage.getItem(EXPORT_FORMAT_STORAGE_KEY)).toBe("unknown-format");
  });
});
