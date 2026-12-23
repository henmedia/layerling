import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { newUChannelLid, uChannelLidOf, withTheirLids, withoutShapesAndTheirLids } from "@/lib/bentTubeLid";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/* Ctrl+X on a U channel left its lid behind, which Delete takes along (gp33-05, held back). */

const channel = canonicalizeShape({
  id: "channel-1", name: "U Channel", kind: "bentTube", color: "#336699", x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 10, size: 40, rotation: 0,
  bentTubeProfile: "uChannel", bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5, bentTubeQuality: 32,
  bentTubeSegments: [{ length: 25, bendAngle: 90, bendRadius: 15, roll: 0 }, { length: 25, bendAngle: 0, bendRadius: 15, roll: 0 }],
} as WorkplaneShape);
const lid = newUChannelLid(channel, 0.2);
const box = canonicalizeShape({ id: "box-1", name: "Box", kind: "box", color: "#cc4444", x: 80, z: 0, elevation: 0, width: 10, depth: 10, height: 10, size: 10, rotation: 0 } as WorkplaneShape);
const ids = (shapes: readonly WorkplaneShape[]) => shapes.map((shape) => shape.id);

describe("A U channel cut out", () => {
  it("takes its lid along, and what is taken is what goes", () => {
    const shapes = [box, channel, lid];
    const cut = withTheirLids(shapes, new Set([channel.id]));
    expect(ids(cut)).toEqual([channel.id, lid.id]);
    expect(ids(withoutShapesAndTheirLids(shapes, new Set([channel.id])))).toEqual([box.id]);
    // Pasted, the two are a pair again.
    const pasted = cloneWorkplaneShapesWithFreshIds(cut);
    const [newChannel] = pasted;
    expect(newChannel.id).not.toBe(channel.id);
    expect(uChannelLidOf(newChannel, pasted)?.id).toBe(pasted[1].id);
  });

  it("leaves a locked lid, takes the lid alone, and both selected once", () => {
    expect(ids(withTheirLids([channel, { ...lid, locked: true }], new Set([channel.id])))).toEqual([channel.id]);
    expect(ids(withTheirLids([box, channel, lid], new Set([lid.id])))).toEqual([lid.id]);
    expect(ids(withTheirLids([box, channel, lid], new Set([lid.id, channel.id])))).toEqual([channel.id, lid.id]);
    expect(ids(withTheirLids([box, channel, lid], new Set([box.id])))).toEqual([box.id]);
  });

  it("is what Ctrl+X puts on the clipboard and takes away", () => {
    const source = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf("const cutSelected = useCallback(");
    const body = source.slice(start, source.indexOf("const raiseSelected = useCallback(", start));
    expect(body).toContain("const taken = withTheirLids(shapes, new Set(selectedIds));");
    expect(body).toContain("shapesOntoFirstPlate(workspaceSettingsRef.current, taken)");
    expect(body).toContain('tPlural(taken.length, "status.cutOne", "status.cutMany")');
  });
});
