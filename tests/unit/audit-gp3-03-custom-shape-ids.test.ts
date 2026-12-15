import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { mcpResolveObjectIds } from "@/lib/layerlingMcpProtocol";

describe("audit gp3-03: MCP save_custom_shape validates explicit ids", () => {
  it("delegates save_custom_shape id parsing to mcpResolveObjectIds instead of silently falling back to selection", () => {
    const source = readFileSync(resolve(__dirname, "../../apps/web/src/lib/useCustomShapes.ts"), "utf8");
    const start = source.indexOf('if (action === "save_custom_shape")');
    expect(start).toBeGreaterThan(0);
    const block = source.slice(start, start + 400);
    expect(block).toContain("mcpResolveObjectIds(params.ids ?? params.id, shapesRef.current)");
  });

  it("rejects empty, malformed, or unknown explicit ids while still allowing omitted ids to use selection", () => {
    const shapes = [{ id: "box-1" }, { id: "cyl-2" }];
    const selected = ["cyl-2"];
    const resolveSaveIds = (params: Record<string, unknown>) => {
      const requested = mcpResolveObjectIds(params.ids ?? params.id, shapes);
      return requested.length ? requested : selected;
    };

    expect(resolveSaveIds({})).toEqual(["cyl-2"]);
    expect(resolveSaveIds({ ids: ["box-1"] })).toEqual(["box-1"]);
    expect(resolveSaveIds({ id: "box-1" })).toEqual(["box-1"]);
    expect(() => resolveSaveIds({ ids: [] })).toThrow(/must be a list of object ids/);
    expect(() => resolveSaveIds({ ids: [123] })).toThrow(/must be a list of object ids/);
    expect(() => resolveSaveIds({ ids: ["box-1", "typo-9"] })).toThrow("No object with the id typo-9");
  });
});
