import { describe, expect, it } from "vitest";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { selectionHoldsFollowingPart, withPartsFollowing } from "@/lib/followingParts";
import { createProfileBarGeometry, maxProfileBarFillPlay, profileBarFillBar, profileBarOutline, profileBarSlottedPatch } from "@/lib/profileBar";
import { newProfileBarFill, profileBarFillPlayPatch } from "@/lib/profileBarFill";
import { withoutLinksOutside } from "@/lib/newDesignFromSelection";
import { cloneWorkplaneShapesWithFreshIds, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const bar = (more: Partial<WorkplaneShape> = {}) => ({ id: "bar", name: "Bar", kind: "profileBar", color: "#8794a0", x: 10, z: 5, elevation: 0, rotation: 0, depth: 60, size: 60, ...profileBarSlottedPatch(20), ...more }) as WorkplaneShape;
const fillOf = (of: WorkplaneShape, play = 0.2) => newProfileBarFill(of, play, "Filler")!;
type P = [number, number];
const points = (shape: WorkplaneShape): P[] => profileBarOutline({ ...shape, width: shape.width!, hole: shape.hole }).outline.flatMap((piece): P[] =>
  piece.kind === "point" ? [[piece.x, piece.z]] : Array.from({ length: 9 }, (_, i) => { const a = piece.start + ((piece.end - piece.start) * i) / 8; return [piece.cx + piece.r * Math.cos(a), piece.cz + piece.r * Math.sin(a)]; }));
const inside = ([x, z]: P, loop: P[]) => loop.reduce((is, a, i) => { const b = loop[(i + 1) % loop.length]; return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !is : is; }, false);
const away = ([x, z]: P, loop: P[]) => Math.min(...loop.map((a, i) => { const b = loop[(i + 1) % loop.length]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); }));
const walked = (loop: P[]) => loop.flatMap((a, i): P[] => { const b = loop[(i + 1) % loop.length]; return Array.from({ length: 20 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / 20, a[1] + ((b[1] - a[1]) * k) / 20]); });

const BARS: Array<[string, Partial<WorkplaneShape>]> = [
  ["20", profileBarSlottedPatch(20)], ["30", profileBarSlottedPatch(30)], ["40", profileBarSlottedPatch(40)], ["20 x 40", profileBarSlottedPatch(20, true)],
  ["an own size", { ...profileBarSlottedPatch(30), width: 25, height: 25 }], ["uneven sides", { width: 40, height: 30 }], ["a wide slot", { profileBarSlot: 8 }],
];

describe("the fill of a slotted bar's slot", () => {
  it.each(BARS)("keeps its play on every side and stands flush: %s", (_, fields) => {
    const own = bar(fields);
    for (const play of [0, 0.2, 0.5]) {
      const fill = fillOf(own, play);
      expect(fill.profileBarFill!.play).toBeCloseTo(play, 9);
      const lift = own.height - fill.height;
      const inSlot = points(fill).map(([x, z]): P => [x, z + lift]);
      const slotted = points(own);
      const gaps = walked(inSlot).filter(([, z]) => z < own.height - 0.01).map((p) => [away(p, slotted), inside(p, slotted)] as const);
      if (play > 0) expect(gaps.some(([, hit]) => hit)).toBe(false);
      expect(Math.min(...gaps.map(([gap]) => gap))).toBeCloseTo(play, 6);
      // Down to the floor: no more than the play is left below it.
      expect(away([0, lift], slotted)).toBeCloseTo(play, 6);
    }
  });

  it("is a T with slanted sides that needs no supports", () => {
    const fill = fillOf(bar());
    expect([fill.width, fill.height]).toEqual([10.6, 5.8]);
    const loop = points(fill);
    // Below its widest place no side leans out by more than 45 degrees.
    for (let i = 0; i < loop.length; i += 1) {
      const [a, b] = [loop[i], loop[(i + 1) % loop.length]];
      if (b[1] > a[1] && b[0] > a[0] && a[0] > 0) expect((b[0] - a[0]) / (b[1] - a[1])).toBeLessThanOrEqual(1 + 1e-6);
    }
  });

  it("is a closed mesh and an exact section, and as a hole the slot itself", () => {
    const fill = fillOf(bar());
    const mesh = meshForShape(fill);
    const edges = new Map<string, number>();
    const key = (i: number) => mesh.vertices[i].map((v) => Math.round(v * 1e4)).join(",");
    for (const face of mesh.faces) for (let k = 0; k < 3; k += 1) { const e = `${key(face[k])}>${key(face[(k + 1) % 3])}`; edges.set(e, (edges.get(e) ?? 0) + 1); }
    for (const [edge, count] of edges) expect(edges.get(edge.split(">").reverse().join(">"))).toBe(count);
    expect(cadModifierProfileForShape(fill)).toBeTruthy();
    const hole = createProfileBarGeometry({ ...fill, width: fill.width!, depth: 60, hole: true }).boundingBox!;
    expect(hole.max.x).toBeCloseTo(5.5, 6);
    expect(hole.min.y).toBeCloseTo(-0.2, 6);
  });

  it("takes no slot that could not hold it", () => {
    expect(maxProfileBarFillPlay(profileBarFillBar({ ...bar(), width: 20, profileBarSlot: 9.9 }))).toBeGreaterThan(0);
    expect(maxProfileBarFillPlay({ width: 20, height: 20, web: 1.5, flange: 1.8, slot: 0.5 })).toBeLessThan(0.1);
  });

  it("lies beside the bar, on the other side where something stands", () => {
    const own = bar({ rotation: 90 });
    const right = fillOf(own);
    expect([right.x, right.z]).toEqual([expect.closeTo(own.x, 6), expect.closeTo(own.z - 20.3, 6)]);
    const left = newProfileBarFill(own, 0.2, "Filler", [own, bar({ id: "other", x: right.x, z: right.z })])!;
    expect(left.z).toBeCloseTo(own.z + 20.3, 6);
  });
});

