import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as protocol from "@/lib/layerlingMcpProtocol";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Audit gp8-04: MCP core numeric parameters reject strings, NaN, Infinity, and huge positions", () => {
  it("exports mcpCheckFiniteNumbers and rejects non-finite or non-numeric values while allowing undefined and finite numbers", () => {
    const check = (protocol as Record<string, unknown>).mcpCheckFiniteNumbers as
      | ((params: Record<string, unknown>, keys: readonly string[]) => void)
      | undefined;
    expect(typeof check).toBe("function");

    expect(() => check!({ width: 20, x: -5.5, rotation: 0 }, ["width", "x", "rotation", "depth"])).not.toThrow();
    expect(() => check!({ width: "50" }, ["width"])).toThrow(/width must be a finite number/);
    expect(() => check!({ x: Number.NaN }, ["x"])).toThrow(/x must be a finite number/);
    expect(() => check!({ elevation: Number.POSITIVE_INFINITY }, ["elevation"])).toThrow(/elevation must be a finite number/);
    expect(() => check!({ rotation: null }, ["rotation"])).toThrow(/rotation must be a finite number/);
  });

  it("calls mcpCheckFiniteNumbers in create_shape and update_object, and mcpCheckRange for x/z in sbc/fan/foldingHandle", () => {
    for (const action of ["create_shape", "update_object"]) {
      const start = editorSource.indexOf(`if (command.action === "${action}")`);
      expect(start).toBeGreaterThan(-1);
      const next = editorSource.indexOf("if (command.action ===", start + 10);
      const block = editorSource.slice(start, next);
      expect(block, `${action} must validate core numeric parameters`).toContain("mcpCheckFiniteNumbers(params,");
    }

    for (const action of ["create_sbc_board", "create_fan", "create_folding_handle"]) {
      const start = editorSource.indexOf(`if (command.action === "${action}")`);
      expect(start).toBeGreaterThan(-1);
      const next = editorSource.indexOf("if (command.action ===", start + 10);
      const block = editorSource.slice(start, next);
      expect(block, `${action} must bound x and z to MCP_MAX_POSITION`).toContain('mcpCheckRange([["x", params.x], ["z", params.z]], MCP_MAX_POSITION, true)');
    }
  });
});
