import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A tube whose bore cuts as a hole (#892), put in a bundle: grouped, its bore is a hole of the bundle, which leaves the
 * bundle's own solids out (#646). It left out the tube it was split from as well, and the tube came out a full cylinder.
 */
const base = { color: "#d41721", z: 0, rotation: 0, locked: false, hidden: false };
const tube = () => ({ ...base, id: "tube", name: "Tube", kind: "tube", x: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, bevel: 3, tubeBoreHole: true }) as unknown as WorkplaneShape;
/** A small block of the bundle standing in the bore, 12 to 16 high. */
const partner = () => ({ ...base, id: "partner", name: "Partner", kind: "box", x: 0, elevation: 12, size: 4, width: 4, depth: 4, height: 4 }) as unknown as WorkplaneShape;
/** A plate outside the bundle that the tube stands on, 0 to 3 high. */
const plate = () => ({ ...base, id: "plate", name: "Plate", kind: "box", x: 0, elevation: -3, size: 40, width: 40, depth: 40, height: 3 }) as unknown as WorkplaneShape;
const bundleOf = (parts: WorkplaneShape[]) => ({ ...groupedShape(parts)!, name: "Bundle", groupOperation: "bundle" }) as WorkplaneShape;

function volume(shape: WorkplaneShape) {
  const positions = shape.importedMesh!.positions;
  let total = 0;
  for (let index = 0; index + 8 < positions.length; index += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(index, index + 9);
    total += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return Math.abs(total / 6);
}

describe("a bore tube in a bundle, grouped (round 16)", () => {
  it("stays hollow, its bore cuts the plate, and the bundle's own block in the bore stays", async () => {
    const loose = await buildGroupedShapeFromSelection([tube(), partner(), plate()], 250_000);
    const bundled = await buildGroupedShapeFromSelection([bundleOf([tube(), partner()]), plate()], 250_000);
    expect(loose.group).not.toBeNull();
    expect(bundled.group).not.toBeNull();
    // Loose, the bore cuts the partner too (it is no bundle part): the bundle adds the whole partner, 4 x 4 x 4 = 64.
    expect(volume(bundled.group!)).toBeCloseTo(volume(loose.group!) + 64, 0);
  });

  it("a plain hole of the bundle still passes the tube by", async () => {
    // The bundle's hole stands in the tube's wall, from 1 below the plate's top: it cuts the plate, not the tube in the bundle.
    const hole = { ...base, id: "hole", name: "Hole", kind: "box", x: 8.5, elevation: -1, size: 2, width: 2, depth: 2, height: 22, hole: true } as unknown as WorkplaneShape;
    const withHole = await buildGroupedShapeFromSelection([bundleOf([tube(), partner(), hole]), plate()], 250_000);
    const without = await buildGroupedShapeFromSelection([bundleOf([tube(), partner()]), plate()], 250_000);
    // Only the plate loses the 2 x 2 x 1 the hole reaches into it.
    expect(volume(withHole.group!)).toBeCloseTo(volume(without.group!) - 4, 0);
  });
});
