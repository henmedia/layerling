// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { remadeLidLooseParts, remadeLidLoosePartIds, remadeLidTurns } from "@/components/LayerlingEditor";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { boundsForShapes } from "@/lib/editorMeshCore";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { lidBodyUp, lidGroupColours, lidGroupFlattened, lidGroupOwnParts, lidGroupWithBoxMetadata, lidPartsTurned, lidPlaceAgain, lidsAllOnTop, lidsOf } from "@/lib/lidGroup";
import { createLocalId, localIdBase } from "@/lib/localIds";
import { normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const part = (id: string, x: number, z: number, height: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x, z, elevation: 0, width: 40, depth: 30, height, ...extra });

/** Where Make lid lays the lid of a 20 high box at `box`: on it, turned over, or beside it as it prints; its pin beside it. */
const laid = (box: WorkplaneShape, options: LidOptions) => ({
  lid: options.placeOnBox ? part("new-lid", box.x, box.z, 6, { elevation: 16, rotationX: 180 }) : part("new-lid", box.x + 50, box.z, 6),
  pin: part("box-hinge-pin-new", box.x + 50, box.z + 25, 2),
});

/** The lid `old` of `box` made again by the editor's own code, with `change` as its new settings or its old ones. */
async function remade(box: WorkplaneShape, old: WorkplaneShape, oldPin: WorkplaneShape, change?: Partial<LidOptions>) {
  const next = await remadeList(box, [box, old, oldPin], change ? { change: { lidId: old.id, options: normalizeLidOptions(change) } } : {});
  expect(next).toMatchObject({ remade: 1, failed: null });
  return { lid: next.shapes.find((shape) => shape.id === old.id)!, pin: next.shapes.find((shape) => shape.id === oldPin.id)! };
}

/** The editor's own code run on `list`; with `hinge` the lid puts knuckles on the box, and `refuse` is why a group cannot be built. */
async function remadeList(box: WorkplaneShape, list: WorkplaneShape[], how: Record<string, unknown>, { hinge = false, refuse = "" } = {}) {
  const dismissed: string[] = [];
  const withLidsRemade = editorPiece<(list: WorkplaneShape[], body: WorkplaneShape, how?: unknown) => Promise<{ shapes: WorkplaneShape[]; remade: number; failed: string | null }>>(
    editorSource("const withLidsRemade = useCallback(", "/**\n   * `list` with everything made for `body` made again"),
    () => ({
      shapesRef: { current: list }, projectInfoRef: { current: { projectId: "p" } }, noticeRef: { current: "lid.working" },
      dismissNotice: () => dismissed.push("lid.working"), t: (key: string) => key, bodyLocked: () => false, createLocalId,
      lidGeometryTargets: async (targets: WorkplaneShape[]) => targets,
      makeLid: async (options: LidOptions, [body]: WorkplaneShape[], into: (made: unknown) => void) => {
        const made = laid(body, normalizeLidOptions(options));
        const knuckles = part(createLocalId(`${body.id}-hinge`), body.x, body.z - 17, 6);
        into({ body: hinge ? canonicalizeShape({ ...groupedShape([body, knuckles]), groupOperation: "group" }) : null, lid: { ...made.lid, lidFor: { body: body.id, options, parts: [made.pin.id] } }, loose: [made.pin], onBox: [], message: "" });
        return { ok: true, id: made.lid.id };
      },
      projectShapesFingerprint, boundsForShapes, lidBodyUp, lidPlaceAgain, lidsAllOnTop, lidsOf, lidPartsTurned, normalizeLidOptions, remadeLidLooseParts, remadeLidLoosePartIds, remadeLidTurns,
      lidGroupColours, lidGroupFlattened, lidGroupOwnParts, lidGroupWithBoxMetadata, restoreGroupedChildren, localizedThrownError: (error: Error) => error.message,
      buildGroupedShapeOffThread: async (parts: WorkplaneShape[]) => (refuse ? { group: null, failureNotice: refuse } : { group: groupedShape(parts) }),
      workspaceSettingsRef: { current: { booleanTriangleLimit: 1 } }, geometryAbortRef: { current: null },
      carryPreservedShapeMetadata, canonicalizeShape, shapeWidth, shapeDepth,
    }),
    "withLidsRemade",
  )();
  const next = await withLidsRemade(list, box, how);
  expect(dismissed).toEqual(["lid.working"]);
  return next;
}

