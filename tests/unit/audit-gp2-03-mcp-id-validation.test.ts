import { describe, expect, it } from "vitest";
import { mcpExplicitIds, mcpResolveObjectIds, mcpResolveTargetShape } from "@/lib/layerlingMcpProtocol";
import { referencePoints } from "@/lib/workplaneNotes";
import type { WorkplaneNote } from "@/types/layerling";

describe("audit gp2-03: MCP explicit id / ids validation", () => {
  const pool = [{ id: "box-1" }, { id: "cyl-2" }];

  it("distinguishes omitted ids (empty list for caller default) from empty or malformed arrays", () => {
    // Omitted -> caller may apply its documented default ("all reference points" or "current selection").
    expect(mcpExplicitIds(undefined, "reference point ids")).toEqual([]);
    expect(mcpExplicitIds(null, "reference point ids")).toEqual([]);

    // Explicitly passing [] or non-string entries must throw instead of deleting all reference points or rearranging all plates.
    for (const invalid of [[], [""], [123], ["p-1", 456], 123, "", {}]) {
      expect(() => mcpExplicitIds(invalid, "reference point ids")).toThrow(/must be a list of reference point ids, and not an empty one/);
    }
  });

  it("protects remove_reference_points semantics when ids is [] vs omitted", () => {
    const notes: WorkplaneNote[] = [
      { id: "pt-1", kind: "point", text: "", x: 0, y: 0, z: 0 },
      { id: "pt-2", kind: "point", text: "", x: 10, y: 0, z: 10 },
    ];
    const resolvePointsToRemove = (params: Record<string, unknown>) => {
      const removeAll = params.ids === undefined && params.id === undefined;
      const ids = removeAll ? [] : mcpExplicitIds(params.ids ?? params.id, "reference point ids");
      return referencePoints(notes).filter((point) => removeAll || ids.includes(point.id));
    };

    expect(resolvePointsToRemove({}).map((point) => point.id)).toEqual(["pt-1", "pt-2"]);
    expect(resolvePointsToRemove({ ids: ["pt-2"] }).map((point) => point.id)).toEqual(["pt-2"]);
    expect(() => resolvePointsToRemove({ ids: [] })).toThrow(/reference point ids/);
    expect(() => resolvePointsToRemove({ ids: [123] })).toThrow(/reference point ids/);
  });

  it("validates object id lists and rejects unknown or malformed entries instead of silently dropping them", () => {
    expect(mcpResolveObjectIds(undefined, pool)).toEqual([]);
    expect(mcpResolveObjectIds("box-1", pool)).toEqual(["box-1"]);
    expect(mcpResolveObjectIds(["box-1", "cyl-2"], pool)).toEqual(["box-1", "cyl-2"]);

    expect(() => mcpResolveObjectIds([], pool)).toThrow(/must be a list of object ids/);
    expect(() => mcpResolveObjectIds([123], pool)).toThrow(/must be a list of object ids/);
    expect(() => mcpResolveObjectIds(["box-1", "typo-3"], pool)).toThrow("No object with the id typo-3");
  });

  it("resolves single-target MCP tools to selection only when id/targetId is omitted, never when malformed", () => {
    expect(mcpResolveTargetShape(undefined, pool, ["cyl-2"])).toEqual({ id: "cyl-2" });
    expect(mcpResolveTargetShape(undefined, pool, ["box-1", "cyl-2"])).toBeNull();
    expect(mcpResolveTargetShape("box-1", pool, ["cyl-2"])).toEqual({ id: "box-1" });

    // Malformed or unknown explicit targetId must throw rather than falling back to selected ["cyl-2"].
    for (const bad of ["missing-id", "", 123, ["box-1"], {}]) {
      expect(() => mcpResolveTargetShape(bad, pool, ["cyl-2"])).toThrow(/No object with the id/);
    }
  });
});
