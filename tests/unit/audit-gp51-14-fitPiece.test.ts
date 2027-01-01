import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { checkClearance } from "@/lib/clearanceCheck";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { fitPairOf, fitPiece } from "@/lib/fitPiece";
import { setLanguage } from "@/lib/i18n";
import { lidBodyUp } from "@/lib/lidGroup";
import { lidForShapes, normalizeLidOptions } from "@/lib/lidTool";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  setLanguage("en");
});

const part = (id: string, given: Partial<WorkplaneShape>) => sceneShape({ id, name: id, color: "#c00", kind: "box", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 20, height: 20, ...given });
const group = async (id: string, ...parts: WorkplaneShape[]) =>
  canonicalizeShape({ ...(await buildGroupedShapeFromSelection(parts, 1_000_000)).group!, groupOperation: "group", id, name: id });

describe("audit gp51-14: fitPiece lid beside box in bundle with shared id base", () => {
  it("picks the lid's own box when two boxes in a bundle share one localIdBase", async () => {
    const options = normalizeLidOptions({ type: "pressFit", placeOnBox: false });
    const baseBox = await group("Box", part("outside", { width: 80, depth: 60, height: 30 }), part("inside", { width: 76, depth: 56, height: 30, elevation: 2, hole: true }));
    const box1 = { ...baseBox, id: "body-ungroup-11111111-1111-1111-1111-111111111111", name: "Box1", x: -100 };
    const box2 = { ...baseBox, id: "body-ungroup-22222222-2222-2222-2222-222222222222", name: "Box2", x: 100 };
    const madeLid = await lidForShapes([box2], options);
    if (!madeLid.lid) throw new Error(madeLid.error);
    const lid2: WorkplaneShape = { ...madeLid.lid, id: "Lid2", name: "Lid2", lidFor: { body: box2.id, options: { ...options }, up: lidBodyUp(box2) } };
    const bundle = { ...groupedShape([box1, box2, lid2])!, id: "bundle-lid", name: "Bundle", groupOperation: "bundle" as const };

    const check = await checkClearance([bundle]);
    expect(check.lids).toHaveLength(1);
    const pair = fitPairOf(check, check.lids[0].key)!;
    expect(pair.a.box).toBeDefined();
    expect(pair.b.box).toBeDefined();

    const made = await fitPiece([bundle], pair, { make: true });
    expect(made.refused).toBeNull();
    if (made.refused === null) {
      expect(made.pieces?.map((p) => p.name)).toEqual(["Lid2 (fit piece)", "Box2 (fit piece)"]);
    }

    // Also works when box is omitted on the lid's body end (e.g. lidMates).
    const noBoxPair = { ...pair, b: { scope: pair.b.scope, id: pair.b.id } };
    const madeNoBox = await fitPiece([bundle], noBoxPair, { make: true });
    expect(madeNoBox.refused).toBeNull();
    if (madeNoBox.refused === null) {
      expect(madeNoBox.pieces?.map((p) => p.name)).toEqual(["Lid2 (fit piece)", "Box2 (fit piece)"]);
    }
  });
});
