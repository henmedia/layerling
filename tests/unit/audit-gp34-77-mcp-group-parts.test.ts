import { describe, expect, it } from "vitest";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp34-77: every answer that names a group listed each of its parts in full, inside it and inside its groups. A
 * plate with 330 holes answered with 194 KB, again with every further command. The first parts stay in full; of the
 * others an AI still gets what it needs to name them.
 */
const part = (id: string, more: object = {}) => ({ id, kind: "cylinder", name: id, x: 1, z: 2, elevation: 3, width: 4, depth: 4, height: 9, rotation: 0, color: "#cc8844", hole: true, ...more }) as unknown as WorkplaneShape;
const group = (id: string, groupedShapes: WorkplaneShape[]) => part(id, { hole: false, groupedShapes });
const parts = (count: number, name = "part") => Array.from({ length: count }, (_, index) => part(`${name}-${index}`));

describe("a group's parts in an answer to the AI", () => {
  it("are all in full up to 30", () => {
    const summary = mcpShapeSummary(group("g", parts(30)));
    expect(summary.childrenInBrief).toBeUndefined();
    expect(summary.children).toEqual(parts(30).map((shape) => mcpShapeSummary(shape)));
  });

  it("are named with id, name and kind beyond that, in their order", () => {
    const summary = mcpShapeSummary(group("g", parts(330)));
    expect(summary.childrenInBrief).toBe(300);
    expect(summary.children!.map((child) => child.id)).toEqual(parts(330).map((shape) => shape.id));
    expect(summary.children![29]).toHaveProperty("dimensions");
    expect(summary.children![30]).toEqual({ id: "part-30", name: "part-30", kind: "cylinder", hole: true });
    expect(JSON.stringify(summary).length).toBeLessThan(JSON.stringify(parts(330).map((shape) => mcpShapeSummary(shape))).length / 3);
  });

  it("count over all levels, the outer parts first", () => {
    const inner = group("inner", parts(40, "in"));
    const summary = mcpShapeSummary(group("g", [inner, ...parts(9)]));
    // Ten parts outside in full leave twenty of the inner forty.
    expect(summary.childrenInBrief).toBeUndefined();
    const nested = summary.children![0] as ReturnType<typeof mcpShapeSummary>;
    expect(nested.childrenInBrief).toBe(20);
    expect(nested.children).toHaveLength(40);
  });

  it("says of a group named in brief how many parts it has", () => {
    const summary = mcpShapeSummary(group("g", [...parts(30), group("late", parts(5))]));
    expect(summary.children![30]).toEqual({ id: "late", name: "late", kind: "cylinder", hole: false, groupedCount: 5 });
  });

  it("is the same for every object of a list", () => {
    const shapes = [group("a", parts(35)), group("b", parts(35))];
    expect(shapes.map(mcpShapeSummary).map((summary) => summary.childrenInBrief)).toEqual([5, 5]);
  });
});
