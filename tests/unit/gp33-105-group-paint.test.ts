import { readFileSync } from "node:fs";
import path from "node:path";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { multicolorOfRebuiltGroup } from "@/lib/groupPaint";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const RED = "#d41721";
const GREEN = "#16A34A";
const BLUE = "#2563EB";

function box(id: string, color: string, x: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...overrides } as unknown as WorkplaneShape;
}
const hole = (x: number) => box("hole", "#888888", x, { hole: true, width: 4, depth: 4, size: 4, height: 30 });
/** The top painted, clicked on beside the hole. */
const top = (color: string | undefined) => [{ mode: "fill", size: [20, 10, 20], point: [7, 10, 7], normal: [0, 1, 0], angle: 30, ...(color ? { color } : {}) }] as unknown as NonNullable<WorkplaneShape["paint"]>;
const group = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 250_000)).group!;
/** The parts of an opened group, one of them painted there. */
const paintedInside = (shape: WorkplaneShape, id: string, color: string | undefined) => restoreGroupedChildren(shape).map((part) => (part.name === id ? { ...part, paint: top(color) } : part));

describe("package 105: a part painted in an opened group shows its colours after Done", () => {
  it("in a cut group that never had the choice", async () => {
    const cut = await group([box("a", GREEN, 0), hole(0)]);
    expect(cut.multicolor).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, paintedInside(cut, "a", RED))).toBe(true);
    // Nothing painted, the eraser alone or the part's own colour: as it was.
    expect(multicolorOfRebuiltGroup(cut, restoreGroupedChildren(cut))).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, paintedInside(cut, "a", undefined))).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, paintedInside(cut, "a", GREEN.toLowerCase()))).toBeUndefined();
  });

  it("stays off where it was switched off, and on where it was on", async () => {
    const cut = await group([box("a", GREEN, 0), box("b", BLUE, 40), hole(0)]);
    expect(multicolorOfRebuiltGroup({ ...cut, multicolor: false }, paintedInside(cut, "a", RED))).toBe(false);
    expect(multicolorOfRebuiltGroup({ ...cut, multicolor: true }, restoreGroupedChildren(cut))).toBe(true);
    const plain = await group([box("a", GREEN, 0), box("b", BLUE, 10)]);
    expect(plain.multicolor).toBe(false);
    expect(multicolorOfRebuiltGroup(plain, paintedInside(plain, "a", RED))).toBe(false);
  });

  it("a plain group all in one colour starts switched off by itself: paint in it switches it on", async () => {
    const plain = await group([box("a", GREEN, 0), box("b", GREEN, 10)]);
    expect(plain.multicolor).toBe(false);
    expect(multicolorOfRebuiltGroup(plain, paintedInside(plain, "a", RED))).toBe(true);
    expect(multicolorOfRebuiltGroup(plain, restoreGroupedChildren(plain))).toBe(false);
    // Coloured as a whole, its parts have colours of their own underneath: that was a choice.
    expect(multicolorOfRebuiltGroup({ ...plain, color: BLUE }, paintedInside(plain, "a", RED))).toBe(false);
  });

  it("a saved group whose painted part does not show stays so when it is opened or was resized", async () => {
    const cut = { ...await group([box("a", GREEN, 0, { paint: top(RED) }), hole(0)]), multicolor: undefined };
    expect(multicolorOfRebuiltGroup(cut, restoreGroupedChildren(cut))).toBeUndefined();
    expect(multicolorOfRebuiltGroup(cut, restoreGroupedChildren({ ...cut, width: 40 }))).toBeUndefined();
  });

  it("a painted body added to a group shows its paint, a bundle and a group with paint of its own stay as they are", async () => {
    const cut = await group([box("a", GREEN, 0), hole(0)]);
    const parts = [...restoreGroupedChildren(cut), box("new", GREEN, 30, { paint: top(RED) })];
    expect(multicolorOfRebuiltGroup(cut, parts)).toBe(true);
    expect(multicolorOfRebuiltGroup({ ...cut, paint: top(RED) }, parts)).toBeUndefined();
    const bundle = { ...groupedShape([box("a", GREEN, 0), box("b", BLUE, 40)])!, groupOperation: "bundle" } as WorkplaneShape;
    expect(multicolorOfRebuiltGroup(bundle, parts)).toBeUndefined();
    expect(multicolorOfRebuiltGroup({ ...bundle, multicolor: false }, parts)).toBe(false);
  });

  it("the editor asks it when it builds a group again", () => {
    const editor = readFileSync(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editor.indexOf("const rebuildGroupFromParts = useCallback");
    expect(editor.slice(start, start + 6000)).toContain("multicolor: samePaint ? original.multicolor : multicolorOfRebuiltGroup(original, parts),");
    // A split or a stretch puts the paint on new meshes: no new paint.
    expect(editor).toContain("const rebuilt = await rebuildGroupFromParts(group, parts, true);");
  });
});
