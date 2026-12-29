// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { remadeLidLooseParts, remadeLidLoosePartIds, remadeLidTurns } from "@/components/LayerlingEditor";
import { buildGroupedShapeFromSelection, groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { boundsForShapes } from "@/lib/editorMeshCore";
import {
  lidBodyUp,
  lidGroupBody,
  lidGroupBodyResized,
  lidGroupBoxChanged,
  lidGroupColours,
  lidGroupFlattened,
  lidGroupOnlyBox,
  lidGroupOwnParts,
  lidGroupPart,
  lidGroupWithBoxMetadata,
  lidPartsTurned,
  lidPlaceAgain,
  lidsAllOnTop,
  lidsOf,
} from "@/lib/lidGroup";
import { isBrickHingeId, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { createLocalId, localIdBase } from "@/lib/localIds";
import { sceneShape } from "@/lib/shapeCatalog";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds, resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const part = (id: string, x: number, z: number, height: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x, z, elevation: 0, width: 40, depth: 30, height, ...extra });

const isBox = (child: WorkplaneShape) => !lidGroupPart(child) && localIdBase(child.id) !== "handle";

async function runWithLidsRemade(
  bare: WorkplaneShape,
  list: WorkplaneShape[],
  how: Record<string, unknown>,
  extraScope: Record<string, unknown> = {},
  { hinge = true } = {},
) {
  const withLidsRemade = editorPiece<(list: WorkplaneShape[], body: WorkplaneShape, how?: unknown) => Promise<{ shapes: WorkplaneShape[]; remade: number; failed: string | null }>>(
    editorSource("const withLidsRemade = useCallback(", "/**\n   * `list` with everything made for `body` made again"),
    () => ({
      shapesRef: { current: list },
      projectInfoRef: { current: { projectId: "p" } },
      noticeRef: { current: "" },
      dismissNotice: () => {},
      t: (key: string) => key,
      bodyLocked: () => false,
      createLocalId,
      lidGeometryTargets: async (targets: WorkplaneShape[]) => targets,
      makeLid: async (options: LidOptions, [body]: WorkplaneShape[], into: (made: unknown) => void) => {
        const lid = part("new-lid", body.x + 60, body.z, 6);
        const pin = part("box-hinge-pin-new", body.x + 60, body.z + 25, 2);
        const knuckles = part(createLocalId(`${body.id}-hinge`), body.x, body.z - 17, 6, { width: 39, depth: 6, elevation: 14, color: body.color });
        const groupMade = hinge ? (await buildGroupedShapeFromSelection([body, knuckles], 250000)).group : null;
        into({
          body: groupMade ? canonicalizeShape(lidGroupWithBoxMetadata(body, { ...groupMade, groupOperation: "group", name: body.name })) : null,
          lid: { ...lid, lidFor: { body: body.id, options, parts: [pin.id] } },
          loose: [pin],
          onBox: [],
          message: "",
        });
        return { ok: true, id: lid.id };
      },
      projectShapesFingerprint,
      boundsForShapes,
      lidBodyUp,
      lidPlaceAgain,
      lidsAllOnTop,
      lidsOf,
      lidPartsTurned,
      normalizeLidOptions,
      remadeLidLooseParts,
      remadeLidLoosePartIds,
      remadeLidTurns,
      lidGroupColours,
      lidGroupFlattened,
      lidGroupOwnParts,
      lidGroupWithBoxMetadata,
      restoreGroupedChildren,
      localizedThrownError: (error: Error) => error.message,
      buildGroupedShapeOffThread: async (parts: WorkplaneShape[]) => buildGroupedShapeFromSelection(parts, 250000),
      workspaceSettingsRef: { current: { booleanTriangleLimit: 250000 } },
      geometryAbortRef: { current: null },
      carryPreservedShapeMetadata,
      canonicalizeShape,
      shapeWidth,
      shapeDepth,
      ...extraScope,
    }),
    "withLidsRemade",
  )();
  return withLidsRemade(list, bare, how);
}

describe("Audit gp39-06: own parts in a lid's group (Discussion #3087)", () => {
  it("keeps the box when adding a hinge to a multicolor group of box + own part across repeated remakes", async () => {
    const box = part("case", 0, 0, 20, { color: "#cc0000" });
    const handle = part("handle", 23, 0, 6, { width: 6, depth: 10, elevation: 7, color: "#0000ff" });
    let current = canonicalizeShape({ ...groupedShape([handle, box])!, id: "box", groupOperation: "group", color: "#0000ff", multicolor: true });
    let lid: WorkplaneShape = { ...part("lid", 80, 0, 6), lidFor: { body: "box", options: normalizeLidOptions({}), parts: ["pin1"] } };
    let pin = part("pin1", 80, 25, 2);

    for (const hinge of [true, true, false, true]) {
      const bare = lidGroupBody(current, isBox);
      expect(bare).not.toBeNull();
      const next = await runWithLidsRemade(bare!, [bare!, lid, pin], { from: current, isBox }, {}, { hinge });
      expect(next).toMatchObject({ remade: 1, failed: null });
      current = next.shapes.find((shape) => shape.id === "box")!;
      lid = next.shapes.find((shape) => shape.id === "lid")!;
      pin = next.shapes.find((shape) => shape.id === "pin1")!;
      const restored = restoreGroupedChildren(current);
      expect(restored).toHaveLength(hinge ? 3 : 2);
      expect(restored.find(isBox)).toMatchObject({ color: "#cc0000", width: expect.closeTo(40, 3), height: expect.closeTo(20, 3) });
      const keptHandle = restored.find((child) => localIdBase(child.id) === "handle");
      expect(keptHandle).toMatchObject({ x: expect.closeTo(23, 3), elevation: expect.closeTo(7, 3), color: "#0000ff" });
      expect(current).toMatchObject({ color: "#0000ff", multicolor: true });
      expect(restored.filter(lidGroupPart)).toHaveLength(hinge ? 1 : 0);
    }
  });

  it("recognizes cloned lid parts and brick hinges after copy, paste, insert or restore", () => {
    const box = part("case", 0, 0, 20, { color: "#cc0000" });
    const hinge = part(createLocalId("case-hinge"), 0, -17, 6, { width: 39, depth: 6, elevation: 14 });
    const magnet = part(createLocalId("case-magnet"), 15, 10, 4, { width: 6, depth: 6, hole: true });
    const latchLabel = part(createLocalId(`${createLocalId("case-latch-tubes")}-label-0`), 0, 15, 2, { width: 10, depth: 4 });
    const brickHinge = part(createLocalId("brick-hinge"), 23, 0, 6, { width: 6, depth: 10 });
    const handle = part("handle", 23, 0, 6, { width: 6, depth: 10 });

    const orig = canonicalizeShape({ ...groupedShape([box, hinge, magnet, latchLabel, handle])!, id: "box", groupOperation: "group" });
    const origOnly = canonicalizeShape({ ...groupedShape([box, hinge])!, id: "box2", groupOperation: "group" });
    const origLid: WorkplaneShape = { ...part("lid", 80, 0, 6), lidFor: { body: "box", options: normalizeLidOptions({ hinge: true }), parts: ["pin1"] } };
    const origPin = part("pin1", 80, 25, 2);

    const [copied, copiedOnly, copiedBrick] = cloneWorkplaneShapesWithFreshIds([orig, origOnly, brickHinge], "copy");
    const [pasted] = cloneWorkplaneShapesWithFreshIds([copied], "paste");

    for (const candidate of [copied, pasted]) {
      const own = lidGroupOwnParts(candidate, (child) => localIdBase(child.id).startsWith("case") && !lidGroupPart(child));
      expect(own.lidParts).toBe(true);
      expect(own.parts.map((child) => child.name)).toEqual(["handle"]);
    }
    expect(lidGroupOnlyBox(copiedOnly)).not.toBeNull();
    expect(isBrickHingeId(copiedBrick.id)).toBe(true);
    expect(lidGroupPart(copiedBrick)).toBe(false);
    // Editing the box in an opened copied group still detects box changes.
    const opened = restoreGroupedChildren(copiedOnly);
    const taller = opened.map((child) => (lidGroupPart(child) ? child : { ...child, height: child.height + 10 }));
    expect(lidGroupBoxChanged(opened, taller)).toBe(true);
    // Keep origLid/origPin used cleanly (verify link rewrite alongside group copy)
    const [cBody, cLid] = cloneWorkplaneShapesWithFreshIds([orig, origLid, origPin], "copy");
    expect(cLid.lidFor?.body).toBe(cBody.id);
  });

  it("preserves outer hidden state on a hidden lid group without permanently hiding its internal box and hinge children", async () => {
    const box = part("case", 0, 0, 20, { color: "#cc0000" });
    const hinge = part(createLocalId("case-hinge"), 0, -17, 6, { width: 39, depth: 6, elevation: 14 });
    const handle = part("handle", 23, 0, 6, { width: 6, depth: 10, elevation: 7, color: "#0000ff" });
    const oldLid: WorkplaneShape = { ...part("lid", 80, 0, 6), lidFor: { body: "box", options: normalizeLidOptions({ hinge: true }), parts: ["pin1"] } };
    const oldPin = part("pin1", 80, 25, 2);

    // 1. Hidden hinged group with own part -> remade with hinge and without hinge
    for (const nextHinge of [true, false]) {
      const hiddenHinged = canonicalizeShape({ ...groupedShape([box, hinge, handle])!, id: "box", groupOperation: "group", color: "#cc0000", hidden: true });
      const bare = lidGroupBody(hiddenHinged, isBox)!;
      expect(bare.hidden).toBe(true);
      const next = await runWithLidsRemade(bare, [bare, oldLid, oldPin], { from: hiddenHinged, isBox }, {}, { hinge: nextHinge });
      expect(next).toMatchObject({ remade: 1, failed: null });
      const body = next.shapes.find((shape) => shape.id === "box")!;
      expect(body.hidden).toBe(true);
      expect(body.groupedShapes?.every((child) => !child.hidden)).toBe(true);
    }

    // 2. Hidden plain group [box, handle] -> adding a hinge keeps outer hidden: true and children visible
    const hiddenPlain = canonicalizeShape({ ...groupedShape([box, handle])!, id: "box", groupOperation: "group", color: "#cc0000", hidden: true });
    const barePlain = lidGroupBody(hiddenPlain, isBox)!;
    const added = await runWithLidsRemade(barePlain, [barePlain, oldLid, oldPin], { from: hiddenPlain, isBox }, {}, { hinge: true });
    const addedBody = added.shapes.find((shape) => shape.id === "box")!;
    expect(addedBody.hidden).toBe(true);
    expect(addedBody.groupedShapes?.every((child) => !child.hidden)).toBe(true);

    // 3. Visible group with an individually hidden own part keeps that child hidden
    const visibleWithHiddenHandle = canonicalizeShape({
      ...groupedShape([box, hinge, { ...handle, hidden: true }])!,
      id: "box",
      groupOperation: "group",
      color: "#cc0000",
    });
    const bareVis = lidGroupBody(visibleWithHiddenHandle, isBox)!;
    const keptVis = await runWithLidsRemade(bareVis, [bareVis, oldLid, oldPin], { from: visibleWithHiddenHandle, isBox }, {}, { hinge: true });
    const visBody = keptVis.shapes.find((shape) => shape.id === "box")!;
    expect(visBody.hidden).toBeFalsy();
    expect(visBody.groupedShapes?.find((child) => localIdBase(child.id) === "handle")?.hidden).toBe(true);
    expect(visBody.groupedShapes?.filter((child) => localIdBase(child.id) !== "handle").every((child) => !child.hidden)).toBe(true);

    // 4. Stretched hidden group preserves hidden on resized bare box
    const stretchedHidden = canonicalizeShape({
      ...groupedShape([box, hinge, handle])!,
      id: "box",
      groupOperation: "group",
      hidden: true,
      width: shapeWidth(groupedShape([box, hinge, handle])!) + 10,
      size: resizedShapeSize(shapeWidth(groupedShape([box, hinge, handle])!) + 10, shapeDepth(groupedShape([box, hinge, handle])!)),
    });
    expect(lidGroupBodyResized(stretchedHidden, isBox)?.hidden).toBe(true);
  });

  it("reads a very long id of repeated words at once", () => {
    const started = performance.now();
    expect(lidGroupPart({ id: `box-hinge-a-b-c${"-copy".repeat(400)}!` })).toBe(false);
    expect(isBrickHingeId(`brick-hinge-a-b-c${"-copy".repeat(400)}!`)).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
  });
});
