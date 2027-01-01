import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { mergedGroupBody } from "@/components/workplane/mergeGroup";
import { checkClearance } from "@/lib/clearanceCheck";
import { lidMates } from "@/lib/closedLid";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { lidForShapes, normalizeLidOptions } from "@/lib/lidTool";
import { cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

const block = (id: string, more: Partial<WorkplaneShape>) => ({ id, name: id, kind: "box", color: "#d97813", x: 0, z: 0, elevation: 0, size: 90, width: 90, depth: 60, height: 40, rotation: 0, locked: false, hidden: false, ...more }) as WorkplaneShape;

async function joined(parts: WorkplaneShape[], id: string) {
  const { group } = await buildGroupedShapeFromSelection(parts, 500_000);
  return { ...group!, id };
}

/** A box, its lid and the levers of its draw latches, as Make lid leaves them (LayerlingEditor.tsx createLid). */
async function boxWithDrawLatches() {
  const open = await joined([block("outer", {}), block("inner", { width: 84, depth: 54, size: 84, elevation: 3, height: 40, hole: true })], "box-1");
  const result = await lidForShapes([open], normalizeLidOptions({ latchStyle: "draw", latches: 1, latchSides: "front" }));
  if (!result.lid) throw new Error(result.error);
  const levers = result.latch!.clips!;
  const box = await joined([open, result.latch!.body], "grouped-mesh-0c1d2e3f-4a5b-4c6d-8e7f-a0b1c2d3e4f5");
  const lid = { ...result.lid, x: result.lid.x + 200, lidFor: { body: box.id, options: { latches: 1, latchStyle: "draw" }, parts: [levers.id] } };
  return { box, lid, levers };
}

/** The overlaps the check tells of `shapes`, the lid in `design` known to it as the editor hands it over. */
const overlaps = async (shapes: WorkplaneShape[], design: WorkplaneShape[] = shapes) => (await checkClearance(shapes, { lidMates: lidMates(shapes, design) })).overlaps;

describe("a box with a draw latch's levers, merged into one body without its parts (#3166)", () => {
  it("is still the box its levers are printed on, also as a copy, as long as its lid says so", async () => {
    const made = await boxWithDrawLatches();
    const merged = (await mergedGroupBody(made.box))!;
    expect(merged.groupedShapes).toBeUndefined();
    expect(await overlaps([merged, made.lid, made.levers])).toEqual([]);

    // Copied after it was merged, and merged after it was copied: the copy's own id says nothing of the levers any more.
    const copied = cloneWorkplaneShapesWithFreshIds([merged, made.lid, made.levers], "copy");
    const copy = cloneWorkplaneShapesWithFreshIds([made.box, made.lid, made.levers], "copy");
    for (const set of [[merged, made.lid, made.levers], copied, [(await mergedGroupBody(copy[0]))!, copy[1], copy[2]]]) {
      const [box, lid, levers] = set;
      expect(box.groupedShapes).toBeUndefined();
      expect(await overlaps(set)).toEqual([]);
      // The box and its levers checked alone: the lid is in the design.
      expect(await overlaps([box, levers], set)).toEqual([]);
      // Pushed into the box they are an overlap, however little.
      for (const by of [-1, -0.1]) {
        const moved = { ...levers, z: levers.z + (levers.z > 0 ? by : -by) };
        expect((await overlaps([box, lid, moved])).length, `${by}`).toBeGreaterThan(0);
      }
      // Another body at the box's place is not the box, and other levers are not its levers.
      expect((await overlaps([{ ...box, id: "box-7" }, lid, levers])).length).toBeGreaterThan(0);
      expect((await overlaps([box, lid, { ...levers, id: "box-8" }])).length).toBeGreaterThan(0);
    }
  });
});
