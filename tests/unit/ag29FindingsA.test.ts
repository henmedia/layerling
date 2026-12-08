import { describe, expect, it } from "vitest";
import { placeInsertedDesign } from "@/lib/customShapePackage";
import { broughtBackShapes } from "@/lib/historyRestore";
import { derivedLocalId, localIdBase } from "@/lib/localIds";
import { livePinnedSelections, selectionPinKey, selectionPinnedAxes, toggleSelectionPinChanges } from "@/lib/pinnedSizes";
import { selectionSetIds } from "@/lib/selectionSets";
import { cloneWorkplaneShapeTreeWithFreshIds, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 29, findings 1, 2 (custom shapes, history), 3 and 5: copies of bodies that belong to other bodies
 * (lids, inserts, vase accessories, surface fills, Gridfinity keys and clips, molds) and pins on several bodies.
 */

const box = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#3b82f6", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...extra,
}) as WorkplaneShape;

describe("copies of bodies that belong to other bodies (round 29, finding 1)", () => {
  const lidOptions = { depth: 2 };

  it("gives a lid copied with its box the copied box, its loose parts and nothing of the original", () => {
    const boxA = box("box-a");
    const pin = box("pin-a");
    const lid = box("lid-a", { lidFor: { body: "box-a", options: lidOptions, parts: ["pin-a", "clip-elsewhere"] } });
    const [boxB, pinB, lidB] = cloneWorkplaneShapesWithFreshIds([boxA, pin, lid], "copy");
    expect(lidB!.lidFor).toEqual({ body: boxB!.id, options: lidOptions, parts: [pinB!.id] });
    expect(lid.lidFor!.body).toBe("box-a");
  });

  it("lets a lid copied without its box belong to nothing", () => {
    const lid = box("lid-a", { lidFor: { body: "box-a", options: lidOptions, parts: ["pin-a"] } });
    const copy = cloneWorkplaneShapeTreeWithFreshIds(lid, "copy");
    expect(copy.lidFor).toBeUndefined();
    expect("lidFor" in copy).toBe(false);
  });

  it("drops the loose parts a lid copied with its box left behind", () => {
    const [boxB, lidB] = cloneWorkplaneShapesWithFreshIds([box("box-a"), box("lid-a", { lidFor: { body: "box-a", options: lidOptions, parts: ["pin-a"] } })], "copy");
    expect(lidB!.lidFor).toEqual({ body: boxB!.id, options: lidOptions });
  });

  it("follows the owner of inserts, vase accessories, surface fills, Gridfinity keys and clips into the copy", () => {
    const owner = box("owner-a");
    const parts = [
      box("insert", { insertFor: { body: "owner-a" } }),
      box("vase-part", { vasePartOf: "owner-a" }),
      box("fill", { surfaceFillOf: "owner-a" }),
      box("key", { gridfinityKeyOf: "owner-a" }),
      box("clip", { gridfinityClipOf: "owner-a" }),
    ];
    const [ownerB, insert, vasePart, fill, key, clip] = cloneWorkplaneShapesWithFreshIds([owner, ...parts], "copy");
    expect(insert!.insertFor).toEqual({ body: ownerB!.id });
    expect(vasePart!.vasePartOf).toBe(ownerB!.id);
    expect(fill!.surfaceFillOf).toBe(ownerB!.id);
    expect(key!.gridfinityKeyOf).toBe(ownerB!.id);
    expect(clip!.gridfinityClipOf).toBe(ownerB!.id);
    // Without the owner: no part of anything, so changing the original does not replace or take them away.
    const alone = cloneWorkplaneShapesWithFreshIds(parts, "copy");
    for (const copy of alone) {
      expect(copy.insertFor ?? copy.vasePartOf ?? copy.surfaceFillOf ?? copy.gridfinityKeyOf ?? copy.gridfinityClipOf).toBeUndefined();
    }
  });

  it("gives a mold copied with its master a mold of its own", () => {
    const settings = { kind: "two-part" };
    const master = box("master-a");
    const halves = [box("half-1", { moldOf: { master: "master-a", group: "mold-a", settings } }), box("half-2", { moldOf: { master: "master-a", group: "mold-a", settings } })];
    const [masterB, half1, half2] = cloneWorkplaneShapesWithFreshIds([master, ...halves], "copy");
    expect(half1!.moldOf!.master).toBe(masterB!.id);
    expect(half1!.moldOf!.group).not.toBe("mold-a");
    expect(half2!.moldOf!.group).toBe(half1!.moldOf!.group);
    expect(half1!.moldOf!.settings).toEqual(settings);
    // Copied without the master: no longer a part of the original's mold, which "Make again" would take away.
    const [loose] = cloneWorkplaneShapesWithFreshIds(halves, "copy");
    expect(loose!.moldOf).toBeUndefined();
  });

  it("finds the owner inside a copied group too", () => {
    const group = box("group-a", { kind: "mesh", groupedShapes: [box("box-a"), box("lid-a", { lidFor: { body: "box-a", options: lidOptions } })] });
    const copy = cloneWorkplaneShapeTreeWithFreshIds(group, "copy");
    const [boxB, lidB] = copy.groupedShapes!;
    expect(lidB!.lidFor!.body).toBe(boxB!.id);
  });

  it("pins the size of several bodies copied together on the copies", () => {
    const pin = { key: selectionPinKey(["a", "b", "c"]), ids: ["a", "b", "c"], axes: ["width" as const] };
    const shapes = ["a", "b", "c"].map((id) => box(id, { pinnedSelections: [pin] }));
    const copies = cloneWorkplaneShapesWithFreshIds(shapes.slice(0, 2), "copy");
    const ids = copies.map((copy) => copy.id).sort();
    expect(copies[0]!.pinnedSelections).toEqual([{ key: ids.join("|"), ids, axes: ["width"] }]);
    expect(livePinnedSelections([...shapes, ...copies]).map((entry) => entry.ids.sort())).toEqual([["a", "b", "c"], ids]);
    // One body copied alone has nothing left to pin with.
    expect(cloneWorkplaneShapeTreeWithFreshIds(shapes[0]!, "copy").pinnedSelections).toBeUndefined();
  });
});

