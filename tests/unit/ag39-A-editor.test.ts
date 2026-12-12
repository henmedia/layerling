import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openGroupPartOrder } from "@/lib/openGroupParts";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function body(name: string) {
  const start = editor.indexOf(name);
  expect(start).toBeGreaterThan(-1);
  return editor.slice(start, start + 6000);
}

describe("Antigravity round 39, fork A", () => {
  it("5: Done builds an open group in the order the object list shows", () => {
    const opened = new Set(["a", "b", "c"]);
    // Nothing dragged: as before.
    expect(openGroupPartOrder(["a", "b", "c"], opened, ["x", "a", "b", "c"])).toEqual(["a", "b", "c"]);
    // c dragged to the top of the list.
    expect(openGroupPartOrder(["a", "b", "c"], opened, ["c", "a", "b"])).toEqual(["c", "a", "b"]);
    // n replaced b (tracked in its place) and stands last in the list: it keeps b's place.
    expect(openGroupPartOrder(["a", "n", "c"], opened, ["a", "c", "n"])).toEqual(["a", "n", "c"]);
    expect(openGroupPartOrder(["a", "n", "c"], opened, ["c", "a", "n"])).toEqual(["c", "n", "a"]);
    // Gone from the design: left out.
    expect(openGroupPartOrder(["a", "b"], opened, ["b"])).toEqual(["b"]);
    expect(body("const finishOpenGroup")).toContain("openGroupPartOrder(childIds, openedIds, shapesRef.current.map");
  });

  it("6: the same design coming in anew brings its attachments and assets", () => {
    const hydrate = editor.slice(editor.indexOf("if (projectChanged) forgetGroupDisplayMeshes(incoming);"), editor.indexOf("if (projectChanged) forgetGroupDisplayMeshes(incoming);") + 1400);
    expect(hydrate).toContain("if (!projectChanged) {");
    expect(hydrate).toContain("projectAttachmentsRef.current = nextAttachments;");
    expect(hydrate).toContain("dedupeProjectAssets([...initialAssets, ...projectAssetsRef.current])");
  });

  it("15: a locked insert is neither made again nor taken away", () => {
    expect(body("const withInsertRemade")).toMatch(/const held = olds\.find\(\(shape\) => bodyLocked\(shape\)\);\s+if \(held\) \{/);
  });

  it("20: the lid button of the inspector keeps the hollowing that is open", () => {
    const open = body("const openToolFor");
    expect(open).toContain('if (tool === "hollow") setShellTool(null);');
    expect(open).toContain('if (!asked || lidTool || (asked.tool === "hollow" && shellTool)) return;');
  });

  it("23.1 and 7.3: paint leaves hidden bodies alone, and Fill gaps keeps to the stroke limit", () => {
    expect(body("const togglePaint")).toContain("selectedShapes.length === 1 && !selectedShapes[0]!.hidden");
    expect(body("const addPaintStroke")).toContain("if (!source || source.hidden) return;");
    const gaps = body("const fillPaintGaps");
    expect(gaps).toContain("source.hidden");
    expect(gaps).toContain("if (source.paint.length >= PAINT_MAX_STROKES)");
    expect(body("const clearPaint")).toContain("source.hidden");
  });

  it("24.2: Make exact runs one at a time", () => {
    expect(body("const takeExactOffer")).toContain("exactOfferBusyRef.current || makeExactBusyRef.current");
    const mcp = editor.slice(editor.indexOf('command.action === "make_exact"'), editor.indexOf('command.action === "make_exact"') + 2000);
    expect(mcp).toContain("if (exactOfferBusyRef.current || makeExactBusyRef.current) throw new Error(");
    expect(mcp).toContain("exactOfferBusyRef.current = false;");
  });
});
