import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { checkPrint } from "@/lib/printCheck";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const kernel = await Module();
  kernel.setup();
  rememberManifoldRuntime(kernel);
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await setLanguage("en", false);
});

function box(id: string, x: number, z: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#12a4cc",
    x,
    z,
    elevation: 0,
    size: 16,
    width: 16,
    depth: 16,
    height: 12,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    ...overrides,
  });
}

describe("Audit gp14-06: checkPrint clusters disjoint bodies", () => {
  it("produces identical print-check results for mixed overlapping, touching, floating, thin-walled, and hole-cut bodies", async () => {
    const shapes: WorkplaneShape[] = [
      // Overlapping pair -> 1 joined piece with both owners
      box("overlap-a", 0, 0),
      box("overlap-b", 8, 0),
      // Stacked pair (touching on Y) -> 1 joined piece on plate
      box("stack-bottom", 40, 0, { height: 10 }),
      box("stack-top", 40, 0, { elevation: 10, height: 10 }),
      // Floating body -> 1 floating piece
      box("floater", 80, 0, { elevation: 15, height: 10 }),
      // Thin wall standing on plate
      box("thin-wall", 120, 0, { width: 0.4, depth: 20, height: 12 }),
      // Disjoint body with a loose hole cut through it
      box("holed", 160, 0),
      box("holed-cut", 160, 0, { hole: true, width: 6, depth: 6, height: 16, elevation: -2 }),
    ];

    const result = await checkPrint(shapes, { nozzle: 0.4, overhangAngle: 45 });
    expect(result.joined).toBe(true);
    expect(result.unchecked).toEqual([]);
    expect(result.pieces).toHaveLength(5);

    const byIds = new Map(result.pieces.map((piece) => [piece.ids.join(","), piece]));
    expect(byIds.get("overlap-a,overlap-b")).toMatchObject({ onPlate: true, floating: false });
    expect(byIds.get("stack-bottom,stack-top")).toMatchObject({ onPlate: true, floating: false, heightMm: 20 });
    expect(byIds.get("floater")).toMatchObject({ onPlate: false, floating: true });
    expect(byIds.get("thin-wall")).toMatchObject({ onPlate: true, floating: false });
    expect(byIds.get("holed")).toMatchObject({ onPlate: true, floating: false });

    expect(result.thinWalls?.places.some((place) => place.id === "thin-wall" && place.thinnestMm < 0.5)).toBe(true);
    // Footprint of holed 16x16 box minus 6x6 hole is 256 - 36 = 220 mm^2.
    expect(byIds.get("holed")?.footprintMm2).toBeCloseTo(220, 0);
  });

  it("checks 300 disjoint bodies without quadratic decompose slowdown", async () => {
    const shapes: WorkplaneShape[] = [];
    for (let i = 0; i < 300; i += 1) {
      shapes.push(box(`b-${i}`, (i % 20) * 24, Math.floor(i / 20) * 24));
    }
    const result = await checkPrint(shapes, { nozzle: 0.4, overhangAngle: 45 });
    expect(result.joined).toBe(true);
    expect(result.pieces).toHaveLength(300);
    expect(result.pieces.every((piece) => piece.onPlate && !piece.floating && piece.ids.length === 1)).toBe(true);
  });
});
