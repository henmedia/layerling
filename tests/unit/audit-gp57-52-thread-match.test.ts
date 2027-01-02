import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as protocol from "@/lib/layerlingMcpProtocol";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { threadNaturalFootprint, threadSettings } from "@/lib/threadGeometry";
import * as threadMatch from "@/lib/threadMatch";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const { planThreadMatch } = threadMatch;

function thread(extra: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "thread")!;
  const merged: WorkplaneShape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), threadDiameter: 16, threadPitch: 2, ...extra };
  const footprint = threadNaturalFootprint(threadSettings(merged));
  return canonicalizeShape({ ...merged, width: footprint.width, depth: footprint.depth, size: Math.max(footprint.width, footprint.depth) });
}

const screw = (extra: Partial<WorkplaneShape> = {}) => thread({ id: "screw", threadRole: "screw", threadHead: "hex", height: 30, ...extra });
const nut = (extra: Partial<WorkplaneShape> = {}) => thread({ id: "nut", threadRole: "nut", threadHead: "hex", height: 8, elevation: 14, ...extra });

describe("Match the threads (#3352), gp57-52", () => {
  it("never changes a part whose shape is locked", () => {
    const second = planThreadMatch([screw(), nut({ shapeLocked: true })]);
    expect(second.ok && second.targetShapeId).toBe("screw");
    expect(planThreadMatch([screw({ shapeLocked: true }), nut({ locked: true })])).toEqual({ ok: false, reason: "bothLocked" });
  });

  it("takes a picked pair in the order it was picked, not in the scene's", () => {
    const filleted = nut({ edgeTreatments: [{ id: "e" }] as unknown as WorkplaneShape["edgeTreatments"] });
    const scene = [screw(), filleted];
    expect(planThreadMatch(scene)).toEqual({ ok: false, reason: "threadHasEdgeTreatments" });
    expect(threadMatch.shapesInPickedOrder(scene, ["nut", "gone", "screw"]).map((shape) => shape.id)).toEqual(["nut", "screw"]);
    expect(planThreadMatch(threadMatch.shapesInPickedOrder(scene, ["nut", "screw"])).ok).toBe(true);
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("shapesInPickedOrder(selectedShapes, selectedIds)");
  });

  it("refuses wrong ids instead of matching the selection", () => {
    const pool = [{ id: "a" }, { id: "b" }];
    const ids = (value: unknown) => protocol.mcpObjectIdsOrSelection(value, pool, ["a", "b"]);
    expect(ids(undefined)).toEqual(["a", "b"]);
    expect(ids(["b", "a"])).toEqual(["b", "a"]);
    for (const wrong of [[], "", "typo", 5, ["typo"]]) expect(() => ids(wrong)).toThrow();
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const handler = editor.slice(editor.indexOf('command.action === "match_threads"')).slice(0, 400);
    expect(handler).toContain("mcpObjectIdsOrSelection(params.ids");
  });

  it("says why a called-off match changed nothing", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const start = editor.indexOf("const matchThreadsByIds = ");
    expect(editor.slice(start, editor.indexOf("const matchSelectedThreads = "))).not.toContain('message: ""');
  });
});
