import { beforeEach, describe, expect, it, vi } from "vitest";
import { rebuildResizedBox, resizedBox, type DrawerRebuildEditor } from "@/lib/drawerRebuild";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { t, tPlural } from "@/lib/i18n";
import { lidGroupBoxChanged, lidGroupOnlyBox, lidGroupPart } from "@/lib/lidGroup";
import { createLocalId } from "@/lib/localIds";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape, resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3087: a box made of a cube and a hole, or a Gridfinity bin, with a hinged lid and a latch was made higher,
 * and hinge and latch stayed stretched at the old place where a hollowed box gets them made again. The lid now follows
 * any box it was made for, and a box changed in its opened group as well.
 */

const box = (id: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  sceneShape({ id, name: id, kind: "box", color: "#c00", x: 0, z: 0, elevation: 0, width: 60, depth: 40, height: 30, ...patch });
const group = (id: string, parts: WorkplaneShape[]) => canonicalizeShape({ ...groupedShape(parts), id, groupOperation: "group" });
const cubeAndHole = () => group("own-box", [box("cube-1"), box("cube-2", { hole: true, width: 56, depth: 36, height: 28, elevation: 2 })]);
const knuckles = (of = "own-box") => box(createLocalId(`${of}-hinge`), { width: 59, depth: 6, height: 9, z: -23, elevation: 22 });
const cheeks = (of = "own-box") => box(createLocalId(`${of}-latch-cheeks`), { width: 17, depth: 6, height: 10, z: 23, elevation: 12 });
const lidFor = (id: string) => ({ ...box("lid", { x: 90, height: 6 }), lidFor: { body: id, options: {} } }) as WorkplaneShape;
const sized = (shape: WorkplaneShape, width: number, depth: number, height: number) => canonicalizeShape({ ...shape, width, depth, height, size: resizedShapeSize(width, depth) });
const higher = (shape: WorkplaneShape, by: number) => sized(shape, shapeWidth(shape), shapeDepth(shape), shape.height + by);

describe("the lid's parts in a group", () => {
  it("are told by the ids Make lid gives them, also once grouped and ungrouped", () => {
    for (const name of ["hinge", "hinge-cuts", "latch-rails", "latch-tubes", "latch-catches", "latch-blocks", "latch-ledges", "latch-bosses", "latch-cheeks", "magnet", "magnet-post", "magnet-posts", "gasket-groove", "gasket-rim", "click-dimples", "finger-notch", "thread", "lugs", "tether-bead", "slide-grooves"]) {
      expect(lidGroupPart({ id: createLocalId(`box-1-${name}`) }), name).toBe(true);
      expect(lidGroupPart({ id: createLocalId(`${createLocalId(`${createLocalId("group")}-body`)}-${name}`) }), name).toBe(true);
    }
    expect(lidGroupPart({ id: createLocalId(`${createLocalId("box-1-latch-tubes")}-label-0`) })).toBe(true);
    const inside = group("g", [cubeAndHole(), knuckles()]).groupedShapes![1];
    expect(lidGroupPart(inside)).toBe(true);
    expect(lidGroupPart(restoreGroupedChildren(group("g", [cubeAndHole(), knuckles()]))[1])).toBe(true);
  });

  it("are told without a UUID source too", () => {
    vi.stubGlobal("crypto", undefined);
    try {
      expect(lidGroupPart({ id: createLocalId("box-1-hinge") })).toBe(true);
      expect(lidGroupPart({ id: createLocalId(`${createLocalId("box-1-hinge")}-body`) })).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("are not a brick hinge of the person's own, but a lid's part on one is", () => {
    const own = createLocalId("brick-hinge");
    expect(lidGroupPart({ id: own })).toBe(false);
    expect(lidGroupPart(group("g", [cubeAndHole(), box(own)]).groupedShapes![1])).toBe(false);
    expect(lidGroupPart({ id: createLocalId(`${own}-latch-cheeks`) })).toBe(true);
    const body = higher(group("body", [cubeAndHole(), knuckles(), box(own, { x: 40 })]), 20);
    expect(resizedBox(body, [body, lidFor("body")])).toBeNull();
  });

  it("are not the person's own hinge, thread or cube, nor the box a lid was made again for", () => {
    for (const id of ["hinge", "thread", "box", "magnet-box"]) expect(lidGroupPart({ id: createLocalId(id) }), id).toBe(false);
    expect(lidGroupPart({ id: createLocalId(`${createLocalId("grouped-manifold-union")}-body`) })).toBe(false);
  });
});

describe("a resized box that is not hollowed", () => {
  it("is the cube with its hole as one, at the group's new size less what stands out of it", () => {
    const body = higher(group("body", [cubeAndHole(), knuckles(), cheeks()]), 20);
    const found = resizedBox(body, [body, lidFor("body")])!;
    expect(found).toMatchObject({ group: true, mustFit: false });
    expect(found.box).toMatchObject({ id: "body", height: expect.closeTo(50, 3) });
    expect([shapeWidth(found.box!), shapeDepth(found.box!)]).toEqual([expect.closeTo(60, 3), expect.closeTo(40, 3)]);
    // Its hole went with it: it is stretched as one, not taken apart.
    expect(found.box!.groupedShapes?.some((part) => part.hole)).toBe(true);
  });

  it("is a Gridfinity bin in whole units, standing where it stood", () => {
    const bin = sceneShape({ id: "bin", name: "Bin", kind: "gridfinity", color: "#4f7fa8", x: 0, z: 0, elevation: 0, width: 83.5, depth: 41.5, height: 25.4, gridfinityType: "bin", gridfinityLip: true });
    const body = higher(group("body", [bin, knuckles("bin"), cheeks("bin")]), 33);
    const found = resizedBox(body, [body, lidFor("body")])!;
    expect(found.box).toMatchObject({ kind: "gridfinity", height: expect.closeTo(60.4, 3) });
    expect(found.box!.elevation ?? 0).toBeCloseTo(0, 3);
  });

  it("is none where a plain lid was made for it: the group is the box itself", () => {
    const body = higher(cubeAndHole(), 20);
    expect(resizedBox(body, [body, lidFor("own-box")])).toBeNull();
    expect(lidGroupOnlyBox(body)).toBeNull();
  });

  it("is none where a part of the person's own is in the group, which would be lost", () => {
    const body = higher(group("body", [cubeAndHole(), knuckles(), box("handle", { width: 5, depth: 5, height: 5, x: 32 })]), 20);
    expect(resizedBox(body, [body, lidFor("body")])).toBeNull();
  });

  it("is none without a lid, or at its own size", () => {
    const body = group("body", [cubeAndHole(), knuckles()]);
    expect(resizedBox(body, [body, lidFor("body")])).toBeNull();
    expect(resizedBox(higher(body, 20), [higher(body, 20)])).toBeNull();
    // Changed in the opened group it is, at the size it has.
    expect(resizedBox(body, [body, lidFor("body")], true)?.box?.height).toBeCloseTo(30, 3);
  });
});

describe("the box in a group that was opened", () => {
  let before: WorkplaneShape[];
  beforeEach(() => {
    before = restoreGroupedChildren(group("body", [cubeAndHole(), knuckles(), cheeks()]));
  });
  const change = (at: number, patch: Partial<WorkplaneShape>) => before.map((part, index) => (index === at ? canonicalizeShape({ ...part, ...patch }) : part));

  it("is another once it was resized, turned, moved off the hinge or given another form", () => {
    expect(lidGroupBoxChanged(before, change(0, { height: 50 }))).toBe(true);
    expect(lidGroupBoxChanged(before, change(0, { rotation: 5 }))).toBe(true);
    expect(lidGroupBoxChanged(before, change(0, { x: before[0].x + 3 }))).toBe(true);
    expect(lidGroupBoxChanged(before, change(0, { groupedShapes: before[0].groupedShapes!.map((part) => (part.hole ? { ...part, width: 50 } : part)) }))).toBe(true);
  });

  it("is the same when it was only painted, named, locked or moved with everything else", () => {
    expect(lidGroupBoxChanged(before, before)).toBe(false);
    // Its parts in another order, under the ids another opening gives them, and all moved.
    const body = group("body", [cubeAndHole(), knuckles(), cheeks()]);
    const [one, two, three] = restoreGroupedChildren(body).map((part) => ({ ...part, x: part.x + 7 }));
    expect(lidGroupBoxChanged(restoreGroupedChildren(body), [one, three, two])).toBe(false);
    expect(lidGroupBoxChanged(before, change(0, { color: "#00aa55", name: "Case", locked: true }))).toBe(false);
    expect(lidGroupBoxChanged(before, before.map((part) => ({ ...part, x: part.x + 12, z: part.z - 4 })))).toBe(false);
  });

  it("leaves the group to the person who set a part of the lid by hand, took one out or put one in", () => {
    expect(lidGroupBoxChanged(before, change(2, { elevation: 20 }))).toBe(false);
    // Every part of the lid set by hand, or the only one.
    expect(lidGroupBoxChanged(before, before.map((part, index) => (index ? { ...part, elevation: (part.elevation ?? 0) + 2 } : part)))).toBe(false);
    expect(lidGroupBoxChanged(before.slice(0, 2), change(1, { elevation: 25 }).slice(0, 2))).toBe(false);
    const larger = change(0, { height: 50 });
    expect(lidGroupBoxChanged(before, larger.slice(0, 2))).toBe(false);
    expect(lidGroupBoxChanged(before, [...larger, box("handle")])).toBe(false);
  });
});

describe("its lid made again", () => {
  const run = async (stale: WorkplaneShape, failed: string | null, closed?: string) => {
    const shapes = [stale, lidFor("body")];
    const editor = {
      shapes: () => shapes, closed: () => false, busy: () => false, flush: vi.fn(), history: () => ({ entries: [], index: 0 }), sceneFingerprint: () => "", takeBack: vi.fn(() => false),
      rehollow: vi.fn(), remakeParts: vi.fn(async (list: WorkplaneShape[]) => ({ shapes: list, remade: failed === null ? 1 : 0, failed, insert: null, insertFailed: null })),
      layIn: vi.fn(() => true), notice: vi.fn(), rebuiltNote: () => "walls", left: new Map<string, string | null>(),
    };
    return { outcome: await rebuildResizedBox(editor as unknown as DrawerRebuildEditor, stale, closed), editor };
  };
  const body = () => group("body", [cubeAndHole(), knuckles(), cheeks()]);

  it("without hollowing the box, and says nothing of its walls", async () => {
    const { outcome, editor } = await run(higher(body(), 20), null);
    expect(outcome).toBe("laid");
    expect(editor.rehollow).not.toHaveBeenCalled();
    expect((editor.remakeParts.mock.calls[0] as unknown[])[1]).toMatchObject({ id: "body", height: expect.closeTo(50, 3) });
    expect(editor.notice).toHaveBeenCalledWith(tPlural(1, "status.lidRemadeOne", "status.lidRemadeMany"));
  });

  it("after the group was closed, saying both", async () => {
    const { outcome, editor } = await run(body(), null, "Rebuilt");
    expect(outcome).toBe("laid");
    expect(editor.notice).toHaveBeenCalledWith(`Rebuilt. ${tPlural(1, "status.lidRemadeOne", "status.lidRemadeMany")}`);
  });

  it("or nothing is said where the body is gone by then: undone, or another design", async () => {
    const stale = higher(body(), 20);
    let shapes = [stale, lidFor("body")];
    const notice = vi.fn();
    const left = new Map<string, string | null>();
    const editor = { shapes: () => shapes, closed: () => false, remakeParts: async () => { shapes = []; return { shapes: [], remade: 0, failed: "changed", insert: null, insertFailed: null }; }, notice, left };
    expect(await rebuildResizedBox(editor as unknown as DrawerRebuildEditor, stale)).toBe("waits");
    expect(notice).not.toHaveBeenCalled();
    expect(left.size).toBe(0);
  });

  it("or not, with the reason, and not over and over", async () => {
    const { outcome, editor } = await run(higher(body(), 20), "too narrow");
    expect(outcome).toBe("left");
    expect(editor.layIn).not.toHaveBeenCalled();
    expect(editor.notice).toHaveBeenCalledWith(t("status.lidNotRemade", { reason: "too narrow" }), true);
    expect(editor.left.size).toBe(1);
  });
});
