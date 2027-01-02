// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import { EXPORT_FORMAT_STORAGE_KEY } from "@/lib/exportFormat";
import {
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

function renderExportPanel() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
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
        onExport: vi.fn(),
        onExportLyl: vi.fn(),
        onExportStep: vi.fn(),
        onExportDrawing: vi.fn(),
        drawingExporting: false,
        onExportImage: vi.fn(),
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
      }),
    );
  });
  return host;
}

describe("Audit gp57-03: export name suggestions multi-tab, storage failure, and control characters", () => {
  it("sanitizes ASCII control characters while preserving printable Unicode and surrogate pairs", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
    };
    expect(rememberExportName("Clamp\r\n\t\x00v1", storage)).toEqual(["Clamp v1"]);
    store.set(RECENT_EXPORT_NAMES_STORAGE_KEY, JSON.stringify(["Part\nOne", "\x00\x1f", "Übung 🔧 #1"]));
    expect(readRecentExportNames(storage)).toEqual(["Part One", "Übung 🔧 #1"]);
  });

  it("keeps consecutive in-session suggestions in MRU order when localStorage is blocked or full", () => {
    window.localStorage.setItem(RECENT_EXPORT_NAMES_STORAGE_KEY, JSON.stringify(["Older"]));
    const setSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    const host = renderExportPanel();
    const input = host.querySelector<HTMLInputElement>("#export-file-name")!;
    const primaryButton = () => host.querySelector<HTMLButtonElement>(".export-primary-button")!;

    act(() => setInputValue(input, "Part A"));
    act(() => primaryButton().click());
    act(() => setInputValue(input, "Part B"));
    act(() => primaryButton().click());

    const options = Array.from(host.querySelectorAll<HTMLOptionElement>("#export-file-name-suggestions option")).map((o) => o.value);
    expect(options).toEqual(["Part B", "Part A", "Older"]);
    expect(setSpy).toHaveBeenCalled();
  });

  it("updates open Export dialog suggestions when another tab writes or clears storage", () => {
    const host = renderExportPanel();
    expect(host.querySelector("#export-file-name-suggestions")).toBeNull();

    window.localStorage.setItem(RECENT_EXPORT_NAMES_STORAGE_KEY, JSON.stringify(["From Tab 2"]));
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: RECENT_EXPORT_NAMES_STORAGE_KEY }));
    });
    expect(Array.from(host.querySelectorAll<HTMLOptionElement>("#export-file-name-suggestions option")).map((o) => o.value)).toEqual([
      "From Tab 2",
    ]);

    window.localStorage.removeItem(RECENT_EXPORT_NAMES_STORAGE_KEY);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(host.querySelector("#export-file-name-suggestions")).toBeNull();
  });
});
