import { describe, expect, it } from "vitest";
import { groupedShape } from "@/lib/editorBooleans";
import {
  lidBodyUp,
  lidChangePlan,
  lidGroupForHollow,
  lidOnOtherEndOnly,
  lidOnTop,
  lidOwner,
  lidOwnerMatch,
  lidToChange,
  lidsAllOnTop,
} from "@/lib/lidGroup";
import { createLocalId, derivedLocalId } from "@/lib/localIds";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3205: a lid must still find its box after the box was grouped with holes or other parts,
 * or ungrouped again, as long as the match is unambiguous.
 */

const box = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  sceneShape({ id, name: id, kind: "box", color: "#c00", x: 0, z: 0, elevation: 0, width: 60, depth: 40, height: 30, ...extra });

const hollowedBox = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => {
  const base = box(id, extra);
  const width = base.width ?? 60;
  const depth = base.depth ?? 40;
  const height = base.height;
  const feature = { kind: "shell" as const, amount: 3, edgeCount: 0, openings: "top" as const };
  return {
    ...base,
    kind: "mesh",
    importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangleCount: 1 },
    edgeTreatments: [feature],
    edgeTreatmentHistory: [{
      id: `${id}-h`,
      createdAt: 1,
      feature,
      before: base,
      appliedFrame: {
        x: base.x, z: base.z, elevation: base.elevation ?? 0, width, depth, height,
        rotation: base.rotation ?? 0, rotationX: base.rotationX ?? 0, rotationZ: base.rotationZ ?? 0,
        mirrorX: Boolean(base.mirrorX), mirrorY: Boolean(base.mirrorY), mirrorZ: Boolean(base.mirrorZ),
      },
    }],
  };
};

