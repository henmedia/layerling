import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { clearanceRowIds, printCheckLineIds } from "@/components/workplane/checkResultPlaces";
import { checkClearance, clearancePairKey } from "@/lib/clearanceCheck";
import { groupedShape } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkLayers } from "@/lib/layerCheck";
import { checkPrint, printCheckFloating, printCheckTopLevelId } from "@/lib/printCheck";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function box(id: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: 10,
    depth: 10,
    size: 10,
    height: 10,
    locked: false,
    hidden: false,
    ...patch,
  } as WorkplaneShape;
}

function bundleOf(id: string, name: string, children: WorkplaneShape[]): WorkplaneShape {
  const group = groupedShape(children)!;
  return canonicalizeShape({ ...group, id, name, groupOperation: "bundle" });
}

describe("Audit gp35-23: checks on a bundle's parts report the outermost bundle id", () => {
  // Two bundles whose children intentionally share the same base ids ("base", "air"), one nested.
  const firstBundle = bundleOf("bundle-first", "First", [
    bundleOf("nested-inner", "Inner", [
      box("base", { x: -45, elevation: 0 }),
      box("air", { x: -30, elevation: 0 }),
    ]),
    box("anchor", { x: -15, elevation: 0 }),
  ]);

  const secondBundle = bundleOf("bundle-second", "Second", [
    box("base", { x: 20, elevation: 0 }),
    box("air", { x: 50, elevation: 10 }), // floats 10 mm above the plate with nothing underneath
  ]);

  const neighbour = box("neighbour", { x: 30.2, elevation: 0 }); // 0.2 mm tight gap to secondBundle's base

  it("leads back to the second bundle in layerCheck, printCheck and clearanceCheck", async () => {
    const shapes = [firstBundle, secondBundle, neighbour];

    const layers = await checkLayers(shapes);
    const floatFinding = layers.findings.find((f) => f.kind === "floatsAbove");
    expect(floatFinding).toBeDefined();
    expect(floatFinding!.partIds).toEqual(["bundle-second"]);
    expect(printCheckTopLevelId(shapes, floatFinding!.partIds[0])).toBe("bundle-second");

    const print = await checkPrint(shapes);
    const floating = printCheckFloating(print);
    expect(floating).toHaveLength(1);
    expect(floating[0].ids).toEqual(["bundle-second"]);
    expect(printCheckLineIds(print, "floating")).toEqual(["bundle-second"]);
    expect(printCheckTopLevelId(shapes, floating[0].ids[0])).toBe("bundle-second");

    const clearance = await checkClearance(shapes, { threshold: 0.3 });
    expect(clearance.tight).toHaveLength(1);
    const tightKey = clearancePairKey(clearance.tight[0].a, clearance.tight[0].b);
    expect(clearanceRowIds(clearance, tightKey).sort()).toEqual(["bundle-second", "neighbour"]);
  });

  it("keeps the bundle id when a loose hole cuts a bundle's part", async () => {
    const looseHole = box("cutter", { hole: true, x: 50, elevation: 14, width: 4, depth: 4, height: 4 });
    const shapes = [firstBundle, secondBundle, neighbour, looseHole];

    const layers = await checkLayers(shapes);
    const floatFinding = layers.findings.find((f) => f.kind === "floatsAbove");
    expect(floatFinding).toBeDefined();
    expect(floatFinding!.partIds).toEqual(["bundle-second"]);

    const print = await checkPrint(shapes);
    expect(printCheckLineIds(print, "floating")).toEqual(["bundle-second"]);

    const clearance = await checkClearance(shapes, { threshold: 0.3 });
    expect(clearance.tight).toHaveLength(1);
    const tightKey = clearancePairKey(clearance.tight[0].a, clearance.tight[0].b);
    expect(clearanceRowIds(clearance, tightKey).sort()).toEqual(["bundle-second", "neighbour"]);
  });

  it("reports thin-wall places and open meshes inside a bundle under the bundle id, without skipping a second broken part", async () => {
    const thinPart = box("thin-wall", { x: 0, width: 0.5, depth: 20, height: 10 });
    const thinBundle = bundleOf("bundle-thin", "Thin bundle", [
      thinPart,
      box("anchor", { x: 20, width: 10, depth: 10, height: 10 }),
    ]);
    const print = await checkPrint([thinBundle], { nozzle: 0.4 });
    expect(print.thinWalls?.places.length).toBeGreaterThan(0);
    for (const place of print.thinWalls!.places) {
      expect(place.id).toBe("bundle-thin");
    }

    // Two broken open meshes inside one bundle: both must still be accounted for under bundle id.
    const openMesh = (id: string, x: number): WorkplaneShape => ({
      id,
      name: id,
      kind: "mesh",
      color: "#888888",
      x,
      z: 0,
      elevation: 0,
      rotation: 0,
      size: 10,
      width: 10,
      depth: 10,
      height: 10,
      locked: false,
      hidden: false,
      importedMesh: {
        // Single triangle: open mesh that Manifold cannot close into a solid.
        positions: [-5, 0, -5, 5, 0, -5, 0, 10, 5],
        normals: [],
        triangleCount: 1,
        sourceFormat: "stl",
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 10,
      },
    } as unknown as WorkplaneShape);
    const brokenBundle = bundleOf("bundle-broken", "Broken", [openMesh("m1", 0), openMesh("m2", 30)]);
    const layersBroken = await checkLayers([brokenBundle]);
    expect(layersBroken.findings.filter((f) => f.kind === "openMesh")).toHaveLength(2);
    for (const finding of layersBroken.findings) {
      expect(finding.partIds).toEqual(["bundle-broken"]);
    }
    expect(layersBroken.unchecked.every((u) => u.id === "bundle-broken")).toBe(true);
  });
});
