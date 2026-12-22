// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { DrawingDimensionsWindow } from "@/components/workplane/DrawingDimensionsWindow";
import { ObjectListPanel } from "@/components/workplane/ObjectListPanel";
import { DRAWING_LABELS_EN, drawingLabelsForPdf, drawingToPdf, drawingToSvg, generateDrawing, ucs2Hex, type DrawingLabels } from "@/lib/drawingExport";
import type { DrawingMesh } from "@/lib/drawingProjection";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { modalHoldsKeys } from "@/lib/editorKeyTargets";
import { renamedListFolder, withListFolder } from "@/lib/listFolders";
import { derivedLocalId, localIdBase } from "@/lib/localIds";
import { selectionSetIds } from "@/lib/selectionSets";
import { supportRibHolds } from "@/lib/supportRibMark";
import { cloneWorkplaneShapeTreeWithFreshIds, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 28, findings 6 to 10: PDF sheets in Russian, Arabic, Hebrew and Thai were question marks; a copy of
 * a part once ungrouped had its original's base id; folders came back from a fillet's memory of a group; the drawing
 * dimensions window let the editor's keys through; a group with its shape locked offered to be opened.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const shape = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...extra,
});

function box(): DrawingMesh {
  const source = new THREE.BoxGeometry(40, 20, 10).toNonIndexed();
  const positions = source.getAttribute("position");
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < positions.count; i++) vertices.push([positions.getX(i), positions.getY(i), positions.getZ(i)]);
  for (let i = 0; i < positions.count; i += 3) faces.push([i, i + 1, i + 2]);
  return { vertices, faces };
}

const FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<string, Record<string, Record<string, string>>>;
const english = Object.entries(FILES).find(([path]) => path.endsWith("messages.en.ts"))![1];
const englishMessages = Object.values(english).find((value) => value && typeof value === "object" && "drawing.front" in value)!;
function labelsOf(path: string): DrawingLabels {
  const messages = Object.values(FILES[path]!).find((value) => value && typeof value === "object" && !Array.isArray(value))!;
  const m = (key: string) => messages[key] ?? englishMessages[key]!;
  return {
    front: m("drawing.front"), top: m("drawing.top"), right: m("drawing.right"),
    bores: m("drawing.bores"), id: m("drawing.id"), view: m("drawing.view"), diameter: m("drawing.diameter"),
    firstAngle: m("drawing.firstAngle"), customSheet: m("drawing.customSheet"), revision: m("drawing.revision"), drawnBy: m("drawing.drawnBy"),
    scale: m("drawing.scale"), units: m("drawing.units"), sheet: m("drawing.sheet"), notes: m("drawing.notes"),
    notesLines: [m("drawing.note1"), m("drawing.note2"), m("drawing.note3"), m("drawing.note4"), m("drawing.note5")],
  };
}
const language = (path: string) => /messages\.(.+)\.ts$/.exec(path)![1]!;
const pdfText = (drawing: ReturnType<typeof generateDrawing>, lang?: string) => new TextDecoder().decode(drawingToPdf(drawing, lang));
const pageTexts = (drawing: ReturnType<typeof generateDrawing>) => drawing.pages.flatMap((page) => page.primitives.flatMap((p) => (p.kind === "text" ? [p.text] : [])));

