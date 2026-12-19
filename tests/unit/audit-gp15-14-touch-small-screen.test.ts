// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlateBar } from "@/components/workplane/PlateBar";
import { SurfacePatternPicker } from "@/components/workplane/SurfacePatternPicker";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import { setLanguage, t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const globalsCss = readFileSync(join(__dirname, "../../apps/web/src/app/globals.css"), "utf8");

function ruleBody(css: string, selectorPattern: RegExp): string {
  const match = css.match(selectorPattern);
  return match?.[1] ?? "";
}

describe("Audit gp15-14: small-screen layout and touch reachability", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
    vi.restoreAllMocks();
  });

  it("constrains export-plate-scope select so long plate names do not overflow at 375x812 or 768x1024", () => {
    const sectionBody = ruleBody(globalsCss, /\.export-setting-section\s*\{([^}]*)\}/);
    expect(sectionBody).toContain("grid-template-columns: minmax(0, 1fr)");

    const labelBody = ruleBody(globalsCss, /\.export-plate-scope\s+label\s*\{([^}]*)\}/);
    expect(labelBody).toContain("min-width: 0");
    expect(labelBody).toContain("flex-wrap: wrap");

    const selectBody = ruleBody(globalsCss, /\.export-plate-scope\s+select\s*\{([^}]*)\}/);
    expect(selectBody).toContain("max-width: 100%");
    expect(selectBody).toContain("min-width: 0");
  });

  it("lifts .touch-multi-select above .plate-bar via --plate-bar-room so it never covers the first plate chip at 375x812", () => {
    const touchMultiBody = ruleBody(globalsCss, /\.touch-multi-select\s*\{([^}]*)\}/);
    expect(touchMultiBody).toMatch(/bottom:\s*calc\([^;]*var\(--plate-bar-room,\s*0px\)/);
  });

  it("allows .bed-overhang-warning text to shrink and wraps on narrow screens so the move/dismiss buttons do not overflow 375x812", () => {
    const spanBody = ruleBody(globalsCss, /\.bed-overhang-warning\s*>\s*span\s*\{([^}]*)\}/);
    expect(spanBody).toContain("min-width: 0");
    expect(spanBody).toContain("overflow-wrap: anywhere");

    expect(globalsCss).toMatch(/@media\s*\(max-width:\s*640px\)\s*\{[\s\S]*?\.bed-overhang-warning\s*\{[^}]*flex-wrap:\s*wrap/);
  });

  it("lets touch open, select, and dismiss the grouped SurfacePatternPicker without hover or right-click", () => {
    setLanguage("en");
    const onChange = vi.fn();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(createElement(SurfacePatternPicker, { value: "bricks", onChange }));
    });

    const trigger = host.querySelector<HTMLButtonElement>(".pattern-picker-trigger")!;
    act(() => trigger.click());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(host.querySelectorAll(".pattern-picker-group").length).toBeGreaterThanOrEqual(5);

    const options = [...host.querySelectorAll<HTMLButtonElement>('[role="option"]')];
    const target = options.find((btn) => btn.getAttribute("aria-selected") !== "true")!;
    act(() => target.click());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    // Re-open and dismiss with a touch pointerdown outside.
    act(() => trigger.click());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const PointerCtor = window.PointerEvent ?? window.MouseEvent;
    act(() => {
      document.body.dispatchEvent(new PointerCtor("pointerdown", { bubbles: true, pointerType: "touch" }));
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("skips auto-focusing the SurfacePatternPicker search input on coarse pointers and focuses it on fine pointers", () => {
    setLanguage("en");
    const originalMatchMedia = window.matchMedia;
    const mockMatchMedia = (coarse: boolean) => {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: vi.fn((query: string) => ({
          matches: query === "(pointer: coarse)" ? coarse : false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });
    };

    try {
      // Coarse pointer (touch/phone): opening the picker must not focus the search field.
      mockMatchMedia(true);
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);
      act(() => {
        root!.render(createElement(SurfacePatternPicker, { value: "bricks", onChange: vi.fn() }));
      });
      const coarseTrigger = host.querySelector<HTMLButtonElement>(".pattern-picker-trigger")!;
      coarseTrigger.focus();
      act(() => coarseTrigger.click());
      const coarseSearch = host.querySelector<HTMLInputElement>(".pattern-picker-search input")!;
      expect(coarseSearch).not.toBeNull();
      expect(document.activeElement).not.toBe(coarseSearch);

      act(() => root!.unmount());
      host.remove();

      // Fine pointer (mouse/desktop): opening the picker focuses the search field.
      mockMatchMedia(false);
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);
      act(() => {
        root!.render(createElement(SurfacePatternPicker, { value: "bricks", onChange: vi.fn() }));
      });
      const fineTrigger = host.querySelector<HTMLButtonElement>(".pattern-picker-trigger")!;
      fineTrigger.focus();
      act(() => fineTrigger.click());
      const fineSearch = host.querySelector<HTMLInputElement>(".pattern-picker-search input")!;
      expect(fineSearch).not.toBeNull();
      expect(document.activeElement).toBe(fineSearch);
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it("reaches PlateBar rename, select, arrange, and export via single taps without double-click or Shift", () => {
    setLanguage("en");
    const onSelect = vi.fn();
    const onRename = vi.fn();
    const onArrange = vi.fn();
    const onExport = vi.fn();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(
        createElement(PlateBar, {
          plates: [
            { label: "Plate 1", name: "", bodies: 2, overhangs: 0 },
            { label: "Plate 2: Lid", name: "Lid", bodies: 1, overhangs: 0 },
          ],
          active: 0,
          selectionCount: 0,
          perRow: 0,
          onPerRow: vi.fn(),
          onSelect,
          onAdd: vi.fn(),
          onShowAll: vi.fn(),
          onSelectBodies: vi.fn(),
          onRename,
          onMove: vi.fn(),
          onRemove: vi.fn(),
          onArrange,
          onExport,
          onClose: vi.fn(),
        }),
      );
    });

    // Single tap selects Plate 2.
    const tabs = host.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    act(() => tabs[1].click());
    expect(onSelect).toHaveBeenCalledWith(1);

    // Dedicated rename button opens the rename input without requiring double-click.
    const renameBtn = host.querySelector<HTMLButtonElement>(`button[aria-label="${t("plates.rename")}"]`)!;
    act(() => renameBtn.click());
    const input = host.querySelector<HTMLInputElement>(".plate-bar-rename");
    expect(input).not.toBeNull();
    act(() => {
      input!.blur();
    });
    expect(onRename).toHaveBeenCalledTimes(1);

    // Arrange and export buttons work with plain taps.
    const arrangeBtn = host.querySelector<HTMLButtonElement>(".plate-bar-text")!;
    act(() => arrangeBtn.click());
    expect(onArrange).toHaveBeenCalledTimes(1);

    const exportBtn = host.querySelector<HTMLButtonElement>(`button[aria-label="${t("plates.export")}"]`)!;
    act(() => exportBtn.click());
    expect(onExport).toHaveBeenCalledWith(false);
  });

  it("renders export-plate-scope in TopActionPanel and allows choosing any plate with a 60-char name", () => {
    setLanguage("en");
    const onPlateChange = vi.fn();
    const longName = "Plate 2: " + "A".repeat(60);
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(
        createElement(TopActionPanel, {
          panel: "export",
          projectName: "Widget",
          shapeCount: 2,
          estimateShapes: [],
          selectedCount: 0,
          totalShapeCount: 2,
          onlyBody: false,
          stepExporting: false,
          lylExporting: false,
          drawingExporting: false,
          fileExporting: false,
          sharedProjectsEnabled: false,
          linkedLylFileName: null,
          linkedSlicerFile: null,
          workspaceHistoryLimit: 50,
          attachments: [],
          attachmentsLocked: false,
          plateScope: {
            plates: ["Plate 1", longName],
            names: ["", "A".repeat(60)],
            value: "all",
            onChange: onPlateChange,
          },
          onAttachmentsChange: vi.fn(),
          onAttachmentDownload: vi.fn(),
          onAttachmentView: vi.fn(),
          onAttachmentNotice: vi.fn(),
          onClose: vi.fn(),
          onPickProjectFile: vi.fn(),
          onPickInsertProjectFile: vi.fn(),
          onInsertDesignFile: vi.fn(),
          onPickReferenceImage: vi.fn(),
          onPickFile: vi.fn(),
          onImportFiles: vi.fn(),
          onExport: vi.fn(),
          onExportStep: vi.fn(),
          onExportDrawing: vi.fn(),
          onExportLyl: vi.fn(),
          onExportSvg: vi.fn(),
          onExportDxf: vi.fn(),
          onExportImage: vi.fn(),
        }),
      );
    });

    const select = host.querySelector<HTMLSelectElement>(".export-plate-scope select")!;
    expect(select).not.toBeNull();
    expect([...select.options].some((o) => o.textContent === longName)).toBe(true);
    act(() => {
      select.value = "1";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onPlateChange).toHaveBeenCalledWith(1);
  });
});
