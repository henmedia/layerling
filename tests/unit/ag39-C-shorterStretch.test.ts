import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, restoreGroupedChildren, shorterStretchPart, splitShapeIfCrossed, splitShapesByPlane, type RebuildStretchedGroup } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

function shape(id: string, kind: string, x: number, width: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind, color: "#2f9bd8", x, z: 0, elevation: 0, size: width, width, depth: kind === "cylinder" ? width : 20, height: 20, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape;
}

const plate = () => shape("plate", "box", 0, 100);
const hole = (id: string, x: number, width = 6) => shape(id, "cylinder", x, width, { hole: true });
const atX: { axis: "x"; normal: [number, number, number]; position: number } = { axis: "x", normal: [1, 0, 0], position: 0 };

async function group(parts: WorkplaneShape[]) {
  const built = await buildGroupedShapeFromSelection(parts, 200_000);
  if (!built.group) throw new Error("no group");
  return { ...built.group, id: "group", name: "Case" };
}

const rebuild: RebuildStretchedGroup = async (original, parts) => {
  const built = await buildGroupedShapeFromSelection(parts, 200_000);
  return built.group ? { ...built.group, id: original.id, name: original.name } : { error: "not built" };
};

const extentX = (part: WorkplaneShape) => [part.x - part.width / 2, part.x + part.width / 2];

// Antigravity round 39, point 8: made shorter, a part in the band that comes out was moved back into the half that
// stays, and a part ending in the band stopped the stretch.
describe("a shorter stretch through a group takes the whole band out", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("tells where a part lies against the band", () => {
    expect(shorterStretchPart(hole("in", 10), atX, 20)).toBe("inside");
    expect(shorterStretchPart(hole("before", -10), atX, 20)).toBeNull();
    expect(shorterStretchPart(hole("beyond", 30), atX, 20)).toBeNull();
    expect(shorterStretchPart(hole("across", 10, 30), atX, 20)).toBeNull();
    expect(shorterStretchPart(hole("start", 0), atX, 20)).toEqual({ at: 0, keep: "before" });
    expect(shorterStretchPart(hole("end", 20), atX, 20)).toEqual({ at: 20, keep: "beyond" });
  });

  it("drops a hole wholly in the band instead of moving it into the half that stays", async () => {
    const before = await group([plate(), hole("in", 10), hole("near", -30)]);
    const outcome = await splitShapesByPlane([before], atX, () => true, splitShapeIfCrossed, undefined, -20, rebuild);
    if (outcome.status !== "done") throw new Error(outcome.status === "failed" ? outcome.error : outcome.status);
    const parts = restoreGroupedChildren(outcome.replacements.get("group")![0]);
    expect(parts.filter((part) => part.hole).map((part) => Math.round(part.x))).toEqual([-30]);
    expect(parts.find((part) => !part.hole)!.width).toBeCloseTo(80, 3);
  });

  it("keeps what lies past the band's far end of a hole across it, moved back, and what lies before the plane", async () => {
    const before = await group([plate(), hole("start", 0), hole("end", 20)]);
    const outcome = await splitShapesByPlane([before], atX, () => true, splitShapeIfCrossed, undefined, -20, rebuild);
    if (outcome.status !== "done") throw new Error(outcome.status === "failed" ? outcome.error : outcome.status);
    const parts = restoreGroupedChildren(outcome.replacements.get("group")![0]);
    const start = parts.find((part) => part.id.startsWith("start"))!;
    const end = parts.find((part) => part.id.startsWith("end"))!;
    expect(start.hole).toBe(true);
    expect(end.hole).toBe(true);
    // Half a hole each side of the cut: [-3, 0] and, moved back by 20, [0, 3].
    expect(extentX(start)[0]).toBeCloseTo(-3, 2);
    expect(extentX(start)[1]).toBeCloseTo(0, 2);
    expect(extentX(end)[0]).toBeCloseTo(0, 2);
    expect(extentX(end)[1]).toBeCloseTo(3, 2);
  });

  it("makes a solid part that ends in the band shorter instead of failing", async () => {
    const before = await group([plate(), shape("rib", "box", 0, 20, { elevation: 20, height: 5 })]);
    const outcome = await splitShapesByPlane([before], atX, () => true, splitShapeIfCrossed, undefined, -20, rebuild);
    if (outcome.status !== "done") throw new Error(outcome.status === "failed" ? outcome.error : outcome.status);
    const parts = restoreGroupedChildren(outcome.replacements.get("group")![0]);
    const rib = parts.find((part) => part.id.startsWith("rib"))!;
    expect(extentX(rib)[0]).toBeCloseTo(-10, 2);
    expect(extentX(rib)[1]).toBeCloseTo(0, 2);
  });
});