describe("drawing PDF in languages its fonts cannot write (round 28, finding 6)", () => {
  it("keeps the sheet's words in every language the PDF can write and falls back to English only for ru, uk, ar, he, th", () => {
    const fallback = Object.keys(FILES).filter((path) => drawingLabelsForPdf(labelsOf(path)) === DRAWING_LABELS_EN && language(path) !== "en").map(language).sort();
    expect(fallback).toEqual(["ar", "he", "ru", "th", "uk"]);
  });

  it("writes Turkish dotless i as i rather than a question mark", () => {
    const path = Object.keys(FILES).find((entry) => language(entry) === "tr")!;
    const labels = labelsOf(path);
    expect(drawingLabelsForPdf(labels)).toBe(labels);
    const drawing = generateDrawing([box()], "Part", labels);
    expect(pdfText(drawing, "tr")).toContain("yazdir");
  });

  it("lays the PDF pages out in English for Russian while the SVG keeps Russian", () => {
    const path = Object.keys(FILES).find((entry) => language(entry) === "ru")!;
    const labels = labelsOf(path);
    const drawing = generateDrawing([box()], "Part", labels);
    expect(drawingToSvg(drawing)).toContain(labels.notes);
    const texts = pageTexts(drawing);
    expect(texts).toContain(DRAWING_LABELS_EN.notes);
    expect(texts.some((text) => text.includes(DRAWING_LABELS_EN.front))).toBe(true);
    expect(texts.some((text) => text.includes(labels.notes))).toBe(false);
    // No sheet word turns into question marks; the title (Part) is plain too.
    const pdf = pdfText(drawing, "ru");
    expect(pdf).toContain("(NOTES)");
    expect(pdf).not.toMatch(/\(\?{3,}/);
  });

  it("leaves German PDFs in German", () => {
    const path = Object.keys(FILES).find((entry) => language(entry) === "de")!;
    const labels = labelsOf(path);
    const texts = pageTexts(generateDrawing([box()], "Teil", labels));
    expect(texts.some((text) => text.includes(labels.notes))).toBe(true);
    expect(texts).not.toContain(DRAWING_LABELS_EN.notes);
  });

  it("writes both halves of a letter beyond the Basic Multilingual Plane as UCS-2 hex", () => {
    expect(ucs2Hex("図\u{2000B}")).toBe("<56F3D840DC0B>");
    expect(ucs2Hex("部品")).toBe("<90E854C1>");
  });
});

describe("copies of parts once grouped (round 28, finding 7)", () => {
  it("gives a copy of an ungrouped part a base of its own, so a named selection of the original does not take it in", () => {
    const original = shape(derivedLocalId("box-1", "ungroup"));
    const copy = cloneWorkplaneShapeTreeWithFreshIds(original, "copy");
    expect(localIdBase(copy.id)).not.toBe(localIdBase(original.id));
    expect(copy.id.startsWith("box-1-copy-")).toBe(true);
    expect(selectionSetIds({ name: "Set", ids: [original.id] }, [original, copy])).toEqual([original.id]);
    // The copy, grouped and ungrouped again, is still known by its own set.
    const again = shape(derivedLocalId(derivedLocalId(copy.id, "group-child"), "ungroup"));
    expect(selectionSetIds({ name: "Copies", ids: [copy.id] }, [original, again])).toEqual([again.id]);
  });

  it("gives the parts of a copied group bases of their own", () => {
    const group = shape("group-1", { kind: "mesh", groupedShapes: [shape(derivedLocalId("part-1", "group-child"))] });
    const copy = cloneWorkplaneShapeTreeWithFreshIds(group, "copy");
    expect(localIdBase(copy.groupedShapes![0]!.id)).not.toBe("part-1");
  });

  it("keeps a rib copied with its part the copy's rib, and a rib copied alone its part's", () => {
    const part = shape(derivedLocalId("part-1", "group-child"));
    const rib = shape("rib-1", { supportRibFor: "part-1" });
    const group = shape("group-1", { kind: "mesh", groupedShapes: [part, rib] });
    const copy = cloneWorkplaneShapeTreeWithFreshIds(group, "copy");
    const [partCopy, ribCopy] = copy.groupedShapes!;
    expect(supportRibHolds(partCopy!, ribCopy!)).toBe(true);
    expect(supportRibHolds(part, ribCopy!)).toBe(false);
    // Copied side by side as loose objects, too.
    const [loosePart, looseRib] = cloneWorkplaneShapesWithFreshIds([shape(derivedLocalId("part-2", "ungroup")), shape("rib-2", { supportRibFor: "part-2" })], "copy");
    expect(supportRibHolds(loosePart!, looseRib!)).toBe(true);
    // A rib copied alone leaves its part behind, so it drops the link (round 33, 24.2).
    const lone = cloneWorkplaneShapeTreeWithFreshIds(rib, "copy");
    expect(lone.supportRibFor).toBeUndefined();
  });

  it("leaves the base of ids already stored as it was", () => {
    expect(localIdBase("box-1-ungroup-a-copy-b")).toBe("box-1");
  });
});

describe("folders in what a fillet remembers of a group (round 28, finding 8)", () => {
  const filleted = () => {
    const before = shape("group-1", { kind: "mesh", listFolder: "F", groupedShapes: [shape("a", { listFolder: "F" }), shape("b", { listFolder: "F" })] });
    return shape("group-1", {
      kind: "mesh", listFolder: "F",
      edgeTreatmentHistory: [{ id: "h1", createdAt: 1, feature: { kind: "fillet", amount: 1, edgeCount: 1 }, before }],
    });
  };
  const folders = (value: WorkplaneShape): (string | undefined)[] => [value.listFolder, ...(value.groupedShapes ?? []).flatMap(folders)];

  it("takes a deleted folder off the remembered group too, so taking the fillet off does not bring it back", () => {
    const removed = renamedListFolder(filleted(), "F", undefined);
    const restored = restoreShapeBeforeEdgeTreatment(removed, removed.edgeTreatmentHistory![0]!);
    expect(folders(restored)).toEqual([undefined, undefined, undefined]);
  });

  it("renames it there and moves it with the group", () => {
    const renamed = renamedListFolder(filleted(), "F", "G");
    expect(folders(restoreShapeBeforeEdgeTreatment(renamed, renamed.edgeTreatmentHistory![0]!))).toEqual(["G", "G", "G"]);
    const moved = withListFolder(filleted(), "H");
    expect(folders(restoreShapeBeforeEdgeTreatment(moved, moved.edgeTreatmentHistory![0]!))).toEqual(["H", "H", "H"]);
  });

  it("hands back the same shape when nothing changes", () => {
    const value = filleted();
    expect(withListFolder(value, "F")).toBe(value);
    expect(renamedListFolder(value, "X", "Y")).toBe(value);
  });
});

let host: HTMLDivElement | null = null;
let unmount: (() => void) | null = null;
afterEach(() => {
  unmount?.();
  unmount = null;
  host?.remove();
  host = null;
});

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  unmount = () => act(() => root.unmount());
  return host;
}

