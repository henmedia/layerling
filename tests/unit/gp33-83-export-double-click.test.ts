// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlateBar } from "@/components/workplane/PlateBar";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import { t } from "@/lib/i18n";
import { writeExportFormat, type ExportFormat } from "@/lib/exportFormat";

/*
 * A double click on an export button made the file twice: one of a small design is done between the two clicks, and the
 * flag that says "running" is down again.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
});

const click = (button: Element, detail: number) => act(() => { button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail })); });
const doubleClick = (button: Element) => { click(button, 1); click(button, 2); };

function openPanel(format: ExportFormat, more: Record<string, unknown> = {}) {
  writeExportFormat(format);
  const exported = vi.fn();
  const props = {
    panel: "export", projectName: "Widget", shapeCount: 1, estimateShapes: [], selectedCount: 0, totalShapeCount: 1, onlyBody: false,
    stepExporting: false, lylExporting: false, drawingExporting: false, fileExporting: false, sharedProjectsEnabled: true,
    linkedLylFileName: null, linkedSlicerFile: null, workspaceHistoryLimit: 50, attachments: [], attachmentsLocked: false, onClose: vi.fn(),
    onExport: exported, onExportStep: exported, onExportDrawing: exported, onExportLyl: exported, onExportImage: exported, ...more,
  } as unknown as ComponentProps<typeof TopActionPanel>;
  act(() => root.render(createElement(TopActionPanel, props)));
  return exported;
}

describe("a double click on an export button makes one file (gp33-83)", () => {
  it.each(["stl", "3mf", "obj", "step", "svg", "dxf", "drawing", "png", "lyl"] as const)("%s", (format) => {
    const exported = openPanel(format);
    const button = host.querySelector(".export-primary-button")!;
    doubleClick(button);
    expect(exported).toHaveBeenCalledTimes(1);
    // A later click exports again, and so does a key press on the button, whose click counts none.
    click(button, 1);
    click(button, 0);
    expect(exported).toHaveBeenCalledTimes(3);
  });

  it.each(["stl", "lyl"] as const)("the button that saves to the server (%s)", (format) => {
    const exported = openPanel(format);
    doubleClick([...host.querySelectorAll(".export-shared-button")].at(-1)!);
    expect(exported).toHaveBeenCalledTimes(1);
  });

  it("Enter held down in the name field", () => {
    const exported = openPanel("step");
    const name = host.querySelector("#export-file-name")!;
    for (const repeat of [false, true, true]) act(() => { name.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", repeat, bubbles: true, cancelable: true })); });
    expect(exported).toHaveBeenCalledTimes(1);
  });

  it("the plate bar's export", () => {
    const onExport = vi.fn();
    const plate = { index: 0, label: "Plate 1", name: "", bodies: 1 };
    const props = { plates: [plate, { ...plate, index: 1, label: "Plate 2" }], active: 0, selectionCount: 0, perRow: 0, onExport } as unknown as ComponentProps<typeof PlateBar>;
    act(() => root.render(createElement(PlateBar, props)));
    const button = [...host.querySelectorAll("button")].find((entry) => entry.getAttribute("aria-label") === t("plates.export"))!;
    click(button, 1);
    click(button, 2);
    expect(onExport).toHaveBeenCalledTimes(1);
  });
});

describe("the exports know at once that one is running", () => {
  const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
  it.each([
    ["exportStepDesign", "stepExportRunningRef"],
    ["exportDrawingDesign", "drawingExportRunningRef"],
    ["exportViewImage", "imageExportRunningRef"],
    ["exportSectionSvg", "sectionSvgRunningRef"],
    ["exportDesignOnce", "fileExportingRef"],
    ["exportLylDesign", "lylSaveRunningRef"],
  ])("%s takes its flag before it waits for anything", (name, flag) => {
    const from = editor.indexOf(`const ${name} = useCallback(`);
    const body = editor.slice(from, editor.indexOf("\n  }, [", from));
    const taken = body.indexOf(`${flag}.current = true;`);
    expect(from).toBeGreaterThan(-1);
    expect(taken).toBeGreaterThan(-1);
    expect(body.slice(0, taken)).toMatch(new RegExp(`if \\([^)]*${flag}\\.current\\)`));
    expect(body.slice(0, taken)).not.toMatch(/\bawait\b/);
    expect(body).toContain(`${flag}.current = false;`);
  });
});
