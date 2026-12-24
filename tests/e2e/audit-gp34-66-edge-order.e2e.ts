import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";

import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import * as catalog from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import released from "../fixtures/gp34-66-edge-order.json";

// Saved fillets name an edge by its number. These bodies have the arc of an oval that a STEP file wants drawn from the
// other side (cadProfileSolid.ts, ellipseArcEdge); drawn so for every body, two of their edges changed places. The
// fixture holds the middle of every edge in the order of version 1.212.0.

const SHAPES: Record<string, [string, Partial<WorkplaneShape>]> = {
  "slice 45": ["cylinder", { width: 40, depth: 20, height: 10, cylinderAngle: 45 }],
  "slice 60": ["cylinder", { width: 40, depth: 20, height: 10, cylinderAngle: 60 }],
  "slice 90": ["cylinder", { width: 40, depth: 20, height: 10, cylinderAngle: 90 }],
  "sector 60": ["sector", { width: 40, depth: 20, height: 5, sectorAngle: 60 }],
  "sector 90 hollow": ["sector", { width: 40, depth: 20, height: 5, sectorAngle: 90, sectorInnerDiameter: 8, sectorEndRadius: 1 }],
  "curved arrow 90": ["arrow", { width: 60, depth: 30, height: 5, arrowStyle: "curved", arrowAngle: 90 }],
  "rounded box, wide foot": ["roundedBox", { width: 20, depth: 40, height: 10, cornerFillet: 5, taperBottomWidth: 40, taperBottomDepth: 20 }],
  "rounded box, wide top": ["roundedBox", { width: 20, depth: 40, height: 10, cornerFillet: 5, taperTopWidth: 40, taperTopDepth: 20 }],
};

describe("edge numbers of bodies with arcs of an oval (audit gp34-66)", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  it.each(Object.keys(SHAPES))("%s: as in version 1.212.0", (name) => {
    const [kind, settings] = SHAPES[name];
    const asset = [...catalog.toolbarShapeAssets, ...catalog.libraryShapeAssets].find((entry) => entry.kind === kind)!;
    const shape = canonicalizeShape({ ...catalog.makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...settings, size: Math.max(settings.width!, settings.depth!) } as WorkplaneShape);
    const solid = profileExtrusionSolid(cad, cadModifierProfileForShape(shape)!);
    const middles = cad.getSubShapes(solid, "edge").map((edge) => {
      const { first, last } = cad.curveParameters(edge) as { first: number; last: number };
      const { x, y, z } = cad.curvePointAtParam(edge, (first + last) / 2);
      return [x, y, z];
    });
    const expected = (released as Record<string, number[][]>)[name];
    expect(middles.length).toBe(expected.length);
    middles.forEach((middle, index) => middle.forEach((value, axis) => expect(Math.abs(value - expected[index][axis]), `edge ${index}`).toBeLessThan(0.01)));
  });
});
