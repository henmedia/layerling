import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { layerCheckPlateCenters, plateCenterX, plateCenterZ, type PlateWorkspace } from "@/lib/buildPlates";
import { checkClearance, normalizeClearanceOptions } from "@/lib/clearanceCheck";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, x: number, z: number, w = 20, d = 20, h = 20, elevation = 0): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x,
    z,
    elevation,
    size: Math.max(w, d),
    width: w,
    depth: d,
    height: h,
    rotation: 0,
  } as WorkplaneShape;
}

const ws3Grid: PlateWorkspace = { width: 200, depth: 200, plates: ["", "Two", "Three"], platesPerRow: 2 };

describe("Audit gp15-11: clearance check per build plate", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("normalizeClearanceOptions keeps valid multi-plate centers and drops single or invalid ones", () => {
    expect(normalizeClearanceOptions({ plateCenters: [[0, 0], [220, 0]] }).plateCenters).toEqual([[0, 0], [220, 0]]);
    expect(normalizeClearanceOptions({ plateCenters: [[0, 0]] }).plateCenters).toBeNull();
    expect(normalizeClearanceOptions({ plateCenters: null }).plateCenters).toBeNull();
    expect(normalizeClearanceOptions({}).plateCenters).toBeNull();
  });

  it("skips cross-plate pairs when each plate holds only one body, even with wide searchLength", async () => {
    const centers = layerCheckPlateCenters(ws3Grid);
    const p1 = makeBox("p1", 90, 0, 20, 20, 20); // maxX = 100 (on plate 1)
    const p2 = makeBox("p2", 130, 0, 20, 20, 20); // minX = 120 (on plate 2, 20 mm across the gap)

    // Without plateCenters (single plate): the pair is checked and measured at 20 mm.
    const singlePlate = await checkClearance([p1, p2], { searchLength: 25 });
    expect(singlePlate.tooFew).toBe(false);
    expect(singlePlate.fine).toHaveLength(1);
    expect(singlePlate.fine[0].gapMm).toBeCloseTo(20, 2);

    // With multi-plate centers: p1 and p2 are on different plates, so nothing is compared.
    const multiPlate = await checkClearance([p1, p2], { searchLength: 25, plateCenters: centers });
    expect(multiPlate.tooFew).toBe(true);
    expect(multiPlate.clearCount).toBe(0);
    expect(multiPlate.fine).toHaveLength(0);
    expect(multiPlate.tight).toHaveLength(0);
    expect(multiPlate.touching).toHaveLength(0);
    expect(multiPlate.overlaps).toHaveLength(0);
  });

  it("checks same-plate pairs on plates 1, 2, and 3 without counting cross-plate pairs", async () => {
    const centers = layerCheckPlateCenters(ws3Grid);
    const [cx1, cz1] = [plateCenterX(ws3Grid, 0), plateCenterZ(ws3Grid, 0)];
    const [cx2, cz2] = [plateCenterX(ws3Grid, 1), plateCenterZ(ws3Grid, 1)];
    const [cx3, cz3] = [plateCenterX(ws3Grid, 2), plateCenterZ(ws3Grid, 2)];

    // Two tight pairs (0.2 mm gap) on plate 1 and plate 2, plus one lone body on plate 3 (row 2).
    const a1 = makeBox("a1", cx1 - 10.1, cz1, 20, 20, 20);
    const b1 = makeBox("b1", cx1 + 10.1, cz1, 20, 20, 20);
    const a2 = makeBox("a2", cx2 - 10.1, cz2, 20, 20, 20);
    const b2 = makeBox("b2", cx2 + 10.1, cz2, 20, 20, 20);
    const lone3 = makeBox("lone3", cx3, cz3, 20, 20, 20);

    const res = await checkClearance([a1, b1, a2, b2, lone3], { threshold: 0.3, searchLength: 25, plateCenters: centers });
    expect(res.tooFew).toBe(false);
    expect(res.tight).toHaveLength(2);
    expect(res.tight.map((g) => [g.a, g.b].sort().join("-")).sort()).toEqual(["a1-b1", "a2-b2"]);
    expect(res.clearCount).toBe(0);
    expect(res.fine).toHaveLength(0);
  });

  it("editor and MCP check_clearance both pass plateCenters", () => {
    const editor = fs.readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const runLine = editor.slice(editor.indexOf("const runClearanceCheck ="), editor.indexOf("const closeClearanceCheck ="));
    expect(runLine).toContain("plateCenters: layerCheckPlateCenters(");
    const mcpLine = editor.slice(editor.indexOf('if (command.action === "check_clearance")'), editor.indexOf('if (command.action === "check_layers")'));
    expect(mcpLine).toContain("plateCenters: layerCheckPlateCenters(");
  });
});
