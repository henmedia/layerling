import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { drawingDimensionPrimitives, drawingSnapTargets, resolveDrawingDimensions } from "@/lib/drawingDimensions";
import { generateDrawing } from "@/lib/drawingExport";
import type { DrawingDimension } from "@/lib/drawingInfo";
import type { DrawingMesh } from "@/lib/drawingProjection";

// Round 16: a bore's dimension while it is placed, and bores round one centre (a counterbore's pocket and its shaft).

function meshFromGeometry(geometry: THREE.BufferGeometry, offset = 0): DrawingMesh {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = source.getAttribute("position");
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < positions.count; i++) vertices.push([positions.getX(i), positions.getY(i), positions.getZ(i) + offset]);
  for (let i = 0; i < positions.count; i += 3) faces.push([i, i + 1, i + 2]);
  return { vertices, faces };
}

/** A 30 x 20 plate with a bore of this diameter at (12, 8), from z to z + depth. */
function plate(diameter: number, z: number, depth: number): DrawingMesh {
  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  outline.lineTo(30, 0);
  outline.lineTo(30, 20);
  outline.lineTo(0, 20);
  outline.lineTo(0, 0);
  const hole = new THREE.Path();
  hole.absarc(12, 8, diameter / 2, 0, Math.PI * 2, true);
  outline.holes.push(hole);
  return meshFromGeometry(new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false, curveSegments: 32 }), z);
}

/** An M3 counterbore: the 3.4 mm shaft through 7 mm, the 6.5 mm pocket 3 mm deep over it. */
function counterbored(): DrawingMesh {
  const shaft = plate(3.4, 0, 7);
  const pocket = plate(6.5, 7, 3);
  const base = shaft.vertices.length;
  return { vertices: [...shaft.vertices, ...pocket.vertices], faces: [...shaft.faces, ...pocket.faces.map(([a, b, c]) => [a + base, b + base, c + base] as [number, number, number])] };
}

describe("a bore's dimension (round 16)", () => {
  it("draws while it is placed, from the diameter it keeps", () => {
    const projection = { width: 30, height: 20 };
    const preview: DrawingDimension = { view: "F", kind: "diameter", a: [12, 8], b: [30, 25], at: 6.5 };
    const texts = drawingDimensionPrimitives(projection, preview).flatMap((p) => (p.kind === "text" ? [p.text] : []));
    expect(texts).toEqual(["Ø 6.50"]);
    // Saved as before, with 0, it draws only once resolved onto its bore.
    expect(drawingDimensionPrimitives(projection, { ...preview, at: 0 })).toEqual([]);
  });

  it("keeps to the one of several bores round a centre that was picked", () => {
    const drawing = generateDrawing([counterbored()], "Counterbore");
    const front = drawing.views.find((view) => view.id === "F")!;
    const bores = drawingSnapTargets(front).bores;
    expect(bores.map((bore) => Number(bore.diameter.toFixed(1))).sort((a, b) => a - b)).toEqual([3.4, 6.5]);
    const centre = bores[0]!.center;
    const first = bores[0]!.diameter;
    const dimension = (at: number): DrawingDimension => ({ view: "F", kind: "diameter", a: centre, b: [centre[0] + 15, centre[1] + 15], at });
    const values = resolveDrawingDimensions(drawing.views, [dimension(6.5), dimension(3.4), dimension(0)]).resolved.map((entry) => Number(entry.value.toFixed(1)));
    // 0, as saved before this: the first bore, as it always was.
    expect(values).toEqual([6.5, 3.4, Number(first.toFixed(1))]);
  });
});
