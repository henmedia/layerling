import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { scaleSelectionItems, selectionHeightAnchor } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { eggSize, MIN_EGG_HALVES_HEIGHT } from "@/lib/eggPlan";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { skadisHolderDepth, skadisHookDepth } from "@/lib/skadisGeometry";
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

function multiScale(shape: WorkplaneShape, factor: number): WorkplaneShape {
  const comp = makeShape("box", { id: "comp", x: 300, z: 0, elevation: 0, width: 20, depth: 20, height: 20 }, "comp");
  const frame = selectionFrameForShapes([shape, comp], [shape.id, comp.id])!;
  const items = [shape, comp].map((entry) => ({
    id: entry.id,
    startShape: { ...entry },
    startCenter: new THREE.Vector3(entry.x, (entry.elevation ?? 0) + entry.height / 2, entry.z),
    startQuaternion: new THREE.Quaternion(),
  }));
  const patches = scaleSelectionItems(
    frame,
    items,
    { size: frame.width * factor, scale: factor },
    { size: frame.depth * factor, scale: factor },
    factor,
    frame.center.clone(),
    selectionHeightAnchor(frame, "low"),
    0,
    2000,
    undefined,
    false,
    true,
  );
  const patch = patches.find((entry) => entry.id === shape.id)!.patch;
  return canonicalizeShape({ ...shape, ...patch });
}

describe("Audit gp48-19: proportional scaling parity for pipeClamp, egg halves, and Skadis bin/openGrid", () => {
  it("scales pipeClamp pipe diameter and wall proportionally in typed fields (Keep proportions) and multi-selection, matching scale_objects", () => {
    for (const pose of [{}, { rotationX: 90 }] as Array<Partial<WorkplaneShape>>) {
      const clamp = standAtZero(makeShape("pipeClamp", pose));
      for (const factor of [0.4, 2.5]) {
        const expectedRes = scaleShapesByPercent([clamp], factor * 100, "each", () => 2000);
        if (!expectedRes.ok) throw new Error(expectedRes.reason);
        const expected = canonicalizeShape({ ...clamp, ...expectedRes.patches[0].patch });

        // Typed height with Keep proportions ON
        const typedPatch = patchFromInspector(clamp, { height: clamp.height * factor }, { resizeAxis: "height" }, true, null);
        const typed = canonicalizeShape({ ...clamp, ...typedPatch });
        expect(shapeWidth(typed)).toBeCloseTo(shapeWidth(expected), 3);
        expect(shapeDepth(typed)).toBeCloseTo(shapeDepth(expected), 3);
        expect(typed.height).toBeCloseTo(expected.height, 3);
        expect(typed.pipeClampDiameter).toBeCloseTo(expected.pipeClampDiameter ?? 0, 3);
        expect(worldBoxOfShapes([typed]).min.y).toBeCloseTo(0, 2);

        // Multi-selection uniform resize
        const multi = multiScale(clamp, factor);
        expect(shapeWidth(multi)).toBeCloseTo(shapeWidth(expected), 3);
        expect(shapeDepth(multi)).toBeCloseTo(shapeDepth(expected), 3);
        expect(multi.height).toBeCloseTo(expected.height, 3);
        expect(multi.pipeClampDiameter).toBeCloseTo(expected.pipeClampDiameter ?? 0, 3);
        expect(worldBoxOfShapes([multi]).min.y).toBeCloseTo(0, 2);
      }
    }
  });

  it("keeps egg halves aspect ratio and halves limits exact when typing box width/depth/height with Keep proportions", () => {
    for (const pose of [{}, { rotationX: 90 }] as Array<Partial<WorkplaneShape>>) {
      const egg = standAtZero(makeShape("egg", { eggParts: "screw", eggWidest: 0.55, eggNeck: 8, ...pose }));
      const origRatio = eggSize(egg).height / eggSize(egg).width;

      // Growing via width or depth keeps exact eggHeight/eggWidth ratio and standing plane
      const grownW = canonicalizeShape({
        ...egg,
        ...patchFromInspector(egg, { width: shapeWidth(egg) * 2, size: resizedShapeSize(shapeWidth(egg) * 2, shapeDepth(egg)) }, { resizeAxis: "width" }, true, null),
      });
      expect(eggSize(grownW).height / eggSize(grownW).width).toBeCloseTo(origRatio, 4);
      expect(worldBoxOfShapes([grownW]).min.y).toBeCloseTo(0, 2);

      // Shrinking past 30 mm halves height stops cleanly at 22.5 x 30 (51 x 22.5 x 22.17), matching scale_objects and handle drags
      const shrunk = canonicalizeShape({
        ...egg,
        ...patchFromInspector(egg, { width: shapeWidth(egg) * 0.4, size: resizedShapeSize(shapeWidth(egg) * 0.4, shapeDepth(egg)) }, { resizeAxis: "width" }, true, null),
      });
      expect(eggSize(shrunk)).toEqual({ width: 22.5, height: MIN_EGG_HALVES_HEIGHT });
      expect(worldBoxOfShapes([shrunk]).min.y).toBeCloseTo(0, 2);
    }
  });

  it("keeps Skadis bin hook depth fixed and openGrid board thickness fixed in upright multi-selection scaling", () => {
    const bin = makeShape("skadis", { skadisPart: "bin" });
    const hooks = skadisHookDepth(bin.skadisClearance);
    const holderBefore = skadisHolderDepth(shapeDepth(bin), bin.skadisClearance);
    const multiBin = multiScale(bin, 2.5);
    expect(shapeWidth(multiBin)).toBeCloseTo(shapeWidth(bin) * 2.5, 3);
    expect(shapeDepth(multiBin)).toBeCloseTo(holderBefore * 2.5 + hooks, 3);

    const openGrid = makeShape("skadis", { skadisPart: "openGrid", width: 84, height: 84, depth: 6.8 });
    const multiGrid = multiScale(openGrid, 0.4);
    expect(shapeDepth(multiGrid)).toBeCloseTo(6.8, 4);
  });

  it("holds the top when the height is typed at the lower handle", () => {
    for (const body of [makeShape("box", { rotation: 90 }), makeShape("egg"), makeShape("pipeClamp")]) {
      const start = standAtZero(body);
      const top = worldBoxOfShapes([start]).max.y;
      const anchor = { shapeId: start.id, handleKey: "height-bottom", signs: { x: 0, z: 0 }, pressedY: "bottom" } as Parameters<typeof patchFromInspector>[4];
      const typed = canonicalizeShape({ ...start, ...patchFromInspector(start, { height: start.height * 0.6 }, { resizeAxis: "height" }, true, anchor) });
      expect(typed.height).toBeLessThan(start.height);
      expect(worldBoxOfShapes([typed]).max.y).toBeCloseTo(top, 2);
    }
  });
});
