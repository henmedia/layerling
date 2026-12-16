import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { keepListFolders, replaceInFolders } from "@/lib/listFolders";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Audit gp6-02: MCP action answers summarize committed scene shapes", () => {
  it("preserves folder in committed shapes via keepListFolders / replaceInFolders", () => {
    const boxAsset = toolbarShapeAssets.find((asset) => asset.kind === "box")!;
    const original = { ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }), id: "orig-1", listFolder: "Case" };
    const replacement = { ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }), id: "new-1" };

    // Before commitShapes/keepListFolders, the replacement has no folder; after, it inherits "Case".
    expect(mcpShapeSummary(replacement).folder).toBeUndefined();
    const afterKeep = keepListFolders([original], [replacement]);
    expect(mcpShapeSummary(afterKeep[0]).folder).toBe("Case");

    const afterReplace = replaceInFolders([original], new Map([[original.id, [replacement]]]));
    expect(mcpShapeSummary(afterReplace[0]).folder).toBe("Case");
  });

  it("summarizes committed shapes from currentShapes() in all audited MCP actions", () => {
    const actions = [
      'if (command.action === "perforate_face")',
      'if (command.action === "thread_insert")',
      'if (command.action === "make_cable_channel")',
      'if (command.action === "split_objects")',
      'if (command.action === "hollow_object")',
      'if (command.action === "offset_object")',
      'if (command.action === "cut_out")',
    ];
    for (const marker of actions) {
      const start = editorSource.indexOf(marker);
      expect(start, `missing ${marker}`).toBeGreaterThan(-1);
      const nextAction = editorSource.indexOf("if (command.action ===", start + marker.length);
      const block = editorSource.slice(start, nextAction > -1 ? nextAction : undefined);
      expect(block, `${marker} should use committedSummary`).toContain("committedSummary");
      expect(block, `${marker} should not return pre-commit mcpShapeSummary`).not.toContain("mcpShapeSummary(");
      expect(block, `${marker} should not map pre-commit mcpShapeSummary`).not.toContain(".map(mcpShapeSummary)");
    }
  });
});
