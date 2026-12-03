import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection, restoreGroupedChildren } from "@/lib/editorBooleans";
import { groupNeedsThreadRecut, placeRecutGroup, threadRecutGroup, threadRecutParts } from "@/lib/groupThreadRecut";
import { canTakeGroupRotationAsZero, groupPartsForRotationAsZero, groupTakenAsZero } from "@/lib/rotationZero";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Round 18, points 5 and 10a: a hidden group taken as zero or cut again kept its body, generator groups are not
// taken as zero, and a group cut again keeps its settings, its nested tapped holes and the place of every part.
const LIMIT = 250_000;
const box = (id: string, x: number, width: number, extra: Partial<WorkplaneShape> = {}) =>
  ({ id, name: id, kind: "box", color: "#d41721", x, z: 0, elevation: 0, rotation: 0, width, depth: 20, height: 10, size: Math.max(width, 20), ...extra }) as unknown as WorkplaneShape;
const tapped = (id: string, x: number) => ({
  id, name: id, kind: "thread", color: "#999999", x, z: 0, elevation: 0, rotation: 0,
  width: 6, depth: 6, height: 10, size: 6, threadDiameter: 6, threadPitch: 1, threadRole: "bore", hole: true,
}) as unknown as WorkplaneShape;

function volume(shape: WorkplaneShape) {
  const positions = shape.importedMesh!.positions;
  let total = 0;
  for (let index = 0; index + 8 < positions.length; index += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(index, index + 9);
    total += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return Math.abs(total / 6);
}
const build = async (parts: WorkplaneShape[]) => ({ group: (await buildGroupedShapeFromSelection(parts, LIMIT)).group ?? null });

describe("take as zero for a hidden group (round 18, point 5)", () => {
  it("cuts the hole again instead of leaving an empty body, and keeps the group's settings", async () => {
    const made = (await buildGroupedShapeFromSelection([box("plate", 0, 30), box("cut", 0, 10, { hole: true })], LIMIT)).group!;
    const group = canonicalizeShape({ ...made, rotation: 45, hidden: true, transparent: true, groupResize: "keepParts", supportRibFor: "body-1", breakawayBase: true, stencilBridge: true });
    const parts = groupPartsForRotationAsZero(group)!;
    expect(parts.filter((part) => part.hidden)).toHaveLength(0);
    const rebuilt = (await buildGroupedShapeFromSelection(parts, LIMIT)).group!;
    expect(volume(rebuilt)).toBeCloseTo(30 * 20 * 10 - 10 * 20 * 10, 0);
    const straight = groupTakenAsZero(group, canonicalizeShape(rebuilt));
    expect(straight).toMatchObject({ hidden: true, transparent: true, groupResize: "keepParts", supportRibFor: "body-1", breakawayBase: true, stencilBridge: true, rotation: 0 });
  });

  it("is not offered for a QR code, an SBC board or a fan, which are made again in their own frame", () => {
    const group = { ...box("g", 0, 30), kind: "mesh", rotation: 30, groupedShapes: [box("a", -5, 10), box("b", 5, 10)] } as WorkplaneShape;
    expect(canTakeGroupRotationAsZero(group)).toBe(true);
    for (const mark of [{ qrCode: {} }, { sbcBoard: {} }, { fan: {} }]) expect(canTakeGroupRotationAsZero({ ...group, ...mark } as WorkplaneShape)).toBe(false);
  });
});

describe("a resized group cut again for its threads (round 18, point 10a)", () => {
  it("leaves a tapered group alone and cuts a hidden one with its body", async () => {
    const made = (await buildGroupedShapeFromSelection([box("plate", 0, 40), tapped("tap", 0)], LIMIT)).group!;
    const stretched: WorkplaneShape = { ...made, width: 80, size: 80 };
    expect(groupNeedsThreadRecut({ ...stretched, taperTopWidth: 40 })).toBe(false);
    const hidden = { ...stretched, hidden: true };
    expect(threadRecutParts(hidden).some((part) => part.hidden)).toBe(false);
    const recut = (await threadRecutGroup(hidden, build))!;
    expect(recut.hidden).toBe(true);
    expect(volume(recut)).toBeGreaterThan(80 * 20 * 10 - 400);
  });

  it("cuts a stretched group with a thread inside it again too, so its hole stays round", async () => {
    const inner = (await buildGroupedShapeFromSelection([box("plate", 0, 40), tapped("tap", 0)], LIMIT)).group!;
    const holeVolume = 40 * 20 * 10 - volume(inner);
    const outer = (await buildGroupedShapeFromSelection([inner, box("side", 30, 20)], LIMIT)).group!;
    const stretched: WorkplaneShape = { ...outer, width: outer.width * 2, size: outer.width * 2 };
    expect(groupNeedsThreadRecut(stretched)).toBe(true);
    const recut = (await threadRecutGroup(stretched, build))!;
    // Both boxes doubled, the hole did not: baked stretched it would have lost twice the hole.
    expect(volume(recut)).toBeCloseTo(80 * 20 * 10 + 40 * 20 * 10 - holeVolume, -1);
  });

  it("puts every part back where it stood in a turned, mirrored group whose middle moved, and keeps its settings", async () => {
    // A bolt hole that sticks out at one side keeps its size, so the new cut's middle lies off the old one.
    const made = (await buildGroupedShapeFromSelection([box("plate", 0, 40), { ...tapped("tap", 19), hole: false, threadRole: "bolt" } as WorkplaneShape], LIMIT)).group!;
    const stretched: WorkplaneShape = {
      ...made, width: made.width * 2, size: made.width * 2, rotation: 90, mirrorZ: true, rotationPivot: [0.25, 0, 0],
      formulas: { height: "10" }, supportRibFor: "body-1", paint: [],
    } as WorkplaneShape;
    const recut = placeRecutGroup((await buildGroupedShapeFromSelection(threadRecutParts(stretched), LIMIT)).group!, stretched);
    const want = restoreGroupedChildren(stretched);
    const got = restoreGroupedChildren(recut);
    want.forEach((part, index) => {
      expect(got[index].x).toBeCloseTo(part.x, 3);
      expect(got[index].z).toBeCloseTo(part.z, 3);
      expect(got[index].elevation ?? 0).toBeCloseTo(part.elevation ?? 0, 3);
    });
    expect(recut).toMatchObject({ id: made.id, rotation: 90, mirrorZ: true, formulas: { height: "10" }, supportRibFor: "body-1" });
    expect(recut.rotationPivot).toBeDefined();
  });
});
