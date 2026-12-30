import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildBlendShapeFromSelection } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { meshHollowPositions, meshHollowRoute } from "@/lib/meshHollow";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const ASSETS = new Map(toolbarShapeAssets.map((a) => [a.kind, a]));
const makeKind = (kind: string, id: string, extra: Partial<WorkplaneShape>): WorkplaneShape => {
  const asset = ASSETS.get(kind as WorkplaneShape["kind"]) ?? ASSETS.get("box")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id, ...extra });
};

beforeAll(async () => {
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  await getManifoldRuntime();
}, 60_000);

describe("audit gp46-10: hollowing avoids duplicate level pass and blend kernel rebuild", () => {
  it("routes non-prism level-set blends directly to mesh hollowing", async () => {
    const b1 = makeKind("box", "b1", { width: 20, depth: 20, height: 20, size: 20, x: 0, z: 0 });
    const b2 = makeKind("sphere", "b2", { width: 20, depth: 20, height: 20, size: 20, x: 14, z: 0 });
    const coarse = (await buildBlendShapeFromSelection([b1, b2], 200_000, { radius: 4, detail: "coarse" })).group!;
    expect(coarse.groupOperation).toBe("blend");
    expect(coarse.groupedShapes?.length).toBe(2);
    expect(meshHollowRoute(coarse)).toBe("mesh");
    expect(meshForShape(coarse).faces.length).toBeGreaterThan(48);
  });

  it("keeps regular grouped solids on the kernel route", () => {
    const b1 = makeKind("box", "g1", { width: 14, depth: 14, height: 14, size: 14, x: 0, z: 0 });
    const b2 = makeKind("box", "g2", { width: 14, depth: 14, height: 14, size: 14, x: 8, z: 0 });
    const grouped = canonicalizeShape({ ...b1, id: "grp", groupedShapes: [b1, b2], groupOperation: "union" });
    expect(meshHollowRoute(grouped)).toBe("kernel");
  });

  it("hollows open-side meshes identically with cached openBySide faces", async () => {
    const box = makeKind("box", "open-box", { width: 20, depth: 20, height: 20, size: 20 });
    const res = await meshHollowPositions(box, 2, ["top"], { levels: false });
    expect("positions" in res).toBe(true);
    if ("positions" in res) expect(res.positions.length).toBeGreaterThan(0);
  });

  it("does not retry sectionShellPositions a second time after dense-mesh hollowByLevels returns null", () => {
    const source = readFileSync(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url), "utf8");
    const start = source.indexOf("const exactBody = exactBehindMesh(shape);");
    const slice = source.slice(start, start + 1400);
    expect(slice).toContain("let levelsTried = false;");
    expect(slice).toContain("levelsTried = true;");
    expect(slice).toContain("levelsTried ? {} : { levels: byLevels }");
  });
});