describe("custom shapes and the history copy bodies together (round 29, finding 2)", () => {
  it("keeps a lid inserted from a saved design its box's", () => {
    const { shapes } = placeInsertedDesign({ shapes: [box("box-a"), box("lid-a", { lidFor: { body: "box-a", options: {} } })] }, []);
    expect(shapes[1]!.lidFor!.body).toBe(shapes[0]!.id);
  });

  it("keeps a rib brought back from the history with its part that part's", () => {
    const state = [box("part-a"), box("rib-a", { supportRibFor: "part-a" })];
    const [part, rib] = broughtBackShapes(state, ["part-a", "rib-a"]);
    expect(rib!.supportRibFor).toBe(localIdBase(part!.id));
  });
});

describe("what a fillet remembers of a copied group (round 29, finding 3)", () => {
  it("gives the parts it remembers fresh ids, the same as the copy's parts", () => {
    const partId = derivedLocalId("part-1", "group-child");
    const part = box(partId);
    const group = box("group-1", {
      kind: "mesh",
      groupedShapes: [part],
      edgeTreatmentHistory: [{ id: "fillet-1", createdAt: 1, feature: { kind: "fillet" } as never, before: box("group-1", { kind: "mesh", groupedShapes: [part] }) }],
    });
    const copy = cloneWorkplaneShapeTreeWithFreshIds(group, "copy");
    const remembered = copy.edgeTreatmentHistory![0]!.before.groupedShapes![0]!;
    expect(localIdBase(remembered.id)).not.toBe("part-1");
    expect(remembered.id).toBe(copy.groupedShapes![0]!.id);
    // Ungrouped from what the copy remembers, the part is not taken into a named selection of the original.
    const ungrouped = box(derivedLocalId(remembered.id, "ungroup"));
    expect(selectionSetIds({ name: "Original", ids: [partId] }, [ungrouped])).toEqual([]);
  });
});

describe("pins on several bodies grouped and ungrouped again (round 29, finding 5)", () => {
  it("keeps showing a pin after its bodies were grouped and ungrouped", () => {
    const pin = { key: selectionPinKey(["a", "b"]), ids: ["a", "b"], axes: ["width" as const, "height" as const] };
    const again = [box(derivedLocalId(derivedLocalId("a", "group-child"), "ungroup"), { pinnedSelections: [pin] }), box(derivedLocalId(derivedLocalId("b", "group-child"), "ungroup"), { pinnedSelections: [pin] })];
    const live = livePinnedSelections(again);
    expect(live).toHaveLength(1);
    expect(live[0]!.ids.sort()).toEqual(again.map((shape) => shape.id).sort());
    expect(selectionPinnedAxes(again, again.map((shape) => shape.id))).toEqual(["width", "height"]);
  });

  it("lets a size of such a pin go on both bodies", () => {
    const pin = { key: selectionPinKey(["a", "b"]), ids: ["a", "b"], axes: ["width" as const, "height" as const] };
    const again = [box(derivedLocalId("a", "ungroup"), { pinnedSelections: [pin] }), box(derivedLocalId("b", "ungroup"), { pinnedSelections: [pin] })];
    const changes = toggleSelectionPinChanges(again, again.map((shape) => shape.id), "width");
    expect(changes.map((change) => change.id).sort()).toEqual(again.map((shape) => shape.id).sort());
    for (const change of changes) {
      expect(change.patch.pinnedSelections).toEqual([{ key: pin.key, ids: again.map((shape) => shape.id).sort(), axes: ["height"] }]);
    }
  });

  it("does not take a hole a tool put into a body for the body", () => {
    const pin = { key: selectionPinKey(["a", "b"]), ids: ["a", "b"], axes: ["width" as const] };
    const shapes = [box("a", { pinnedSelections: [pin] }), box(derivedLocalId("b", "bore"), { pinnedSelections: [pin] })];
    expect(livePinnedSelections(shapes)).toEqual([]);
  });
});
