import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { drawingSnapTargets, resolveDrawingDimensions } from "@/lib/drawingDimensions";
import { drawingToPdf, drawingToSvg, generateDrawing } from "@/lib/drawingExport";
import { drawingInfoFor, normalizeDesignDrawingInfo, normalizeDrawingDimensions, MAX_DRAWING_DIMENSIONS, type DrawingDimension } from "@/lib/drawingInfo";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { DrawingMesh } from "@/lib/drawingProjection";
import type { WorkplaneShape } from "@/types/layerling";

// Forum, Lofo 628562: dimensions picked by hand on the views of the 2D drawing.

function meshFromGeometry(geometry: THREE.BufferGeometry): DrawingMesh {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = source.getAttribute("position");
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < positions.count; i++) vertices.push([positions.getX(i), positions.getY(i), positions.getZ(i)]);
  for (let i = 0; i < positions.count; i += 3) faces.push([i, i + 1, i + 2]);
  return { vertices, faces };
}

/** A 50 x 30 plate, 10 thick, with a 6 mm bore at (12, 8), a step cut out of its upper right and a round corner. */
function steppedPlate() {
  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  outline.lineTo(50, 0);
  outline.lineTo(50, 20);
  outline.lineTo(35, 20);
  outline.lineTo(35, 25);
  outline.absarc(30, 25, 5, 0, Math.PI / 2, false);
  outline.lineTo(0, 30);
  outline.lineTo(0, 0);
  const hole = new THREE.Path();
  hole.absarc(12, 8, 3, 0, Math.PI * 2, true);
  outline.holes.push(hole);
  return meshFromGeometry(new THREE.ExtrudeGeometry(outline, { depth: 10, bevelEnabled: false, curveSegments: 24 }));
}

const near = (points: Array<[number, number]>, [x, y]: [number, number]) => points.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.01);

