import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { checkClearance, classifyClearanceGap } from "@/lib/clearanceCheck";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function box(id: string, x: number, z: number, rotation = 0): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x,
    z,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation,
    locked: false,
    hidden: false,
  } as WorkplaneShape;
}

describe("Audit gp35-74: MCP check_clearance tooTight matches classifyClearanceGap", () => {
  it("keeps rotated exact 0.3 mm gap classified as fine even when Float32 gapMm is 0.2999998", async () => {
    const rad = (30 * Math.PI) / 180;
    const a = box("a", 0, 0, 30);
    const b = box("b", (20 + 0.3) * Math.cos(rad), -(20 + 0.3) * Math.sin(rad), 30);
    const result = await checkClearance([a, b], { threshold: 0.3 });
    expect(result.tight).toHaveLength(0);
    expect(result.fine).toHaveLength(1);
    expect(result.fine[0].gapMm).toBeCloseTo(0.3, 4);
    expect(classifyClearanceGap(result.fine[0].gapMm, 0.3)).toBe("fine");
  });

  it("uses result.tight (or classifyClearanceGap) for MCP tooTight instead of raw gapMm < threshold", () => {
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf('if (command.action === "check_clearance")');
    expect(start).toBeGreaterThan(-1);
    const end = source.indexOf('if (command.action === "check_layers")', start);
    expect(end).toBeGreaterThan(start);
    const block = source.slice(start, end);
    expect(block).not.toContain("tooTight: gap.gapMm < options.threshold");
    expect(block).toMatch(/tooTight:\s*(tightGaps\.has\(gap\)|classifyClearanceGap\(gap\.gapMm,\s*options\.threshold\)\s*===\s*"tight")/);
  });
});
