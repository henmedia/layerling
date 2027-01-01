// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import { EXPORT_FORMAT_STORAGE_KEY } from "@/lib/exportFormat";
import {
  MAX_RECENT_EXPORT_NAMES,
  RECENT_EXPORT_NAMES_STORAGE_KEY,
  readRecentExportNames,
  rememberExportName,
} from "@/lib/exportNames";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  document.body.innerHTML = "";
  window.localStorage.removeItem(RECENT_EXPORT_NAMES_STORAGE_KEY);
  window.localStorage.removeItem(EXPORT_FORMAT_STORAGE_KEY);
  vi.restoreAllMocks();
});

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function renderExportPanel(overrides: Partial<Parameters<typeof TopActionPanel>[0]> = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const spies = {
    onExport: vi.fn(),
    onExportLyl: vi.fn(),
    onExportStep: vi.fn(),
    onExportDrawing: vi.fn(),
    onExportImage: vi.fn(),
  };
  act(() => {
    root!.render(
      createElement(TopActionPanel, {
        panel: "export",
        projectName: "Bracket",
        shapeCount: 1,
        scopeLabel: "total",
        estimateShapes: [],
        onEstimatePrint: async () => ({ volumeMm3: 0, sideMm2: 0, flatMm2: 0, unionFailed: 0 }),
        onClose: () => {},
        onExport: spies.onExport,
        onExportLyl: spies.onExportLyl,
        onExportStep: spies.onExportStep,
        onExportDrawing: spies.onExportDrawing,
        drawingExporting: false,
        onExportImage: spies.onExportImage,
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
        currentAttachments: () => [],
        attachmentsLocked: false,
        onAttachmentsChange: () => {},
        onAttachmentDownload: () => {},
        onAttachmentView: () => {},
        onAttachmentNotice: () => {},
        ...overrides,
      }),
    );
  });
  return { host, ...spies };
}

describe("recent export names storage helper (Discussion #2837)", () => {
  it("stores newest first, deduplicates case-insensitively, ignores blanks, and caps at 20", () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
    };

    expect(readRecentExportNames(fakeStorage)).toEqual([]);
    expect(rememberExportName("   ", fakeStorage)).toEqual([]);
    expect(store.has(RECENT_EXPORT_NAMES_STORAGE_KEY)).toBe(false);

    expect(rememberExportName("Bracket v1", fakeStorage)).toEqual(["Bracket v1"]);
    expect(rememberExportName("  Lid v1  ", fakeStorage)).toEqual(["Lid v1", "Bracket v1"]);
    expect(rememberExportName("bracket v1", fakeStorage)).toEqual(["bracket v1", "Lid v1"]);

    for (let i = 1; i <= MAX_RECENT_EXPORT_NAMES + 5; i += 1) {
      rememberExportName(`Part ${i}`, fakeStorage);
    }
    const list = readRecentExportNames(fakeStorage);
    expect(list).toHaveLength(MAX_RECENT_EXPORT_NAMES);
    expect(list[0]).toBe(`Part ${MAX_RECENT_EXPORT_NAMES + 5}`);
    expect(list[list.length - 1]).toBe("Part 6");
  });

  it("handles missing, corrupt, or throwing storage without breaking", () => {
    expect(readRecentExportNames(null)).toEqual([]);
    expect(rememberExportName("Box", null)).toEqual(["Box"]);

    const corrupt = { getItem: () => "{not json", setItem: () => {} };
    expect(readRecentExportNames(corrupt)).toEqual([]);

    const nonArray = { getItem: () => JSON.stringify({ a: 1 }), setItem: () => {} };
    expect(readRecentExportNames(nonArray)).toEqual([]);

    const mixed = { getItem: () => JSON.stringify(["Good", 42, "", "  ", "good", "Second"]), setItem: () => {} };
    expect(readRecentExportNames(mixed)).toEqual(["Good", "Second"]);

    const throwing = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("quota"); },
    };
    expect(readRecentExportNames(throwing)).toEqual([]);
    expect(() => rememberExportName("Box", throwing)).not.toThrow();
    expect(rememberExportName("Box", throwing)).toEqual(["Box"]);
  });
});

