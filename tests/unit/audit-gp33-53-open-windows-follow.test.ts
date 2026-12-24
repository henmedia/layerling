// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import { readDesignDrawingInfo, writeDesignDrawingInfo } from "@/lib/drawingInfo";
import { writeExportFormat } from "@/lib/exportFormat";
import { DESIGN_SIDES_EVENT } from "@/lib/serverDesignParts";

/*
 * What another computer changed beside the scene is written to the design by the page (lib/serverDesignParts.ts). What is
 * open and holds a copy of its own has to follow, or it writes the older one back.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  localStorage.clear();
});
const field = (id: string) => host!.querySelector<HTMLInputElement>(`[data-testid="drawing-${id}"]`)!;
const told = (projectId: string) => act(() => { window.dispatchEvent(new CustomEvent(DESIGN_SIDES_EVENT, { detail: projectId })); });
function type(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Audit gp33-53: open windows follow what the server file brought", () => {
  it("the export window: the number of the other computer shows, and the revision typed after it does not take it back", () => {
    writeExportFormat("drawing");
    writeDesignDrawingInfo("p1", { number: "N1", revision: "A" });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const nothing = Object.fromEntries(["onAttachmentsChange", "onAttachmentDownload", "onAttachmentView", "onAttachmentNotice", "onClose", "onPickProjectFile", "onPickInsertProjectFile", "onInsertDesignFile", "onPickReferenceImage", "onPickFile", "onImportFiles", "onExport", "onExportStep", "onExportDrawing", "onExportLyl", "onExportSvg", "onExportDxf", "onExportImage"].map((name) => [name, vi.fn()]));
    act(() => root!.render(createElement(TopActionPanel, {
      ...nothing, panel: "export", projectName: "Part", drawingProjectId: "p1", shapeCount: 1, estimateShapes: [], selectedCount: 0, totalShapeCount: 1, onlyBody: false, stepExporting: false,
      lylExporting: false, drawingExporting: false, fileExporting: false, sharedProjectsEnabled: false, linkedLylFileName: null, linkedSlicerFile: null, workspaceHistoryLimit: 50, attachments: [], attachmentsLocked: false,
    } as never)));
    expect(field("number").value).toBe("N1");
    writeDesignDrawingInfo("p1", { number: "N2", revision: "A" });
    told("another");
    expect(field("number").value).toBe("N1");
    told("p1");
    expect(field("number").value).toBe("N2");
    type(field("revision"), "B");
    expect(readDesignDrawingInfo("p1")).toEqual({ number: "N2", revision: "B" });
  });

  const source = (name: string) => readFileSync(path.resolve(__dirname, "../../apps/web/src/components", name), "utf8");
  /** From the effect that listens to the event back to its start, `span` characters. */
  const listener = (text: string, span: number) => {
    const at = text.indexOf("window.addEventListener(DESIGN_SIDES_EVENT, changed);");
    expect(at).toBeGreaterThan(-1);
    return text.slice(at - span, at + 200);
  };

  // The 3D view does not run without a graphics card, so these two are read.
  it("the 3D view: measurements, framing squares and both counters, for this design only", () => {
    const effect = listener(source("WorkplaneViewport.tsx"), 1000);
    for (const line of [
      "if ((event as CustomEvent).detail !== projectId) return;", "const tape = readTape(projectId);", "storeTapeModel({ points: tape?.points ?? []",
      "tapeIdRef.current = Math.max(tapeIdRef.current, highestTapeIdNumber(tape));", "readCornerRulers(projectId).map(", "cornerRulerIdRef.current = Math.max(cornerRulerIdRef.current, rulers.length);",
      "storeCornerRulerModel(rulers);", "window.removeEventListener(DESIGN_SIDES_EVENT, changed);",
    ]) expect(effect).toContain(line);
  });

  it("the sketch in its place: the view reads them anew when it comes back", () => {
    const effect = listener(source("LayerlingEditor.tsx"), 420);
    expect(effect).toContain("if ((event as CustomEvent).detail === projectId && sketchActiveRef.current) viewportToolMemoryRef.current = {};");
  });
});
