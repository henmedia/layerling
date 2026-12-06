import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { createRoundedBoxGeometry } from "@/lib/roundedBoxGeometry";
import { transformMesh } from "@/lib/editorMeshCore";

/*
 * Round 17, point 1: a rounded box whose end radius is more than half its narrower side is drawn with an elliptical
 * end, which the kernel's circular round turned inside out (10 x 10 x 30 with 6 mm: valid, the same volume within the
 * check, but the middle of the top outside the body). It stays a mesh. And two ends that meet in the middle (the
 * slider's end) failed in the kernel; they are now trimmed 0.02 mm short of the height and come out exact.
 */

function box(width: number, depth: number, height: number, top: number, bottom?: number): WorkplaneShape {
  return { id: "rb", name: "roundedBox", kind: "roundedBox", x: 0, z: 0, elevation: 0, size: width, width, depth, height, rotation: 0, color: "#ff8800", cornerFillet: 4, topBottomFillet: top, bottomFillet: bottom, roundedBoxQuality: 24 } as WorkplaneShape;
}

function localMesh(source: WorkplaneShape) {
  const geometry = createRoundedBoxGeometry({ width: source.width!, depth: source.depth!, height: source.height, cornerFillet: source.cornerFillet, topBottomFillet: source.topBottomFillet, bottomFillet: source.bottomFillet, roundedBoxQuality: source.roundedBoxQuality });
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  const vertices: Array<[number, number, number]> = [];
  for (let i = 0; i < position.count; i += 1) vertices.push([position.getX(i), position.getY(i), position.getZ(i)]);
  const faces: Array<[number, number, number]> = [];
  for (let i = 0; i + 2 < vertices.length; i += 3) faces.push([i, i + 1, i + 2]);
  return { name: "roundedBox", vertices, faces };
}

describe("rounded box ends (round 17)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  function build(source: WorkplaneShape) {
    const profile = cadModifierProfileForShape(source);
    expect(profile).not.toBeNull();
    const mesh = transformMesh(localMesh(source), source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const solid = profileExtrusionSolid(cad, { ...(profile as CadModifierProfilePart), expected });
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.containsPoint(solid, { x: 0, y: source.height - 0.1, z: 0 }, 1e-4)).toBe(true);
    expect(cad.containsPoint(solid, { x: 0, y: 0.1, z: 0 }, 1e-4)).toBe(true);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    return { volume: cad.getVolume(solid), meshVolume: expected.volume, box: cad.getBoundingBox(solid) };
  }

  it.each([
    ["10 x 10 x 30, 6 mm", box(10, 10, 30, 6)],
    ["10 x 10 x 30, 8 mm", box(10, 10, 30, 8)],
    ["10 x 20 x 30, 8 mm", box(10, 20, 30, 8)],
    ["10 x 10 x 30, 6 mm top and 2 mm bottom", box(10, 10, 30, 6, 2)],
  ])("keeps %s (an elliptical end) as the mesh", (_name, source) => {
    expect(cadModifierProfileForShape(source)).toBeNull();
  });

  it("still builds an end exactly half the narrower side", () => {
    build(box(10, 10, 30, 5));
  });

  it.each([
    ["20 x 20 x 10, 5 mm", box(20, 20, 10, 5)],
    ["20 x 20 x 10, 3 and 7 mm", box(20, 20, 10, 3, 7)],
    ["20 x 20 x 20, 10 mm", box(20, 20, 20, 10)],
    ["40 x 30 x 14, 7 mm", box(40, 30, 14, 7)],
  ])("builds %s, two ends that meet in the middle, as an exact body", (_name, source) => {
    const { volume, meshVolume, box: bounds } = build(source);
    expect(Math.abs(volume / meshVolume - 1)).toBeLessThan(0.04);
    expect(bounds.ymin).toBeCloseTo(0, 5);
    expect(bounds.ymax).toBeCloseTo(source.height, 5);
  });

  it("leaves an ordinary box as it was", () => {
    // measured before the change: 7459.07 mm3
    expect(build(box(20, 20, 20, 3)).volume).toBeCloseTo(7459.07, 1);
  });
});