const oldLid = (options: Partial<LidOptions>, at: Partial<WorkplaneShape>): WorkplaneShape =>
  ({ ...part("lid", 0, 0, 6, at), lidFor: { body: "box", options: normalizeLidOptions(options), parts: ["box-hinge-pin-old"] } });
const oldPin = part("box-hinge-pin-old", 70, 40, 2);

describe("a lid made again and its place on the box (Discussion #3069)", () => {
  const box = part("box", -40, 20, 20);

  it("sets a lid that lay beside the box on it when that is ticked, and its loose part stays beside", async () => {
    const { lid, pin } = await remade(box, oldLid({}, { x: 90, z: 5, rotation: 90 }), oldPin, { placeOnBox: true });
    expect(lid).toMatchObject({ x: -40, z: 20, elevation: 16, rotationX: 180, rotation: 0 });
    expect(pin).toMatchObject({ x: 10, z: 45, elevation: 0 });
  });

  it("lays it beside the box again, turned to print, when that is unticked", async () => {
    const { lid } = await remade(box, oldLid({ placeOnBox: true }, { x: -40, z: 20, elevation: 16, rotationX: 180 }), oldPin, { placeOnBox: false });
    expect(lid).toMatchObject({ x: 10, z: 20, elevation: 0, rotation: 0 });
    expect(lid.rotationX ?? 0).toBe(0);
  });

  it("sets it on the box as it is now when the box was moved and hollowed again", async () => {
    const { lid } = await remade(box, oldLid({ placeOnBox: true }, { x: 0, z: 0, elevation: 30, rotationX: 180 }), oldPin);
    expect(lid).toMatchObject({ x: -40, z: 20, elevation: 16, rotationX: 180 });
  });

  it("leaves a lid beside the box where it was put and turned, as before", async () => {
    const { lid } = await remade(box, oldLid({}, { x: 90, z: 5, rotation: 90 }), oldPin);
    expect(lid).toMatchObject({ x: 90, z: 5, elevation: 0, rotation: 90 });
  });
});

describe("a lid made again for a box with the person's own parts in its group (Discussion #3087)", () => {
  const bare = part("box", 0, 0, 20);
  const isBox = (child: WorkplaneShape) => localIdBase(child.id) === "case";
  const handle = part("handle", 22, 0, 5, { width: 6, depth: 8, elevation: 6 });
  const grouped = (parts: WorkplaneShape[]) => canonicalizeShape({ ...groupedShape(parts), id: "box", groupOperation: "group", color: "#22aa55", multicolor: false });
  const names = (shape: WorkplaneShape) => shape.groupedShapes!.map((child) => (localIdBase(child.id) === "handle" ? "handle" : /-hinge-/.test(child.id) ? "hinge" : "box"));
  const run = (from: WorkplaneShape, options: { hinge?: boolean; refuse?: string }) => remadeList(bare, [bare, oldLid({}, { x: 90 }), oldPin], { from, isBox }, options);
  const hinged = () => grouped([part("case", 0, 0, 20), part(createLocalId("case-hinge"), 0, -17, 6), handle]);
  const plain = () => grouped([part("case", 0, 0, 20), handle]);

  it("keeps them, once each and side by side with the box, whatever the lid was and is", async () => {
    for (const [from, hinge, expected] of [
      [hinged(), true, ["box", "hinge", "handle"]], [hinged(), false, ["box", "handle"]],
      [plain(), false, ["box", "handle"]], [plain(), true, ["box", "handle", "hinge"]],
    ] as const) {
      const next = await run(from, { hinge });
      const body = next.shapes.find((shape) => shape.id === "box")!;
      expect(next).toMatchObject({ remade: 1, failed: null });
      expect(names(body)).toEqual(expected);
      expect(body).toMatchObject({ color: "#22aa55", multicolor: false });
      const kept = restoreGroupedChildren(body)[names(body).indexOf("handle")];
      expect(kept).toMatchObject({ x: expect.closeTo(22, 3), z: expect.closeTo(0, 3), elevation: expect.closeTo(6, 3) });
    }
  });

  it("puts nothing in where there is nothing of the person's own", async () => {
    const next = await run(grouped([part("case", 0, 0, 20), part(createLocalId("case-hinge"), 0, -17, 6)]), { hinge: true });
    expect(names(next.shapes.find((shape) => shape.id === "box")!)).toEqual(["box", "hinge"]);
  });

  it("says why, and makes nothing, where they cannot be grouped again", async () => {
    for (const from of [hinged(), plain()]) {
      expect(await run(from, { hinge: true, refuse: "too many triangles" })).toMatchObject({ remade: 0, failed: "too many triangles", last: null });
    }
  });
});