describe("a fill and its bar", () => {
  const own = bar();
  const fill = fillOf(own);
  const step = (change: (shape: WorkplaneShape) => WorkplaneShape | null, from = [own, fill]) => withPartsFollowing(from, from.flatMap((shape) => change(shape) ?? []));
  const made = (shapes: WorkplaneShape[]) => shapes.find((shape) => shape.profileBarFill)!;

  it("takes the bar's length, size and slot, and keeps its place and play", () => {
    const loose = { ...fill, ...profileBarFillPlayPatch(fill, 0.35) } as WorkplaneShape;
    const next = made(step((shape) => (shape.id === "bar" ? { ...shape, ...profileBarSlottedPatch(30), depth: 90, size: 90 } : { ...shape, x: 70 }), [own, loose]));
    expect(next.profileBarFill!.play).toBeCloseTo(0.35, 9);
    expect([next.x, next.depth]).toEqual([70, 90]);
    expect(next.width).toBeCloseTo(16.5 - 0.7, 6);
  });
  it("goes back to its measure when it is pulled alone, and its size handles stay away", () => {
    expect(made(step((shape) => (shape.profileBarFill ? { ...shape, width: 30 } : shape))).width).toBeCloseTo(10.6, 6);
    const map = new Map([own, fill].map((shape) => [shape.id, shape]));
    expect(selectionHoldsFollowingPart(map, [fill.id])).toBe(true);
    expect(selectionHoldsFollowingPart(map, [fill.id, own.id])).toBe(false);
    expect(selectionHoldsFollowingPart(new Map([[fill.id, fill]]), [fill.id])).toBe(false);
  });
  it("stays when its bar is deleted, with play and size of its own", () => {
    const [alone, ...rest] = step((shape) => (shape.id === "bar" ? null : shape));
    expect(rest).toEqual([]);
    expect(alone).toBe(fill);
    const longer = withPartsFollowing([alone], [{ ...alone, depth: 100 }]);
    expect(longer[0].depth).toBe(100);
    expect(profileBarFillPlayPatch(alone, 0.4).width).toBeCloseTo(10.2, 6);
  });
  it("goes with a bar turned into another profile, unless it is locked", () => {
    const turned = (shape: WorkplaneShape) => (shape.id === "bar" ? { ...shape, profileBarType: "i" as const } : shape);
    expect(step(turned)).toHaveLength(1);
    expect(step(turned, [own, { ...fill, locked: true }])).toHaveLength(2);
  });
  it("copied with its bar follows the copy, copied alone it is a body of its own", () => {
    const both = cloneWorkplaneShapesWithFreshIds([own, fill]);
    expect(made(both).profileBarFill!.of).toBe(both[0].id);
    expect(cloneWorkplaneShapesWithFreshIds([fill])[0].profileBarFill!.of).toBeUndefined();
    expect(withoutLinksOutside([fill])[0].profileBarFill!.of).toBeUndefined();
    expect(workplaneShapesEqual(fill, { ...fill, profileBarFill: { ...fill.profileBarFill!, play: 0.3 } })).toBe(false);
  });
  it("comes out of a group linked to its bar again", () => {
    const group = groupedShape([own, fill], [own.id, fill.id])!;
    const parts = withPartsFollowing([group], restoreGroupedChildren(group));
    const again = parts.find((shape) => !shape.profileBarFill)!;
    expect(made(parts).profileBarFill!.of).toBe(again.id);
  });
});