const group = (id: string, parts: WorkplaneShape[], extra: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  canonicalizeShape({ ...groupedShape(parts)!, id, name: id, groupOperation: "group", ...extra });

const lidFor = (bodyId: string, id = "lid-1", up: [number, number, number] = [0, 1, 0]): WorkplaneShape => ({
  ...box(id, { x: 90, height: 4 }),
  lidFor: { body: bodyId, options: { type: "slide", slideSide: "back" }, up },
});

describe("resolving a lid's owner across grouping and ungrouping (Discussion #3205)", () => {
  it("finds the owner by exact id and exact id wins over any renamed match", () => {
    const original = hollowedBox("box-a");
    const renamed = hollowedBox(derivedLocalId("box-a", "ungroup"), { x: 100 });
    const lid = lidFor("box-a");
    expect(lidOnTop([original, renamed, lid], original)?.id).toBe("lid-1");
    expect(lidOnTop([original, renamed, lid], renamed)).toBeUndefined();
    expect(lidsAllOnTop([original, renamed, lid], original)).toBe(true);
    expect(lidsAllOnTop([original, renamed, lid], renamed)).toBe(false);
  });

  it("finds a box renamed once (ungrouped) and twice (grouped and ungrouped again)", () => {
    const originalId = "grouped-manifold-cut-11111111-1111-1111-1111-111111111111";
    const onceId = derivedLocalId(originalId, "ungroup");
    const twiceId = derivedLocalId(derivedLocalId(onceId, "group-child"), "ungroup");
    const lid = lidFor(originalId);

    const once = group(onceId, [hollowedBox("box-1"), box(createLocalId("box-1-slide-grooves"), { hole: true, height: 4, elevation: 25 })]);
    expect(lidOnTop([once, lid], once)?.id).toBe("lid-1");
    expect(lidsAllOnTop([once, lid], once)).toBe(true);
    expect(lidToChange([once, lid], once)?.lid.id).toBe("lid-1");

    const twice = group(twiceId, [hollowedBox("box-1"), box(createLocalId("box-1-slide-grooves"), { hole: true, height: 4, elevation: 25 })]);
    expect(lidOnTop([twice, lid], twice)?.id).toBe("lid-1");
    expect(lidsAllOnTop([twice, lid], twice)).toBe(true);
    expect(lidToChange([twice, lid], twice)?.lid.id).toBe("lid-1");
  });

  it("finds a box nested one and two groups deep", () => {
    const innerId = "grouped-manifold-cut-22222222-2222-2222-2222-222222222222";
    const lid = lidFor(innerId);
    const inner = group(innerId, [hollowedBox("box-2"), box(createLocalId("box-2-slide-grooves"), { hole: true, height: 4, elevation: 25 })]);
    const hole1 = box("hole-1", { width: 8, depth: 8, height: 10, elevation: -2, hole: true });
    const hole2 = box("hole-2", { x: 15, width: 8, depth: 8, height: 10, elevation: -2, hole: true });

    const level1 = group("outer-1", [inner, hole1]);
    expect(lidOnTop([level1, lid], level1)?.id).toBe("lid-1");
    expect(lidsAllOnTop([level1, lid], level1)).toBe(true);
    expect(lidToChange([level1, lid], level1)?.lid.id).toBe("lid-1");

    const level2 = group("outer-2", [level1, hole2]);
    expect(lidOnTop([level2, lid], level2)?.id).toBe("lid-1");
    expect(lidsAllOnTop([level2, lid], level2)).toBe(true);
    expect(lidToChange([level2, lid], level2)?.lid.id).toBe("lid-1");
  });

  it("returns no owner when two candidates share the base (ambiguous)", () => {
    const baseId = "box-split";
    const lid = lidFor(baseId);
    const a = hollowedBox(derivedLocalId(baseId, "ungroup"), { x: -40 });
    const b = hollowedBox(derivedLocalId(baseId, "ungroup"), { x: 40 });
    expect(lidOnTop([a, b, lid], a)).toBeUndefined();
    expect(lidOnTop([a, b, lid], b)).toBeUndefined();
    expect(lidsAllOnTop([a, b, lid], a)).toBe(false);
    expect(lidsAllOnTop([a, b, lid], b)).toBe(false);

    // Two candidates grouped together inside one outer group are still ambiguous.
    const both = group("both", [a, b]);
    expect(lidOnTop([both, lid], both)).toBeUndefined();
    expect(lidsAllOnTop([both, lid], both)).toBe(false);
  });

  it("keeps a copy beside the original tied only to its own box", () => {
    const inner = group("orig-group", [hollowedBox("orig-box"), box(createLocalId("orig-box-slide-grooves"), { hole: true, height: 4, elevation: 25 })]);
    const hole = box("hole-c", { width: 8, depth: 8, height: 10, elevation: -2, hole: true });
    const outer = group("orig-outer", [inner, hole]);
    const origLid = lidFor("orig-group", "orig-lid");

    const [outerCopy, lidCopy] = cloneWorkplaneShapesWithFreshIds([outer, origLid], "copy");
    const scene = [outer, origLid, { ...outerCopy, x: 150 }, { ...lidCopy, x: 240 }];

    expect(lidOnTop(scene, outer)?.id).toBe("orig-lid");
    expect(lidOnTop(scene, scene[2])?.id).toBe(lidCopy.id);
    // Neither lid ever binds to the stranger's box.
    expect(lidOnTop([outer, scene[3]], outer)).toBeUndefined();
    expect(lidOnTop([scene[2], origLid], scene[2])).toBeUndefined();
  });

  it("returns no owner for a lid that names a missing body", () => {
    const stranger = hollowedBox("stranger-box");
    const orphan = lidFor("gone-box", "orphan-lid");
    expect(lidOnTop([stranger, orphan], stranger)).toBeUndefined();
    expect(lidsAllOnTop([stranger, orphan], stranger)).toBe(false);
    expect(lidOnOtherEndOnly([stranger, orphan], stranger)).toBe(false);
  });

  it("evaluates which end is up against the nested box in its own frame, not the outer group", () => {
    // Plain plug lid made on a box turned with rotationX = 90, then grouped with a hole into an upright outer group.
    const turnedBox = hollowedBox("turned-box", { rotationX: 90 });
    const lid = lidFor("turned-box", "turned-lid", lidBodyUp(turnedBox));
    const hole = box("hole-t", { width: 8, depth: 8, height: 10, elevation: -2, hole: true });
    const outer = group("outer-turned", [turnedBox, hole]);

    expect(outer.rotationX ?? 0).toBe(0);
    expect(lidOnTop([outer, lid], outer)?.id).toBe("turned-lid");
    expect(lidsAllOnTop([outer, lid], outer)).toBe(true);
    expect(lidOnOtherEndOnly([outer, lid], outer)).toBe(false);

    // Turning the outer group upside down makes the lid sit on the other end.
    const flipped = canonicalizeShape({ ...outer, rotationX: 180 });
    expect(lidOnTop([flipped, lid], flipped)).toBeUndefined();
    expect(lidsAllOnTop([flipped, lid], flipped)).toBe(false);
    expect(lidOnOtherEndOnly([flipped, lid], flipped)).toBe(true);
    expect(lidToChange([flipped, lid], flipped)).toBeNull();
  });

  it("exposes direct lidOwner / lidOwnerMatch lookups and refuses unsafe nested groups", () => {
    const innerId = "grouped-manifold-cut-33333333-3333-3333-3333-333333333333";
    const lid = lidFor(innerId);
    const inner = group(innerId, [hollowedBox("box-3"), box(createLocalId("box-3-slide-grooves"), { hole: true, height: 4, elevation: 25 })]);
    const hole = box("hole-3", { width: 8, depth: 8, height: 10, elevation: -2, hole: true });

    // Special groups (bundle, intersection, hull, blend, loft) are never taken apart: refused with lid.error.nestedGroup.
    for (const op of ["bundle", "intersection", "hull", "blend", "loft"] as const) {
      const special = group(`outer-${op}`, [inner, hole], { groupOperation: op });
      expect(lidOwner([special, lid], lid)?.id).toBe(special.id);
      expect(lidOwnerMatch([special, lid], lid)?.path).toEqual([0]);
      expect(lidChangePlan([special, lid], special)).toEqual({ refused: true, errorKey: "lid.error.nestedGroup" });
      expect(lidGroupForHollow([special, lid], special)).toBeNull();
    }

    // Inner non-lid hole overlapping an outer solid (bushing in bore): refused so flattening never cuts the outer solid.
    const innerHole = box("inner-bore", { x: 25, width: 10, depth: 10, height: 10, elevation: 10, hole: true });
    const innerWithHole = group(innerId, [hollowedBox("box-3"), box(createLocalId("box-3-slide-grooves"), { hole: true, height: 4, elevation: 25 }), innerHole]);
    const bushing = box("bushing", { x: 25, width: 6, depth: 6, height: 10, elevation: 10 });
    const withBushing = group("outer-bushing", [innerWithHole, bushing]);
    expect(lidChangePlan([withBushing, lid], withBushing)).toEqual({ refused: true, errorKey: "lid.error.nestedGroup" });
    expect(lidGroupForHollow([withBushing, lid], withBushing)).toBeNull();

    // Inner non-lid hole completely disjoint from an outer solid (handle on opposite side): safe to flatten!
    const farHandle = box("far-handle", { x: -35, width: 6, depth: 10, height: 8, elevation: 10 });
    const withFarHandle = group("outer-handle", [innerWithHole, farHandle]);
    const farPlan = lidChangePlan([withFarHandle, lid], withFarHandle);
    expect(farPlan && !("refused" in farPlan)).toBe(true);
    expect(lidGroupForHollow([withFarHandle, lid], withFarHandle)?.box.id).toBe(withFarHandle.id);

    // Two boxes in one group that each have a lid: refused, never guesses.
    const innerA = group("group-a", [hollowedBox("box-a1"), box(createLocalId("box-a1-slide-grooves"), { hole: true, height: 4, elevation: 25 })]);
    const innerB = group("group-b", [hollowedBox("box-b1", { x: 100 }), box(createLocalId("box-b1-slide-grooves"), { x: 100, hole: true, height: 4, elevation: 25 })]);
    const lidA = lidFor("group-a", "lid-a");
    const lidB = lidFor("group-b", "lid-b");
    const pair = group("pair-group", [innerA, innerB]);
    expect(lidOnTop([pair, lidA, lidB], pair)).toBeUndefined();
    expect(lidsAllOnTop([pair, lidA, lidB], pair)).toBe(false);
    expect(lidChangePlan([pair, lidA, lidB], pair)).toEqual({ refused: true, errorKey: "lid.error.nestedGroup" });
    expect(lidGroupForHollow([pair, lidA, lidB], pair)).toBeNull();
  });
});
