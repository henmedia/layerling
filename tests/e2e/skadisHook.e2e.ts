import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { skadisBoxes, skadisFillets } from "@/lib/skadisGeometry";
import type { WorkplaneShape } from "@/types/layerling";

function volume(shape: WorkplaneShape) {
  const positions = shape.importedMesh!.positions;
  let total = 0;
  for (let index = 0; index + 8 < positions.length; index += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(index, index + 9);
    total += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return Math.abs(total / 6);
}

// A rounded corner fills its square less the fan of 8 straight pieces drawn from the quarter circle's middle.
const filletArea = (r: number) => r * r - 4 * r * r * Math.sin(Math.PI / 16);
const hookVolume = (shape: WorkplaneShape) => skadisBoxes(shape).reduce((sum, box) => sum + (box.x1 - box.x0) * (box.y1 - box.y0) * (box.z1 - box.z0), 0)
  + skadisFillets(shape).reduce((sum, fillet) => sum + (fillet.x1 - fillet.x0) * filletArea(fillet.r), 0);

describe("a Skådis hook in the editor's kernel (Discussion #1427)", () => {
  it("is a closed body the kernel cuts: a screw hole through the plate takes the plate's material and nothing else", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
    const hook = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "hook", elevation: 0, width: 80, height: 50 } as WorkplaneShape;
    // Two hooks at the top and, 40 mm below, two pegs.
    expect(skadisBoxes(hook)).toHaveLength(1 + 2 * 3);
    const plateFront = hook.depth! / 2;
    // A hole 6 x 10 mm through the 4 mm plate, between the two columns of hooks, well clear of the pegs.
    const hole = { id: "hole", name: "hole", kind: "box", color: "#999999", x: 0, z: plateFront - 2, elevation: 15, size: 6, width: 6, depth: 10, height: 10, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([hook, hole], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    expect(volume(result.group!)).toBeCloseTo(hookVolume(hook) - 6 * 10 * 4, 0);
  });

  it("keeps its rounded inner corners through the kernel, as sharp ones", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
    const base = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), elevation: 0, width: 80, height: 50 } as WorkplaneShape;
    // A new hook rounds its corners; one per hook and peg: two columns of a hook and a peg.
    expect(skadisFillets(base)).toHaveLength(4);
    for (const skadisFillet of [0, 1, 2]) {
      const hook = { ...base, id: `hook-${skadisFillet}`, skadisFillet } as WorkplaneShape;
      // The same hole through the plate as above, between the columns, so the kernel takes the whole hook in.
      const hole = { id: `hole-${skadisFillet}`, name: "hole", kind: "box", color: "#999999", x: 0, z: hook.depth! / 2 - 2, elevation: 15, size: 6, width: 6, depth: 10, height: 10, rotation: 0, hole: true } as unknown as WorkplaneShape;
      const result = await buildGroupedShapeFromSelection([hook, hole], 250_000);
      expect(result.group?.importedMesh, `r ${skadisFillet}`).toBeTruthy();
      expect(volume(result.group!), `r ${skadisFillet}`).toBeCloseTo(hookVolume(hook) - 6 * 10 * 4, 0);
    }
  });
});
