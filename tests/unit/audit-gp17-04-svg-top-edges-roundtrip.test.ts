// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { toSvgTopEdges, type SvgEdgeBody } from "@/lib/svgExport";
import { importedColourShapesFromSvg, importedShapeFromSvgWithReport } from "@/lib/svgImport";
import type { DrawingMesh } from "@/lib/drawingProjection";
import type { WorkplaneShape } from "@/types/layerling";

function boxMesh(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): DrawingMesh {
  const vertices: [number, number, number][] = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const faces: [number, number, number][] = [
    [0, 2, 1], [0, 3, 2],
    [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4],
    [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3],
    [1, 2, 6], [1, 6, 5],
  ];
  return { vertices, faces };
}

function meshVolume(shape: WorkplaneShape): number {
  const pos = shape.importedMesh?.positions;
  if (!pos || pos.length < 9) return 0;
  let vol = 0;
  for (let i = 0; i < pos.length; i += 9) {
    const x0 = pos[i]!, y0 = pos[i + 1]!, z0 = pos[i + 2]!;
    const x1 = pos[i + 3]!, y1 = pos[i + 4]!, z1 = pos[i + 5]!;
    const x2 = pos[i + 6]!, y2 = pos[i + 7]!, z2 = pos[i + 8]!;
    vol += (x0 * (y1 * z2 - z1 * y2) + y0 * (z1 * x2 - x1 * z2) + z0 * (x1 * y2 - y1 * x2)) / 6;
  }
  return Math.abs(vol);
}

describe("audit gp17-04: toSvgTopEdges round-trip with coincident inner/outer rings", () => {
  it("re-imports a stacked base + boss exported by toSvgTopEdges in the fallback path and splits colours", () => {
    const bodies: SvgEdgeBody[] = [
      { name: "base", color: "#3b82f6", mesh: boxMesh(0, 0, 0, 60, 10, 40) },
      { name: "boss", color: "#ef4444", mesh: boxMesh(15, 10, 10, 35, 20, 25) },
    ];
    const svg = toSvgTopEdges(bodies, "stacked");
    const whole = importedShapeFromSvgWithReport("stacked.svg", svg);

    expect(whole.skippedShapes).toBe(0);
    expect(whole.shape.width).toBeCloseTo(60, 1);
    expect(whole.shape.depth).toBeCloseTo(40, 1);
    // Coincident inner hole of base + outer ring of boss cancel under EvenOdd, matching Manifold's solid volume.
    expect(meshVolume(whole.shape)).toBeCloseTo(60 * 40 * whole.shape.height, -1);

    const coloured = importedColourShapesFromSvg("stacked.svg", svg, whole);
    expect(coloured).not.toBeNull();
    expect(coloured!.skippedShapes).toBe(0);
    expect(coloured!.parts.length).toBe(2);
    const base = coloured!.parts.find((p) => p.shape.color === "#3b82f6")!.shape;
    const boss = coloured!.parts.find((p) => p.shape.color === "#ef4444")!.shape;
    expect(base.width).toBeCloseTo(60, 1);
    expect(base.depth).toBeCloseTo(40, 1);
    expect(meshVolume(base)).toBeCloseTo((60 * 40 - 20 * 15) * base.height, -1);
    expect(boss.width).toBeCloseTo(20, 1);
    expect(boss.depth).toBeCloseTo(15, 1);
    expect(meshVolume(boss)).toBeCloseTo(20 * 15 * boss.height, -1);
  });

  it("keeps a single hole cut out when an SVG has an odd multiplicity (1 or 3) of identical holes", () => {
    const singleHoleSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="40mm" viewBox="0 0 60 40">
      <path d="M0 0 L60 0 L60 40 L0 40 Z M15 10 L35 10 L35 25 L15 25 Z" fill="#3b82f6" fill-rule="evenodd"/>
    </svg>`;
    const single = importedShapeFromSvgWithReport("single.svg", singleHoleSvg);
    expect(single.skippedShapes).toBe(0);
    expect(meshVolume(single.shape)).toBeCloseTo((60 * 40 - 20 * 15) * single.shape.height, -1);

    const tripleHoleSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="40mm" viewBox="0 0 60 40">
      <path d="M0 0 L60 0 L60 40 L0 40 Z M15 10 L35 10 L35 25 L15 25 Z M15 10 L35 10 L35 25 L15 25 Z M15 10 L35 10 L35 25 L15 25 Z" fill="#3b82f6" fill-rule="evenodd"/>
    </svg>`;
    const triple = importedShapeFromSvgWithReport("triple.svg", tripleHoleSvg);
    expect(triple.skippedShapes).toBe(0);
    expect(meshVolume(triple.shape)).toBeCloseTo((60 * 40 - 20 * 15) * triple.shape.height, -1);
  });
});
