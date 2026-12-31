import { describe, expect, it } from "vitest";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

const allAssets = [...toolbarShapeAssets, ...libraryShapeAssets];

function makeShape(kind: ShapeKind, patch: Partial<WorkplaneShape> = {}, id = `s-${kind}`): WorkplaneShape {
  const asset = allAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    ...patch,
  });
}

function standAtZero(shape: WorkplaneShape): WorkplaneShape {
  const minY = worldBoxOfShapes([shape]).min.y;
  return canonicalizeShape({ ...shape, elevation: (shape.elevation ?? 0) - minY });
}

describe("Audit gp48-19: lying parametric shapes keep their standing plane on typed size edits", () => {
  it("heightPatchKeepingBase uses canonical height so fixed/clamped heights never shift lying bodies", () => {
    const lyingBaseplate = standAtZero(makeShape("gridfinity", { gridfinityType: "baseplate", rotationX: 90 }));
    const bpAfter = canonicalizeShape({ ...lyingBaseplate, ...heightPatchKeepingBase(lyingBaseplate, { height: 12.5 }) });
    expect(worldBoxOfShapes([bpAfter]).min.y).toBeCloseTo(0, 4);
    expect(bpAfter.elevation).toBeCloseTo(lyingBaseplate.elevation ?? 0, 4);

    const lyingJoiner = standAtZero(makeShape("skadis", { skadisPart: "joiner", rotationX: 90 }));
    const joinerAfter = canonicalizeShape({ ...lyingJoiner, ...heightPatchKeepingBase(lyingJoiner, { height: 17.2 }) });
    expect(worldBoxOfShapes([joinerAfter]).min.y).toBeCloseTo(0, 4);
    expect(joinerAfter.elevation).toBeCloseTo(lyingJoiner.elevation ?? 0, 4);

    const lyingBin = standAtZero(makeShape("gridfinity", { rotationX: 90 }));
    const binAfter = canonicalizeShape({ ...lyingBin, ...heightPatchKeepingBase(lyingBin, { height: 10.16 }) });
    expect(worldBoxOfShapes([binAfter]).min.y).toBeCloseTo(0, 4);
  });

  it("patchFromInspector with keepProportions keeps lying pipeFitting, turningKnob, and shelfConnector on the plate", () => {
    const cases: Array<[string, () => WorkplaneShape]> = [
      ["pipeFitting elbow", () => { const b = makeShape("pipeFitting"); return canonicalizeShape({ ...b, ...pipeFittingResolvedPatch(b, { pipeFittingType: "elbow" }), rotationX: 90 }); }],
      ["pipeFitting tee", () => { const b = makeShape("pipeFitting"); return canonicalizeShape({ ...b, ...pipeFittingResolvedPatch(b, { pipeFittingType: "tee" }), rotationX: 90 }); }],
      ["turningKnob", () => makeShape("turningKnob", { rotationX: 90 })],
      ["shelfConnector corner", () => makeShape("shelfConnector", { rotationX: 90 })],
      ["shelfConnector corner3d", () => makeShape("shelfConnector", { shelfConnectorType: "corner3d", rotationX: 90 })],
    ];
    for (const [label, build] of cases) {
      const lying = standAtZero(build());
      for (const factor of [0.4, 2.5]) {
        for (const axis of ["width", "depth", "height"] as const) {
          const orig = axis === "width" ? shapeWidth(lying) : axis === "depth" ? shapeDepth(lying) : lying.height;
          const raw: Partial<WorkplaneShape> = axis === "width"
            ? { width: orig * factor, size: resizedShapeSize(orig * factor, shapeDepth(lying)) }
            : axis === "depth"
              ? { depth: orig * factor, size: resizedShapeSize(shapeWidth(lying), orig * factor) }
              : { height: orig * factor };
          const patched = patchFromInspector(lying, raw, { resizeAxis: axis }, true, null);
          const after = canonicalizeShape({ ...lying, ...patched });
          expect(worldBoxOfShapes([after]).min.y, `${label} ${axis}x${factor}`).toBeCloseTo(0, 2);
        }
      }
    }
  });

  it("patchFromInspector without keepProportions keeps lying shelfConnector corner3d on the plate when height is typed", () => {
    const lying = standAtZero(makeShape("shelfConnector", { shelfConnectorType: "corner3d", rotationX: 90 }));
    for (const factor of [0.4, 2.5]) {
      const patched = patchFromInspector(lying, { height: lying.height * factor }, { resizeAxis: "height" }, false, null);
      const after = canonicalizeShape({ ...lying, ...patched });
      expect(worldBoxOfShapes([after]).min.y, `heightx${factor}`).toBeCloseTo(0, 2);
    }
  });
});