describe("TopActionPanel export name suggestions (Discussion #2837)", () => {
  it("prefills the project name and only attaches datalist once names were exported", () => {
    const { host } = renderExportPanel();
    const input = host.querySelector<HTMLInputElement>("#export-file-name")!;
    expect(input.value).toBe("Bracket");
    expect(input.getAttribute("list")).toBeNull();
    expect(host.querySelector("#export-file-name-suggestions")).toBeNull();

    // Typing without exporting does not store the name.
    act(() => setInputValue(input, "Draft name"));
    expect(readRecentExportNames()).toEqual([]);
  });

  it("remembers names exported across formats and offers them in the datalist", () => {
    const { host, onExport, onExportStep, onExportDrawing, onExportImage, onExportLyl } = renderExportPanel({
      sharedProjectsEnabled: true,
    });
    const input = host.querySelector<HTMLInputElement>("#export-file-name")!;
    const primaryButton = () => host.querySelector<HTMLButtonElement>(".export-primary-button")!;
    const pickFormat = (label: string) => {
      const btn = Array.from(host.querySelectorAll<HTMLButtonElement>(".export-format-slider button"))
        .find((b) => b.textContent === label)!;
      act(() => btn.click());
    };

    // Export STL
    act(() => setInputValue(input, "Clamp v1"));
    act(() => primaryButton().click());
    expect(onExport).toHaveBeenCalledTimes(1);

    // Export STEP
    pickFormat("STEP");
    act(() => setInputValue(input, "Clamp v2"));
    act(() => primaryButton().click());
    expect(onExportStep).toHaveBeenCalledTimes(1);

    // Export PNG
    pickFormat("PNG");
    act(() => setInputValue(input, "Clamp shot"));
    act(() => primaryButton().click());
    expect(onExportImage).toHaveBeenCalledTimes(1);

    // Export 2D drawing
    pickFormat("2D");
    act(() => setInputValue(input, "Clamp drawing"));
    act(() => primaryButton().click());
    expect(onExportDrawing).toHaveBeenCalledTimes(1);

    // Export LYL to shared server
    pickFormat("LYL");
    act(() => setInputValue(input, "Clamp project"));
    const sharedBtn = Array.from(host.querySelectorAll<HTMLButtonElement>(".export-dialog-footer .export-shared-button"))
      .find((b) => b.querySelector("svg.lucide-cloud-upload"))!;
    act(() => sharedBtn.click());
    expect(onExportLyl).toHaveBeenCalledTimes(1);

    const options = Array.from(host.querySelectorAll<HTMLOptionElement>("#export-file-name-suggestions option")).map((o) => o.value);
    expect(options).toEqual(["Clamp project", "Clamp drawing", "Clamp shot", "Clamp v2", "Clamp v1"]);
    expect(input.getAttribute("list")).toBe("export-file-name-suggestions");

    // Reopen panel: suggestions persist from localStorage.
    act(() => root!.unmount());
    root = null;
    document.body.innerHTML = "";

    const reopened = renderExportPanel();
    const reopenedOptions = Array.from(reopened.host.querySelectorAll<HTMLOptionElement>("#export-file-name-suggestions option")).map((o) => o.value);
    expect(reopenedOptions).toEqual(["Clamp project", "Clamp drawing", "Clamp shot", "Clamp v2", "Clamp v1"]);
  });

  it("remembers the name on linked STL Save as and keeps export-linked-file behaviour intact", () => {
    const { host, onExport } = renderExportPanel({
      linkedFileNames: { stl: "Bracket.stl", "3mf": null },
    });
    const input = host.querySelector<HTMLInputElement>("#export-file-name")!;
    expect(host.querySelector(".export-linked-file")?.textContent).toContain("Bracket.stl");

    act(() => setInputValue(input, "Bracket v2"));
    expect(host.querySelector(".export-linked-file")?.textContent).toContain("Bracket v2.stl");

    const saveAsBtn = host.querySelector<HTMLButtonElement>(".export-dialog-footer .export-shared-button")!;
    act(() => saveAsBtn.click());
    expect(onExport).toHaveBeenCalledWith("stl", "Bracket v2", true);
    expect(readRecentExportNames()).toEqual(["Bracket v2"]);
  });
});
