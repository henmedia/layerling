import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { keepListFolders } from "@/lib/listFolders";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Audit gp8-04: remaining shape-replacing MCP actions summarize committed scene shapes", () => {
  it("inherits folder on replacement shapes via keepListFolders", () => {
    const boxAsset = toolbarShapeAssets.find((asset) => asset.kind === "box")!;
    const original = { ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }), id: "orig-1", listFolder: "Parts" };
    const replacement = { ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }), id: "new-1" };
    expect(mcpShapeSummary(replacement).folder).toBeUndefined();
    const committed = keepListFolders([original], [replacement]);
    expect(mcpShapeSummary(committed[0]).folder).toBe("Parts");
  });

  it("uses committedSummary after commitShapes in all remaining shape-replacing MCP actions", () => {
    const actions = [
      'if (command.action === "magnet_pocket")',
      'if (command.action === "stencil_bridges")',
      'if (command.action === "support_rib")',
      'if (command.action === "push_face")',
      'if (command.action === "group_objects")',
      'if (command.action === "bundle_objects")',
      'if (command.action === "text_block")',
      'if (command.action === "layer_text")',
      'if (command.action === "layer_icon")',
      'if (command.action === "hull_objects")',
      'if (command.action === "ungroup_objects")',
      'if (command.action === "boolean_cut")',
      'if (command.action === "wrap_around_cylinder")',
      'if (command.action === "texture_surface")',
      'if (command.action === "simplify_mesh")',
      'if (command.action === "make_exact")',
      'if (command.action === "separate_parts")',
      'if (command.action === "delete_faces")',
      'if (command.action === "punch")',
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

    // intersect_objects has an uncommitted empty-result return before commitShapes, so check the committed return.
    const intersectStart = editorSource.indexOf('if (command.action === "intersect_objects")');
    const intersectEnd = editorSource.indexOf("if (command.action ===", intersectStart + 10);
    const intersectBlock = editorSource.slice(intersectStart, intersectEnd);
    expect(intersectBlock).toContain("return { object: committedSummary(intersection) };");

    // array_objects returns committedSummary for both loose copies and grouped result.
    const arrayStart = editorSource.indexOf('if (command.action === "array_objects")');
    const arrayEnd = editorSource.indexOf("if (command.action ===", arrayStart + 10);
    const arrayBlock = editorSource.slice(arrayStart, arrayEnd);
    expect(arrayBlock).toContain("copies: copies.map(committedSummary)");
    expect(arrayBlock).toContain("group: committedSummary(editableGroup)");
  });
});
