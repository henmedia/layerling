import { describe, expect, it } from "vitest";
import { createLocalId, derivedLocalId, isSameBodyRegrouped } from "@/lib/localIds";
import { relinkCrossBodyLinks } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const body = (id: string, more: Partial<WorkplaneShape> = {}) => ({ id, name: id, kind: "box", x: 0, z: 0, size: 20, height: 10, color: "#888888", ...more }) as WorkplaneShape;

describe("a link finds its body again after grouping (gp44-04)", () => {
  const first = createLocalId("box");
  const taken = derivedLocalId(first, "ungroup");
  const again = derivedLocalId(taken, "ungroup");

  it("takes the same body under a new name", () => {
    const [, lid] = relinkCrossBodyLinks([body(again), body(createLocalId("lid"), { insertFor: { body: taken } as WorkplaneShape["insertFor"] })]);
    expect(lid.insertFor?.body).toBe(again);
    expect(isSameBodyRegrouped(first, taken)).toBe(true);
  });

  it("does not take what was cut from or made for that body", () => {
    for (const end of ["split-positive", "split-dowels", "part", "colour-2", "flexi-1", "lid", "magnet", "lugs", "insert", "mold", "band-1", "label-0"]) {
      const piece = createLocalId(`${taken}-${end}`);
      expect(isSameBodyRegrouped(piece, taken), end).toBe(false);
      const shapes = [body(piece), body(createLocalId("vase"), { vasePartOf: taken })];
      expect(relinkCrossBodyLinks(shapes), end).toBe(shapes);
    }
  });

  it("leaves the link alone when two bodies could be meant", () => {
    const shapes = [body(again), body(derivedLocalId(first, "group-child")), body(createLocalId("vase"), { vasePartOf: taken })];
    expect(relinkCrossBodyLinks(shapes)[2].vasePartOf).toBe(taken);
  });
});
