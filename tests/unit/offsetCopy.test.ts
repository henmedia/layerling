import { describe, expect, it } from "vitest";
import { applyOffsetResultsToShapes, finishOffsetCopy, resolveOffsetCopyRole } from "@/lib/offsetCopy";
import { cloneWorkplaneShapeTreeWithFreshIds } from "@/lib/workplaneShapes";
// @ts-expect-error - plain JS MCP tool definitions
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, name: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name,
    kind: "box",
    width: 40,
    depth: 30,
    height: 20,
    x: 10,
    y: 0,
    z: -5,
    rotation: 0,
    color: "#3b82f6",
    ...overrides,
  };
}

describe("offsetCopy (Discussion #2559)", () => {
  it("resolves MCP copyAs and legacy asHole parameters", () => {
    expect(resolveOffsetCopyRole({})).toBeNull();
    expect(resolveOffsetCopyRole({ asHole: false })).toBeNull();
    expect(resolveOffsetCopyRole({ asHole: true })).toBe("hole");
    expect(resolveOffsetCopyRole({ copyAs: "hole" })).toBe("hole");
    expect(resolveOffsetCopyRole({ copyAs: "solid" })).toBe("solid");
    expect(resolveOffsetCopyRole({ asHole: true, copyAs: "solid" })).toBe("solid");
    expect(resolveOffsetCopyRole({ copyAs: "unknown" })).toBeNull();
  });

  it("finishes the offset copy as a hole or solid preserving the original colour", () => {
    const solidCopy = makeBox("copy-1", "Calc");
    const holeResult = finishOffsetCopy(solidCopy, "hole");
    expect(holeResult.hole).toBe(true);
    expect(holeResult.color).toBe("#3b82f6");

    const alreadyHoleCopy = makeBox("copy-2", "Calc", { hole: true, color: "#10b981" });
    const solidResult = finishOffsetCopy(alreadyHoleCopy, "solid");
    expect(solidResult.hole).toBe(false);
    expect(solidResult.color).toBe("#10b981");

    const inPlace = finishOffsetCopy(solidCopy, null);
    expect(inPlace).toBe(solidCopy);
  });

  it("keeps keep-copy-as-hole unchanged: original stays solid, offset hole is appended", () => {
    const original = makeBox("orig-1", "Calculator");
    const offset = finishOffsetCopy(cloneWorkplaneShapeTreeWithFreshIds(original, "offset"), "hole");
    const next = applyOffsetResultsToShapes([original], [{ target: original, offset }], "hole");

    expect(next).toHaveLength(2);
    expect(next[0]).toBe(original);
    expect(next[0].hole).toBeFalsy();
    expect(next[1].id).toBe(offset.id);
    expect(next[1].hole).toBe(true);
  });

  it("turns the original into a hole and appends the offset copy as a separate solid", () => {
    const original = makeBox("orig-1", "Calculator", { color: "#e11d48", x: 15, z: 25 });
    const offset = finishOffsetCopy(
      { ...cloneWorkplaneShapeTreeWithFreshIds(original, "offset"), width: 44, depth: 34, height: 24 },
      "solid",
    );
    const next = applyOffsetResultsToShapes([original], [{ target: original, offset }], "solid");

    expect(next).toHaveLength(2);
    const [updatedOriginal, addedSolid] = next;
    expect(updatedOriginal.id).toBe("orig-1");
    expect(updatedOriginal.name).toBe("Calculator");
    expect(updatedOriginal.x).toBe(15);
    expect(updatedOriginal.z).toBe(25);
    expect(updatedOriginal.color).toBe("#e11d48");
    expect(updatedOriginal.hole).toBe(true);

    expect(addedSolid.id).not.toBe("orig-1");
    expect(addedSolid.hole).toBe(false);
    expect(addedSolid.color).toBe("#e11d48");
    expect(addedSolid.width).toBe(44);
  });

  it("keeps an already-hole original as a hole while making the offset copy solid", () => {
    const originalHole = makeBox("hole-1", "Cutout", { hole: true, color: "#f59e0b" });
    const offset = finishOffsetCopy(cloneWorkplaneShapeTreeWithFreshIds(originalHole, "offset"), "solid");
    const next = applyOffsetResultsToShapes([originalHole], [{ target: originalHole, offset }], "solid");

    expect(next).toHaveLength(2);
    expect(next[0]).toBe(originalHole);
    expect(next[0].hole).toBe(true);
    expect(next[1].hole).toBe(false);
    expect(next[1].color).toBe("#f59e0b");
  });

  it("handles two selected bodies and an untouched third body", () => {
    const first = makeBox("a", "First", { color: "#2563eb" });
    const untouched = makeBox("b", "Untouched", { color: "#64748b" });
    const second = makeBox("c", "Second", { color: "#16a34a" });
    const offsetFirst = finishOffsetCopy(cloneWorkplaneShapeTreeWithFreshIds(first, "offset"), "solid");
    const offsetSecond = finishOffsetCopy(cloneWorkplaneShapeTreeWithFreshIds(second, "offset"), "solid");

    const next = applyOffsetResultsToShapes(
      [first, untouched, second],
      [
        { target: first, offset: offsetFirst },
        { target: second, offset: offsetSecond },
      ],
      "solid",
    );

    expect(next).toHaveLength(5);
    expect(next[0].id).toBe("a");
    expect(next[0].hole).toBe(true);
    expect(next[1]).toBe(untouched);
    expect(next[1].hole).toBeFalsy();
    expect(next[2].id).toBe("c");
    expect(next[2].hole).toBe(true);
    expect(next[3].id).toBe(offsetFirst.id);
    expect(next[3].hole).toBe(false);
    expect(next[3].color).toBe("#2563eb");
    expect(next[4].id).toBe(offsetSecond.id);
    expect(next[4].hole).toBe(false);
    expect(next[4].color).toBe("#16a34a");
  });

  it("preserves mixed children states when turning a grouped original into a hole", () => {
    const solidChild = makeBox("child-solid", "Body", { hole: false });
    const holeChild = makeBox("child-hole", "Bore", { hole: true });
    const group = makeBox("grp-1", "Assembly", { groupedShapes: [solidChild, holeChild] });
    const offset = finishOffsetCopy(cloneWorkplaneShapeTreeWithFreshIds(group, "offset"), "solid");

    const next = applyOffsetResultsToShapes([group], [{ target: group, offset }], "solid");
    expect(next[0].hole).toBe(true);
    expect(next[0].groupedShapes?.[0].hole).toBe(false);
    expect(next[0].groupedShapes?.[1].hole).toBe(true);
  });

  it("exposes copyAs on the MCP layerling_offset_object tool schema", () => {
    const tool = (tools as Array<{ name: string; inputSchema: { properties: Record<string, unknown> } }>)
      .find((entry) => entry.name === "layerling_offset_object");
    expect(tool).toBeDefined();
    expect(tool!.inputSchema.properties.copyAs).toEqual(
      expect.objectContaining({ type: "string", enum: ["hole", "solid"] }),
    );
  });
});
