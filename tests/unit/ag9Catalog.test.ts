import { describe, expect, it } from "vitest";
import { normalizeHolePattern, rectangleOutline } from "@/lib/holePattern";
import { holePatternShapes } from "@/lib/holePatternShapes";
import { libraryShapeAssets, makeShapeFromAsset, sceneShape, shapeAssetSpecialDefaults, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A new shape carries only the fields that are set. The two makers of the catalogue name every field a shape can have,
 * and with some two hundred unset keys each shape was an object the engine keeps as a dictionary: every copy of it was
 * slow, and a hole pattern copies each of its holes several times. The fields that are set stay in the order they
 * always had, so a design is stored and signed as before.
 */

const record = (shape: WorkplaneShape) => shape as unknown as Record<string, unknown>;
const assets = [...new Map([...libraryShapeAssets, ...toolbarShapeAssets].map((asset) => [asset.id, asset])).values()];

/** Unset fields that stay as keys, so that what fills them later keeps its place (see setFieldsOnly). */
function kept(kind: string, key: string) {
  return key === "hole" || ((kind === "thread" || kind === "text") && key.startsWith(kind)) || (kind === "torus" && key === "torusTubeRatio") || (kind === "polygon" && key === "sides");
}

function unsetKeys(shape: WorkplaneShape) {
  return Object.keys(shape).filter((key) => record(shape)[key] === undefined && !kept(shape.kind, key));
}

describe("a new shape's fields", () => {
  it("are only the ones that are set, for every shape of the library", () => {
    expect(assets.length).toBeGreaterThan(50);
    for (const asset of assets) {
      for (const customization of [undefined, shapeAssetSpecialDefaults(asset.kind)]) {
        const made = makeShapeFromAsset(asset, { x: 1, z: 2 }, customization);
        expect(unsetKeys(made), asset.id).toEqual([]);
        // Far below where an object stops being laid out as a plain record.
        expect(Object.keys(made).length, asset.id).toBeLessThan(100);
        expect(made.kind).toBe(asset.kind);
        expect(made.locked).toBe(false);
        expect(made.hidden).toBe(false);
        // Written out and read back it has the same fields in the same order.
        expect(Object.keys(JSON.parse(JSON.stringify(made))), asset.id).toEqual(Object.keys(made).filter((key) => record(made)[key] !== undefined));
      }
    }
  });

  it("stand in the order they always had", () => {
    const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;
    const stored = (shape: WorkplaneShape) => Object.keys(JSON.parse(JSON.stringify(canonicalizeShape(shape))));
    const start = ["id", "name", "kind", "color"];
    const box = ["x", "z", "elevation", "size", "width", "depth", "height", "rotation", "rotationX", "rotationZ"];
    expect(stored(makeShapeFromAsset(asset("cylinder")))).toEqual([...start, ...box, "bevel", "segments", "locked", "hidden"]);
    // A hole keeps its key between the colour and the place, whether the shape started as one or was made one later.
    const hole = { ...makeShapeFromAsset(asset("cylinder")), hole: true };
    expect(stored(hole)).toEqual([...start, "hole", ...box, "bevel", "segments", "locked", "hidden"]);
    // A thread's measures are filled in by canonicalizeShape: they stay among the thread's other fields.
    expect(stored(makeShapeFromAsset(asset("thread")))).toEqual([
      ...start, ...box, "threadRole", "threadHead", "threadHand", "threadProfile", "threadDiameter", "threadPitch", "threadClearance", "threadBoltClearance",
      "threadAxialClearance", "threadDepth", "threadFlankAngle", "threadQuality", "threadQualityAuto", "threadHeadHeight", "threadChamfer", "threadChamferBottom", "threadHeadChamfer", "locked", "hidden",
    ]);
    // A torus read from a scene gets its tube where a new one has it.
    const torus = stored(sceneShape({ name: "Torus", kind: "torus", color: "#d41721", slotEndRatio: 1 }));
    expect(torus.indexOf("torusTubeRatio")).toBe(torus.indexOf("slotEndRatio") + 1);
    expect(torus.slice(-2)).toEqual(["locked", "hidden"]);
  });

  it("are only the ones that are set in a shape read for a scene, too", () => {
    const made = sceneShape({ name: "Box", kind: "box", color: "#d41721", width: 30, radius: 2 });
    // canonicalizeShape adds the three mirror flags; the catalogue itself leaves nothing unset but `hole`.
    expect(Object.keys(made).filter((key) => record(made)[key] === undefined).sort()).toEqual(["hole", "mirrorX", "mirrorY", "mirrorZ"]);
    expect(made).toMatchObject({ width: 30, depth: 20, height: 20, size: 30, radius: 2, x: 0, z: 0, elevation: 0, rotation: 0, locked: false, hidden: false });
    expect(Object.keys(made).slice(0, 5)).toEqual(["id", "name", "kind", "color", "hole"]);
  });

  it("are few on the holes of a hole pattern", () => {
    const face = {
      workplane: { origin: { x: 0, y: 5, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } },
      outline: rectangleOutline(-40, -40, 40, 40),
      thickness: 5,
    };
    const plan = holePatternShapes(face, normalizeHolePattern({ form: "circle", size: 3, spacing: 6 }), "Hole", "p");
    expect(plan.holes.length).toBeGreaterThan(50);
    for (const hole of plan.holes) {
      expect(Object.keys(hole).length).toBeLessThan(40);
      expect(hole.hole).toBe(true);
      expect(Object.keys(hole).indexOf("hole")).toBe(4);
    }
  });
});
