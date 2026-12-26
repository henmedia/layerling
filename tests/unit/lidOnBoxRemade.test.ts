// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { remadeLidLooseParts, remadeLidLoosePartIds, remadeLidTurns } from "@/components/LayerlingEditor";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { boundsForShapes } from "@/lib/editorMeshCore";
import { lidPartsTurned, lidPlaceAgain, lidsAllOnTop } from "@/lib/lidGroup";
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
  const list = [box, old, oldPin];
  const withLidsRemade = editorPiece<(list: WorkplaneShape[], body: WorkplaneShape, how?: unknown) => Promise<{ shapes: WorkplaneShape[]; remade: number; failed: string | null }>>(
    editorSource("const withLidsRemade = useCallback(", "/**\n   * `list` with everything made for `body` made again"),
    () => ({
      shapesRef: { current: list }, projectInfoRef: { current: { projectId: "p" } }, noticeRef: { current: null },
      dismissNotice: () => undefined, t: (key: string) => key, bodyLocked: () => false, createLocalId: (id: string) => `${id}-new`,
      lidGeometryTargets: async (targets: WorkplaneShape[]) => targets,
      makeLid: async (options: LidOptions, [body]: WorkplaneShape[], into: (made: unknown) => void) => {
        const made = laid(body, normalizeLidOptions(options));
        into({ body: null, lid: { ...made.lid, lidFor: { body: body.id, options, parts: [made.pin.id] } }, loose: [made.pin], onBox: [], message: "" });
        return { ok: true, id: made.lid.id };
      },
      projectShapesFingerprint, boundsForShapes, lidPlaceAgain, lidsAllOnTop, lidPartsTurned, normalizeLidOptions, remadeLidLooseParts, remadeLidLoosePartIds, remadeLidTurns,
      carryPreservedShapeMetadata, canonicalizeShape, shapeWidth, shapeDepth,
    }),
    "withLidsRemade",
  )();
  const next = await withLidsRemade(list, box, change ? { change: { lidId: old.id, options: normalizeLidOptions(change) } } : {});
  expect(next).toMatchObject({ remade: 1, failed: null });
  return { lid: next.shapes.find((shape) => shape.id === old.id)!, pin: next.shapes.find((shape) => shape.id === oldPin.id)! };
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
