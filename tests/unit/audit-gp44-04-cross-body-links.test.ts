import { describe, expect, it } from "vitest";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { withPartsFollowing } from "@/lib/followingParts";
import { isRenamedOwner, localIdBase } from "@/lib/localIds";
import { notesAfterShapeChange } from "@/lib/noteAnchoring";
import { newProfileBarFill } from "@/lib/profileBarFill";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds, relinkCrossBodyLinks, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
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
  });
}

describe("audit gp44-04: cross-body links across copy, paste, group, stretch, ungroup, and clone", () => {
  it("preserves every linked pair through copy -> paste -> group -> stretch -> ungroup -> duplicate", () => {
    const owner = makeBox("owner-1", { x: -25, z: 0 });
    const lidPart = makeBox("owner-1-hinge-pin-def456", { x: 35, z: 0 });
    const lid = makeBox("owner-1-lid-abc123", {
      x: 20,
      z: 0,
      lidFor: { body: owner.id, options: { style: "cap" }, parts: [lidPart.id] },
    });
    const insert = makeBox("owner-1-insert-ghi789", { x: 50, z: 0, insertFor: { body: owner.id } });
    const rib = makeBox("support-rib-111", { x: -25, z: 12, supportRibFor: localIdBase(owner.id) });
    const vasePart = makeBox("vase-part-111", { x: 0, z: 25, vasePartOf: owner.id });
    const surfFill = makeBox("surf-fill-111", { x: 0, z: -25, surfaceFillOf: owner.id });
    const gfKey = makeBox("gf-key-111", { x: 10, z: 25, gridfinityKeyOf: owner.id });
    const gfClip = makeBox("gf-clip-111", { x: 15, z: 25, gridfinityClipOf: owner.id });
    const gfLabel = makeBox("gf-label-111", {
      x: 20,
      z: 25,
      gridfinityLabelOf: owner.id,
      gridfinityLabelShelf: "front" as never,
    });
    const mold = makeBox("owner-1-mold-half1-aaa", {
      x: -40,
      z: 25,
      moldOf: { master: owner.id, group: "owner-1-mold-grp", settings: {} },
    });
    const bar = canonicalizeShape({
      id: "pbar-1",
      kind: "profileBar",
      name: "Bar",
      color: "#888888",
      size: 20,
      width: 20,
      depth: 60,
      height: 20,
      x: 70,
      z: 0,
      elevation: 0,
      rotation: 0,
      profileBarType: "slotted",
    });
    const fill = newProfileBarFill(bar, 0.2, "Filler", [], "solid")!;
    const snap = newProfileBarFill(bar, 0.2, "SnapStrip", [fill], "snap")!;
    const uChannel = canonicalizeShape({
      id: "uchan-1",
      kind: "tube",
      name: "Channel",
      color: "#888888",
      size: 20,
      width: 20,
      depth: 40,
      height: 20,
      x: -70,
      z: 0,
      elevation: 0,
      rotation: 0,
      bentTubeProfile: "uChannel",
    });
    const uChannelLid = canonicalizeShape({
      id: "uchan-lid-1",
      kind: "tube",
      name: "Channel Lid",
      color: "#aaaaaa",
      size: 20,
      width: 20,
      depth: 40,
      height: 6,
      x: -70,
      z: 30,
      elevation: 0,
      rotation: 0,
      bentTubeProfile: "uChannel",
      bentTubeLid: { of: uChannel.id, play: 0.2 },
    });

    const source = [owner, lid, lidPart, insert, rib, vasePart, surfFill, gfKey, gfClip, gfLabel, mold, bar, fill, snap, uChannel, uChannelLid];

    // Copy -> paste into a second design (no existing ids in common).
    const pasted = cloneWorkplaneShapesWithFreshIds(source, "paste", new Set());
    const [pOwner, pLid, pLidPart, pInsert, pRib, pVase, pSurf, pKey, pClip, pLabel, pMold, pBar, pFill, pSnap, pChan, pChanLid] = pasted;
    expect(pLid.lidFor?.body).toBe(pOwner.id);
    expect(pLid.lidFor?.parts).toEqual([pLidPart.id]);
    expect(pInsert.insertFor?.body).toBe(pOwner.id);
    expect(pRib.supportRibFor).toBe(localIdBase(pOwner.id));
    expect(pVase.vasePartOf).toBe(pOwner.id);
    expect(pSurf.surfaceFillOf).toBe(pOwner.id);
    expect(pKey.gridfinityKeyOf).toBe(pOwner.id);
    expect(pClip.gridfinityClipOf).toBe(pOwner.id);
    expect(pLabel.gridfinityLabelOf).toBe(pOwner.id);
    expect(pMold.moldOf?.master).toBe(pOwner.id);
    expect(pFill.profileBarFill?.of).toBe(pBar.id);
    expect(pSnap.profileBarFill?.of).toBe(pBar.id);
    expect(pChanLid.bentTubeLid?.of).toBe(pChan.id);

    // Group -> stretch -> ungroup.
    const grouped = groupedShape(pasted)!;
    expect(grouped).not.toBeNull();
    // Even inside the group, every link already resolves to the grouped child ids.
    const [gOwner, gLid, gLidPart, gInsert, gRib, gVase, gSurf, gKey, gClip, gLabel, gMold, gBar, gFill, gSnap, gChan, gChanLid] = grouped.groupedShapes!;
    expect(gLid.lidFor?.body).toBe(gOwner.id);
    expect(gLid.lidFor?.parts).toEqual([gLidPart.id]);
    expect(gInsert.insertFor?.body).toBe(gOwner.id);
    expect(gRib.supportRibFor).toBe(localIdBase(gOwner.id));
    expect(gVase.vasePartOf).toBe(gOwner.id);
    expect(gSurf.surfaceFillOf).toBe(gOwner.id);
    expect(gKey.gridfinityKeyOf).toBe(gOwner.id);
    expect(gClip.gridfinityClipOf).toBe(gOwner.id);
    expect(gLabel.gridfinityLabelOf).toBe(gOwner.id);
    expect(gMold.moldOf?.master).toBe(gOwner.id);
    expect(gFill.profileBarFill?.of).toBe(gBar.id);
    expect(gSnap.profileBarFill?.of).toBe(gBar.id);
    expect(gChanLid.bentTubeLid?.of).toBe(gChan.id);

    // Duplicating the group itself keeps every link pointing at the copied children (not deleted or pointing at the old group).
    const [dupGroup] = cloneWorkplaneShapesWithFreshIds([grouped], "copy");
    const [dOwner, dLid, dLidPart, dInsert, dRib, dVase, dSurf, dKey, dClip, dLabel, dMold, dBar, dFill, dSnap, dChan, dChanLid] = dupGroup.groupedShapes!;
    expect(dLid.lidFor?.body).toBe(dOwner.id);
    expect(dLid.lidFor?.parts).toEqual([dLidPart.id]);
    expect(dInsert.insertFor?.body).toBe(dOwner.id);
    expect(dRib.supportRibFor).toBe(localIdBase(dOwner.id));
    expect(dVase.vasePartOf).toBe(dOwner.id);
    expect(dSurf.surfaceFillOf).toBe(dOwner.id);
    expect(dKey.gridfinityKeyOf).toBe(dOwner.id);
    expect(dClip.gridfinityClipOf).toBe(dOwner.id);
    expect(dLabel.gridfinityLabelOf).toBe(dOwner.id);
    expect(dLabel.gridfinityLabelOf).not.toBe(gOwner.id);
    expect(dMold.moldOf?.master).toBe(dOwner.id);
    expect(dFill.profileBarFill?.of).toBe(dBar.id);
    expect(dSnap.profileBarFill?.of).toBe(dBar.id);
    expect(dChanLid.bentTubeLid?.of).toBe(dChan.id);

    // Stretch and ungroup.
    const stretched = canonicalizeShape({ ...grouped, width: shapeWidth(grouped) * 1.25 });
    const ungrouped = withPartsFollowing(pasted, restoreGroupedChildren(stretched));
    const [uOwner, uLid, uLidPart, uInsert, uRib, uVase, uSurf, uKey, uClip, uLabel, uMold, uBar, uFill, uSnap, uChan, uChanLid] = ungrouped;
    expect(uLid.lidFor?.body).toBe(uOwner.id);
    expect(uLid.lidFor?.parts).toEqual([uLidPart.id]);
    expect(uInsert.insertFor?.body).toBe(uOwner.id);
    expect(uRib.supportRibFor).toBe(localIdBase(uOwner.id));
    expect(uVase.vasePartOf).toBe(uOwner.id);
    expect(uSurf.surfaceFillOf).toBe(uOwner.id);
    expect(uKey.gridfinityKeyOf).toBe(uOwner.id);
    expect(uClip.gridfinityClipOf).toBe(uOwner.id);
    expect(uLabel.gridfinityLabelOf).toBe(uOwner.id);
    expect(uMold.moldOf?.master).toBe(uOwner.id);
    expect(uFill.profileBarFill?.of).toBe(uBar.id);
    expect(uSnap.profileBarFill?.of).toBe(uBar.id);
    expect(uChanLid.bentTubeLid?.of).toBe(uChan.id);
  });

  it("reconnects top-level followers when their owner was grouped with another body and ungrouped, and handles legacy saved groups", () => {
    const owner = makeBox("box-a", { x: -20 });
    const bystander = makeBox("box-b", { x: 20 });
    const lid = makeBox("lid-a", { x: -20, z: 30, lidFor: { body: owner.id, options: {} } });
    const label = makeBox("label-a", { x: -20, z: -30, gridfinityLabelOf: owner.id });
    const surf = makeBox("surf-a", { x: -20, z: 50, surfaceFillOf: owner.id });

    const group = groupedShape([owner, bystander])!;
    const restored = restoreGroupedChildren(group);
    const sceneAfterUngroup = relinkCrossBodyLinks([lid, label, surf, ...restored]);
    const restoredOwner = sceneAfterUngroup.find((s) => localIdBase(s.id) === "box-a")!;
    expect(sceneAfterUngroup.find((s) => s.id === "lid-a")?.lidFor?.body).toBe(restoredOwner.id);
    expect(sceneAfterUngroup.find((s) => s.id === "label-a")?.gridfinityLabelOf).toBe(restoredOwner.id);
    expect(sceneAfterUngroup.find((s) => s.id === "surf-a")?.surfaceFillOf).toBe(restoredOwner.id);

    // Legacy pre-fix saved group whose child links still hold pre-group ids: copying the group still resolves them.
    const legacyGroup = makeBox("legacy-grp", {
      groupedShapes: [
        makeBox("box-leg-group-child-1111"),
        makeBox("ins-leg-group-child-2222", { insertFor: { body: "box-leg" } }),
        makeBox("vase-leg-group-child-3333", { vasePartOf: "box-leg" }),
        makeBox("mold-leg-group-child-4444", { moldOf: { master: "box-leg", group: "box-leg-mold", settings: {} } }),
      ],
    });
    const [clonedLegacy] = cloneWorkplaneShapesWithFreshIds([legacyGroup], "copy");
    const [clBox, clIns, clVase, clMold] = clonedLegacy.groupedShapes!;
    expect(clIns.insertFor?.body).toBe(clBox.id);
    expect(clVase.vasePartOf).toBe(clBox.id);
    expect(clMold.moldOf?.master).toBe(clBox.id);
  });

  it("never mistakes a mold or shell insert derived from an ungrouped body for its owner in isRenamedOwner or clone", () => {
    const ugBoxId = "box-1-ungroup-aaaa1111";
    const moldId = `${ugBoxId}-mold-half1-bbbb2222`;
    const insertId = `${ugBoxId}-insert-cccc3333`;
    const drawLatchId = `${ugBoxId}-latch-draw-bar-dddd4444`;
    expect(isRenamedOwner(ugBoxId, ugBoxId)).toBe(true);
    expect(isRenamedOwner(moldId, ugBoxId)).toBe(false);
    expect(isRenamedOwner(insertId, ugBoxId)).toBe(false);
    expect(isRenamedOwner(drawLatchId, ugBoxId)).toBe(false);

    // Even when insert and mold appear before the box in the cloned list, lid/rib links resolve to the box.
    const insert = makeBox(insertId, { insertFor: { body: ugBoxId } });
    const mold = makeBox(moldId, { moldOf: { master: ugBoxId, group: `${ugBoxId}-mold`, settings: {} } });
    const box = makeBox(ugBoxId);
    const lid = makeBox("lid-99", { lidFor: { body: ugBoxId, options: {} } });
    const rib = makeBox("rib-99", { supportRibFor: localIdBase(ugBoxId) });
    const [cInsert, cMold, cBox, cLid, cRib] = cloneWorkplaneShapesWithFreshIds([insert, mold, box, lid, rib], "paste");
    expect(cLid.lidFor?.body).toBe(cBox.id);
    expect(cInsert.insertFor?.body).toBe(cBox.id);
    expect(cMold.moldOf?.master).toBe(cBox.id);
    expect(cRib.supportRibFor).toBe(localIdBase(cBox.id));
  });

  it("keeps pinned notes anchored through group and ungroup", () => {
    const a = makeBox("note-a", { x: -20, z: 0, elevation: 0 });
    const b = makeBox("note-b", { x: 25, z: 0, elevation: 0 });
    const notes: WorkplaneNote[] = [
      { id: "n1", text: "Top of A", x: -20, y: 20, z: 0, anchor: { shapeId: a.id, normalized: [0, 0.5, 0] } },
    ];
    const group = groupedShape([a, b])!;
    const afterGroup = notesAfterShapeChange(notes, [a, b], [group]);
    expect(afterGroup[0].anchor?.shapeId).toBe(group.id);

    const restored = restoreGroupedChildren(group);
    const afterUngroup = notesAfterShapeChange(afterGroup, [group], restored);
    const restoredA = restored.find((s) => localIdBase(s.id) === "note-a")!;
    expect(afterUngroup[0].anchor?.shapeId).toBe(restoredA.id);
  });
});