describe("dimensions picked by hand", () => {
  it("snaps to the corners and bores of a view, not to every step of an arc", () => {
    const drawing = generateDrawing([steppedPlate()], "Plate");
    const front = drawing.views[0]!;
    const targets = drawingSnapTargets(front);
    for (const corner of [[0, 0], [50, 0], [50, 20], [35, 20], [0, 30]] as Array<[number, number]>) expect(near(targets.points, corner)).toBe(true);
    // The arc's own steps are no corners.
    expect(near(targets.points, [30 + 5 * Math.cos(Math.PI / 4), 25 + 5 * Math.sin(Math.PI / 4)])).toBe(false);
    expect(targets.bores).toHaveLength(1);
    expect(targets.bores[0]!.center[0]).toBeCloseTo(12, 3);
    expect(targets.bores[0]!.diameter).toBeCloseTo(6, 2);
    // The straight edges, corner to corner: the bottom is 50 long, the step 15.
    const lengths = targets.edges.map((edge) => Math.hypot(edge.b[0] - edge.a[0], edge.b[1] - edge.a[1]));
    expect(lengths.some((length) => Math.abs(length - 50) < 0.01)).toBe(true);
    expect(lengths.some((length) => Math.abs(length - 15) < 0.01)).toBe(true);
  });

  it("draws the dimensions on the sheet, with their numbers, and makes room for them", () => {
    const dimensions: DrawingDimension[] = [
      { view: "F", kind: "horizontal", a: [12, 8], b: [35, 20], at: 40 },
      { view: "F", kind: "vertical", a: [50, 0], b: [50, 20], at: 58 },
      { view: "F", kind: "aligned", a: [0, 0], b: [35, 20], at: -8 },
      { view: "F", kind: "diameter", a: [12, 8], b: [-8, 20], at: 0 },
    ];
    const plain = generateDrawing([steppedPlate()], "Plate");
    const drawing = generateDrawing([steppedPlate()], "Plate", undefined, { dimensions });
    expect(drawing.droppedDimensions).toBe(0);
    expect(drawing.dimensions.map((dimension) => Number(dimension.value.toFixed(2)))).toEqual([23, 20, Number(Math.hypot(35, 20).toFixed(2)), 6]);
    const texts = drawing.primitives.flatMap((p) => (p.kind === "text" ? [p.text] : []));
    expect(texts).toEqual(expect.arrayContaining(["23.00", "20.00", Math.hypot(35, 20).toFixed(2), "Ø 6.00"]));
    // The line above the part pushes the front view down, so nothing runs into the frame.
    const front = (sheet: typeof drawing) => sheet.primitives.find((p) => p.kind === "text" && p.text === "Plate — Front · 1:1")!;
    expect(front(drawing).kind === "text" && front(plain).kind === "text" && front(drawing).at[1] > front(plain).at[1]).toBe(true);
    for (const primitive of drawing.primitives) {
      const points = primitive.kind === "line" ? [primitive.a, primitive.b] : [primitive.at];
      for (const [x, y] of points) {
        expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(drawing.width);
        expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(drawing.height);
      }
    }
    expect(drawingToSvg(drawing)).toContain(">Ø 6.00</text>");
    // WinAnsi has Ø (216): octal 330 in the PDF string.
    expect(new TextDecoder().decode(drawingToPdf(drawing))).toContain("(\\330 6.00)");
  });

  it("leaves out a dimension whose point is no corner or bore any more, and says how many", () => {
    const dimensions: DrawingDimension[] = [
      { view: "F", kind: "horizontal", a: [0, 0], b: [50, 0], at: -6 },
      { view: "F", kind: "horizontal", a: [0, 0], b: [44, 0], at: -12 },
      { view: "T", kind: "diameter", a: [12, 8], b: [0, 0], at: 0 },
    ];
    const drawing = generateDrawing([steppedPlate()], "Plate", undefined, { dimensions });
    expect(drawing.dimensions).toHaveLength(1);
    expect(drawing.droppedDimensions).toBe(2);
    const { resolved } = resolveDrawingDimensions(drawing.views, [{ view: "F", kind: "vertical", a: [50.03, 0.02], b: [50, 20], at: 60 }]);
    expect(resolved[0]!.a).toEqual([expect.closeTo(50, 6), expect.closeTo(0, 6)]);
  });

  it("keeps the dimensions on the page of their view when the PDF is split", () => {
    const box = meshFromGeometry(new THREE.BoxGeometry(180, 100, 80));
    const drawing = generateDrawing([box], "Bracket", undefined, { dimensions: [{ view: "T", kind: "horizontal", a: [0, 0], b: [180, 0], at: -8 }] });
    expect(drawing.pages).toHaveLength(3);
    const pageWith = drawing.pages.findIndex((page) => page.primitives.some((p) => p.kind === "text" && p.text.endsWith("Top · 1:1")));
    const lines = (page: (typeof drawing.pages)[number]) => page.primitives.filter((p) => p.kind === "line").length;
    const plain = generateDrawing([box], "Bracket");
    expect(lines(drawing.pages[pageWith]!)).toBeGreaterThan(lines(plain.pages[pageWith]!));
    drawing.pages.forEach((page, index) => { if (index !== pageWith) expect(lines(page)).toBe(lines(plain.pages[index]!)); });
  });

  it("reads only well-formed dimensions, keeps them without a number and passes them to the drawing", () => {
    const good = { view: "R", kind: "vertical", a: [0, 0], b: [0, 10], at: -5 };
    expect(normalizeDrawingDimensions([good, { ...good, view: "X" }, { ...good, kind: "radius" }, { ...good, a: [0, Number.NaN] }, { ...good, at: "far" }, null])).toEqual([good]);
    expect(normalizeDrawingDimensions([{ view: "F", kind: "diameter", a: [1, 2], b: [3, 4] }])).toEqual([{ view: "F", kind: "diameter", a: [1, 2], b: [3, 4], at: 0 }]);
    expect(normalizeDrawingDimensions(Array.from({ length: MAX_DRAWING_DIMENSIONS + 5 }, () => good))).toHaveLength(MAX_DRAWING_DIMENSIONS);
    expect(normalizeDesignDrawingInfo({ number: "", revision: "", dimensions: [good] })).toEqual({ number: "", revision: "", dimensions: [good] });
    expect(normalizeDesignDrawingInfo({ number: "", revision: "", dimensions: [] })).toBeNull();
    expect(drawingInfoFor(null, { dimensions: [good as DrawingDimension] }).dimensions).toEqual([good]);
    expect(drawingInfoFor(null).dimensions).toEqual([]);
  });

  it("travels with the design in its .lyl file", async () => {
    const box: WorkplaneShape = { id: "b", name: "Box", kind: "box", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0 };
    const dimensions: DrawingDimension[] = [{ view: "F", kind: "horizontal", a: [0, 0], b: [20, 0], at: -6 }];
    const file = await exportLylProject({
      projectName: "Drawn",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [box],
      history: [editorHistoryEntry([box], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      drawingInfo: { number: "", revision: "", dimensions },
    });
    expect((await importLylProject(file)).drawingInfo).toEqual({ number: "", revision: "", dimensions });
  });
});
