// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { writeExportFormat } from "@/lib/exportFormat";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.useRealTimers();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, root };
}

function baseProps(overrides: Record<string, unknown> = {}) {
  return {
    panel: "export" as const,
    projectName: "TestModel",
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    shapeCount: 1,
    scopeLabel: "all" as const,
    svgExportView: "silhouette" as const,
    onSvgExportViewChange: () => {},
    svgExportViewLabels: { silhouette: "Silhouette", footprint: "Footprint", edges: "Edges", view: "View", viewHidden: "Hidden", viewOutline: "Outline", viewMesh: "Mesh" },
    hasSvgExportSelection: false,
    svgExportSelectedOnly: false,
    onSvgExportSelectedOnlyChange: () => {},
    hasDxfExportSelection: false,
    dxfExportSelectedOnly: false,
    onDxfExportSelectedOnlyChange: () => {},
    hasStepExportSelection: false,
    stepExportSelectedOnly: false,
    onStepExportSelectedOnlyChange: () => {},
    hasLylExportSelection: false,
    lylExportSelectedOnly: false,
    onLylExportSelectedOnlyChange: () => {},
    lylSelectedCount: 0,
    estimateShapes: [{ id: "s1" }] as never,
    onEstimatePrint: vi.fn(async () => ({ solidMm3: 1000, areaMm2: 600, bodyCount: 1 })),
    onClose: () => {},
    onImportFile: () => {},
    onImportSketchSvg: () => {},
    onOpenLylProject: () => {},
    onOpenServerDesign: () => {},
    onExport: vi.fn(),
    onExportStep: vi.fn(),
    onExportPng: vi.fn(),
    onExportLyl: vi.fn(),
    onExportDrawing: vi.fn(),
    stepExporting: false,
    lylExporting: false,
    drawingExporting: false,
    fileExporting: false,
    sharedProjectsEnabled: false,
    attachments: [],
    onAttachmentsChange: () => {},
    onAttachmentDownload: () => {},
    onAttachmentView: () => {},
    onNotice: () => {},
    ...overrides,
  };
}

describe("Audit gp3-08c: TopActionPanel estimate recovery, Save as busy guard, and IME Enter", () => {
  it("resets print estimate button when onEstimatePrint rejects instead of sticking on Calculating", async () => {
    vi.useFakeTimers();
    writeExportFormat("stl");
    const onEstimatePrint = vi.fn(() => Promise.reject(new Error("worker failed")));
    const { host } = mount(createElement(TopActionPanel, baseProps({ onEstimatePrint }) as never));

    const calcBtn = host.querySelector<HTMLButtonElement>(".print-estimate-calculate")!;
    expect(calcBtn).not.toBeNull();
    act(() => { calcBtn.click(); });
    expect(host.querySelector(".print-estimate-calculate")).toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(250);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onEstimatePrint).toHaveBeenCalledTimes(1);
    expect(host.querySelector(".print-estimate-calculate")).not.toBeNull();
  });

  it("ignores IME Enter on export filename and disables linked Save as button while exporting", () => {
    writeExportFormat("stl");
    const onExport = vi.fn();
    const { host, root } = mount(createElement(TopActionPanel, baseProps({
      onExport,
      linkedFileNames: { stl: "model.stl", "3mf": null },
      fileExporting: false,
    }) as never));

    const nameInput = host.querySelector<HTMLInputElement>("#export-file-name")!;
    act(() => {
      nameInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true }));
    });
    expect(onExport).not.toHaveBeenCalled();

    // Linked Save as button should be disabled when fileExporting is true
    act(() => {
      root.render(createElement(TopActionPanel, baseProps({
        onExport,
        linkedFileNames: { stl: "model.stl", "3mf": null },
        fileExporting: true,
      }) as never));
    });
    const saveAsBtn = host.querySelector<HTMLButtonElement>(".export-dialog-footer .export-shared-button")!;
    expect(saveAsBtn).not.toBeNull();
    expect(saveAsBtn.disabled).toBe(true);
  });
});
