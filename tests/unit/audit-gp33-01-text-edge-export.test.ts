import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { textEdgeExportPieces } from "@/lib/textFill";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const text = (more: Partial<WorkplaneShape>): WorkplaneShape => ({
  id: "t", name: "Anna", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 50, depth: 14, size: 50, height: 3, text: "Anna", font: "Sans", ...more,
});

describe("Audit gp33-01: textEdgeExportPieces keeps smooth loft on straight walls", () => {
  it("lofts a 1-step chamfer into 3 Y-levels instead of falling back to stair-stepped slabs", () => {
    const pieces = textEdgeExportPieces(runtime, text({ textEdge: { kind: "chamfer", size: 0.4 } }));
    expect(pieces).not.toBeNull();
    expect(pieces!.length).toBe(4);
    for (const piece of pieces!) {
      const ys = new Set<string>();
      for (let i = 1; i < piece.positions.length; i += 3) ys.add(piece.positions[i].toFixed(3));
      // Straight wall [0, 2.6] + 1 chamfer band [2.6, 3.0] = exactly 3 Y-levels (slabs made 6+).
      expect(ys.size).toBe(3);
    }
  });

  it("lofts a round edge on both ends cleanly without falling back to stair-stepped slabs", () => {
    const pieces = textEdgeExportPieces(runtime, text({ textEdge: { kind: "round", size: 0.4, side: "both" } }));
    expect(pieces).not.toBeNull();
    expect(pieces!.length).toBe(4);
    for (const piece of pieces!) {
      const ys = new Set<string>();
      for (let i = 1; i < piece.positions.length; i += 3) ys.add(piece.positions[i].toFixed(3));
      // 3 steps bottom + straight wall + 3 steps top = 8 Y-levels (slabs made 12+).
      expect(ys.size).toBe(8);
    }
  });

  it("leaves out only the crumb that is too thin for its edge, as the drawn text does, not the whole text", () => {
    const shape = text({
      text: "@", font: "Serif", width: 4, depth: 4, size: 4, height: 0.6,
      textEdge: { kind: "chamfer", size: 0.3, side: "both" }, textStroke: { width: 1.92, mode: "grow", align: "outside" },
    });
    const drawn = shapeToManifoldSolid(runtime, shape, [])!;
    const pieces = textEdgeExportPieces(runtime, shape);
    expect(pieces).not.toBeNull();
    const bodies = pieces!.map(({ positions, indices }) => new runtime.Manifold(
      new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(positions), triVerts: new Uint32Array(indices) }),
    ));
    expect(Math.abs(bodies.reduce((sum, body) => sum + body.volume(), 0) / drawn.volume() - 1)).toBeLessThan(0.01);
    // As many separate shells as drawn: nothing the view shows is missing from the file.
    expect(bodies.flatMap((body) => body.decompose()).length).toBe(drawn.decompose().length);
  });
});
