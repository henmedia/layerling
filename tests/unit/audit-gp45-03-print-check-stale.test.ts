import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { looseHolesFor } from "@/lib/clearanceCheck";

/** The editor's own check whether the print check's result still fits the design, cut out of the source. */
function staleFrom(source: string) {
  const start = source.indexOf("const printCheckStale = useMemo(() => {");
  const end = source.indexOf("  }, [", start);
  const body = source.slice(source.indexOf("{", start) + 1, end);
  const made = new Function("looseHolesFor", "printCheckTool", "shapes", "workspaceSettings", body);
  return (tool: unknown, shapes: unknown[], settings: { overhangAngle: number }) => made(looseHolesFor, tool, shapes, settings) as boolean;
}

describe("Audit gp45-03: the print check says when the overhang limit was changed since", () => {
  const stale = staleFrom(readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8").replaceAll("\r\n", "\n"));
  const shape = { id: "a" };
  const tool = { checked: new Map([["a", shape]]), checkedOverhangAngle: 45, scopeIds: null };

  it("is stale at another limit and fresh again at the one it was counted at", () => {
    expect(stale(tool, [shape], { overhangAngle: 45 })).toBe(false);
    expect(stale(tool, [shape], { overhangAngle: 60 })).toBe(true);
  });

  it("still notices a changed body, and says nothing before the first result", () => {
    expect(stale(tool, [{ id: "a" }], { overhangAngle: 45 })).toBe(true);
    expect(stale({ checked: null, scopeIds: null }, [shape], { overhangAngle: 60 })).toBe(false);
  });
});