describe("the drawing dimensions window holds the keys (round 28, finding 9)", () => {
  it("is marked aria-modal, so the editor leaves Ctrl+D, Ctrl+X and Delete alone, and Escape from outside closes it", () => {
    let closed = 0;
    mount(createElement(DrawingDimensionsWindow, {
      load: () => new Promise(() => {}), sourceKey: 1, dimensions: [], onChange: () => {}, onClose: () => { closed += 1; },
    }));
    expect(document.querySelector('[data-testid="drawing-dimensions-window"]')?.getAttribute("aria-modal")).toBe("true");
    expect(modalHoldsKeys()).toBe(true);
    (document.activeElement as HTMLElement | null)?.blur();
    act(() => { document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(closed).toBe(1);
  });
});

describe("a group with its shape locked in the object list (round 28, finding 10)", () => {
  const group = (extra: Partial<WorkplaneShape>) => shape("group", { kind: "mesh", groupedShapes: [shape("left"), shape("right")], ...extra });
  const render = (value: WorkplaneShape) => {
    const list = mount(createElement(ObjectListPanel, {
      shapes: [value], selectedIds: [], onSelectShape: () => {}, onToggleLock: () => {}, onToggleHidden: () => {},
      onOpenGroup: () => {}, onOpenGroupPart: () => {}, onClose: () => {},
    }));
    act(() => (list.querySelector(".outliner-expand-toggle") as HTMLButtonElement).click());
    return list;
  };

  it("offers neither the Edit group button nor parts that open it", () => {
    const list = render(group({ shapeLocked: true }));
    expect(list.querySelector(".open-group-btn")).toBeNull();
    expect(list.querySelectorAll('[data-testid="outliner-group-part"]')).toHaveLength(0);
  });

  it("still offers both on a group that is not held", () => {
    const list = render(group({}));
    expect(list.querySelector(".open-group-btn")).not.toBeNull();
    expect(list.querySelectorAll('[data-testid="outliner-group-part"]')).toHaveLength(2);
  });
});
