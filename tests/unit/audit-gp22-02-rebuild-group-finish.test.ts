import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as editorBooleans from "@/lib/editorBooleans";
import { buildGroupedShapeFromSelection, restoreGroupedChildren } from "@/lib/editorBooleans";
import { groupLinksOf } from "@/lib/groupMarks";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...extra,
  };
}

function makeHole(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return makeBox(id, {
    hole: true,
    color: "#b8c2cc",
    width: 8,
    depth: 8,
    height: 24,
    elevation: -2,
    ...extra,
  });
}

describe("audit gp22-02: rebuildGroupFromParts updates inherited finish when parts change", () => {
  it("rebuildGroupFromParts does not clobber rebuilt.finish with stale inherited original.finish", () => {
    const editorSource = readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"),
      "utf8",
    );
    const start = editorSource.indexOf("const rebuildGroupFromParts = useCallback");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, start + 3500);
    const linksIdx = block.indexOf("...groupLinksOf(original, parts.length)");
    expect(linksIdx).toBeGreaterThan(-1);
    // finish must be resolved via rebuiltGroupFinish after spreading groupLinksOf(original, parts.length).
    expect(block.slice(linksIdx)).toContain("rebuiltGroupFinish(original, rebuilt, operation)");
  });

  it("rebuiltGroupFinish drops or updates inherited finish when edited parts change, while preserving explicit group finish", async () => {
    const rebuiltGroupFinish = (editorBooleans as Record<string, unknown>).rebuiltGroupFinish as
      | ((original: WorkplaneShape, rebuilt: WorkplaneShape, operation: "group" | "intersection" | "hull" | "bundle" | "loft") => WorkplaneShape["finish"])
      | undefined;
    expect(typeof rebuiltGroupFinish).toBe("function");

    // 1. Cut a glossy box with a hole -> inherits finish: "glossy" (GP21-02).
    const cut = await buildGroupedShapeFromSelection(
      [makeBox("solid-1", { finish: "glossy" }), makeHole("hole-1")],
      100_000,
    );
    expect(cut.group?.finish).toBe("glossy");
    const original = cut.group!;

    // 2. Edit Group: change the solid's finish to "matte" and rebuild.
    const editedMatteParts = restoreGroupedChildren(original).map((part) =>
      part.hole ? part : { ...part, finish: "matte" as const },
    );
    const rebuiltMatte = (await buildGroupedShapeFromSelection(editedMatteParts, 100_000)).group!;
    expect(rebuiltMatte.finish).toBe("matte");
    // Without the fix, groupLinksOf(original, ...) forced finish back to "glossy".
    expect(groupLinksOf(original, editedMatteParts.length).finish).toBe("glossy");
    expect(rebuiltGroupFinish!(original, rebuiltMatte, "group")).toBe("matte");

    // 3. Edit Group: remove the solid's finish (plain) -> finish becomes undefined.
    const editedPlainParts = restoreGroupedChildren(original).map((part) =>
      part.hole ? part : { ...part, finish: undefined },
    );
    const rebuiltPlain = (await buildGroupedShapeFromSelection(editedPlainParts, 100_000)).group!;
    expect(rebuiltPlain.finish).toBeUndefined();
    expect(rebuiltGroupFinish!(original, rebuiltPlain, "group")).toBeUndefined();

    // 4. Edit Group: add a plain solid -> mixed finishes -> finish becomes undefined.
    const mixedParts = [
      ...restoreGroupedChildren(original),
      makeBox("plain-2", { x: 25 }),
    ];
    const rebuiltMixed = (await buildGroupedShapeFromSelection(mixedParts, 100_000)).group!;
    expect(rebuiltMixed.finish).toBeUndefined();
    expect(rebuiltGroupFinish!(original, rebuiltMixed, "group")).toBeUndefined();

    // 5. Explicit group finish (differs from parts' shared finish) is preserved!
    const customFinishGroup: WorkplaneShape = { ...original, finish: "wood" };
    expect(rebuiltGroupFinish!(customFinishGroup, rebuiltPlain, "group")).toBe("wood");

    // 6. Bundle and loft keep original.finish even when rebuilt has no finish.
    const bundleOriginal: WorkplaneShape = { ...original, groupOperation: "bundle", finish: "glossy" };
    expect(rebuiltGroupFinish!(bundleOriginal, { ...rebuiltPlain, finish: undefined }, "bundle")).toBe("glossy");
    expect(rebuiltGroupFinish!(bundleOriginal, { ...rebuiltPlain, finish: undefined }, "loft")).toBe("glossy");
  });
});
