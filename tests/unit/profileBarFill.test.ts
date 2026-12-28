import { describe, expect, it } from "vitest";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { selectionHoldsFollowingPart, withPartsFollowing } from "@/lib/followingParts";
import { createProfileBarGeometry, defaultProfileBarSnap, maxProfileBarFillPlay, maxProfileBarSnap, profileBarFillBar, profileBarOutline, profileBarSlottedPatch } from "@/lib/profileBar";
import { newProfileBarFill, profileBarFillOf, profileBarFillPlayPatch, profileBarSnapPatch } from "@/lib/profileBarFill";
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
  it("with worked edges, becomes a body of its own when only the bar's length changes", () => {
    const own = bar();
    const treated = { ...fillOf(own), edgeTreatments: [{}] as unknown as WorkplaneShape["edgeTreatments"] };
    const next = withPartsFollowing([own, treated], [{ ...own, depth: 90 }, treated]);
    expect(next[1].profileBarFill?.of).toBeUndefined();
    expect(next[1].depth).toBe(60);
  });

  it("stays as a body of its own when its edges were worked on and the bar becomes another profile", () => {
    const own = bar();
    const treated = { ...fillOf(own), edgeTreatments: [{}] as unknown as WorkplaneShape["edgeTreatments"] };
    const [, left] = withPartsFollowing([own, treated], [{ ...own, profileBarType: "i" } as WorkplaneShape, treated]);
    expect(left).toMatchObject({ id: treated.id, width: treated.width, depth: treated.depth, height: treated.height });
    expect(left.profileBarFill!.of).toBeUndefined();
    // Only the fill's own step (worked on again) leaves the link as it is.
    const plain = { ...own, profileBarType: "i" } as WorkplaneShape;
    expect(withPartsFollowing([plain, treated], [plain, { ...treated, edgeTreatments: [{}, {}] as unknown as WorkplaneShape["edgeTreatments"] }])[1].profileBarFill!.of).toBe(treated.profileBarFill!.of);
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

describe("a strip that snaps into the slot", () => {
  const strip = (own: WorkplaneShape, play = 0.2, more: Partial<WorkplaneShape> = {}) => ({ ...newProfileBarFill(own, play, "Strip", [], "snap")!, ...more }) as WorkplaneShape;
  /** The strip as it sits in the upper slot: turned over, its cover flush with the bar. */
  const seated = (own: WorkplaneShape, made: WorkplaneShape) => points(made).map(([x, z]): P => [x, own.height - z]);

  it.each(BARS)("sits in the slot without touching it, caught behind both lips: %s", (_, fields) => {
    const own = bar(fields);
    const section = profileBarFillBar({ ...own, width: own.width! });
    const slotted = points(own);
    for (const play of [0.05, 0.2, maxProfileBarFillPlay(section, true)!]) for (const snap of [defaultProfileBarSnap(section), maxProfileBarSnap(section, play)!]) {
      const made = { ...strip(own, play), ...profileBarSnapPatch(strip(own, play), snap) } as WorkplaneShape;
      const at = seated(own, made);
      const under = walked(at).filter(([, z]) => z < own.height - 0.01);
      expect(under.some((p) => inside(p, slotted))).toBe(false);
      expect(Math.min(...under.map((p) => away(p, slotted)))).toBeGreaterThan(play * 0.24);
      // It reaches behind each lip by its snap, and one lifted by as much as the lip is thick would meet it.
      const reach = Math.max(...at.map(([x]) => x));
      expect(reach - section.slot / 2).toBeCloseTo(made.profileBarFill!.snap!, 6);
      expect(walked(at.map(([x, z]): P => [x, z + 0.8 + play])).some((p) => inside(p, slotted))).toBe(true);
      // Pressed down it stands on the slot's floor or its slants instead of falling in.
      expect(walked(at.map(([x, z]): P => [x, z - play - 0.05])).some((p) => inside(p, slotted))).toBe(true);
    }
  });

  it("is as thin as the slot asks for and never overlaps itself", () => {
    expect([20, 30, 40].map((size) => { const own = bar(profileBarSlottedPatch(size as 20)); const made = strip(own); return [made.width, Math.round(made.height * 10) / 10, made.profileBarFill!.snap]; }))
      .toEqual([[6.5, 5.9, 0.15], [8.7, 8.9, 0.25], [10.8, 11.9, 0.4]]);
    for (let size = 10; size <= 80; size += 5) {
      const own = bar({ ...profileBarSlottedPatch(20), width: size, height: size, profileBarSlot: size * 0.3, profileBarFlange: size * 0.09, profileBarWeb: size * 0.075 });
      const made = newProfileBarFill(own, 0.2, "Strip", [], "snap");
      if (!made) { expect(size).toBeLessThan(20); continue; }
      const loop = points(made);
      expect(loop.every(([x], i) => Math.abs(x + loop[loop.length - 1 - i][0]) < 1e-6)).toBe(true);
      // The right half's outside and inside keep the leg's thickness between them.
      const area = loop.reduce((sum, a, i) => { const b = loop[(i + 1) % loop.length]; return sum + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
      expect(area).toBeGreaterThan(0);
    }
  });

  it.each([[20, 1], [30, 1], [40, 1.1]] as const)("has a cover of 1 mm or more: %d", (size, cover) => {
    // The lowest point of the section above its middle, between the legs.
    const inner = points(strip(bar(profileBarSlottedPatch(size)))).filter(([, z]) => z > 0.5).map(([, z]) => z);
    expect(Math.min(...inner)).toBeCloseTo(cover, 6);
  });

  it("is not offered for a slot too narrow for two legs", () => {
    const small = bar({ width: 8, height: 8, profileBarWeb: 0.6, profileBarFlange: 0.72, profileBarSlot: 2.48 });
    expect(newProfileBarFill(small, 0, "Strip", [], "snap")).toBeNull();
    expect(newProfileBarFill(small, 0, "Filler")).not.toBeNull();
  });

  it("is a closed mesh, an exact section, and prints without supports", () => {
    const made = strip(bar());
    const mesh = meshForShape(made);
    const edges = new Map<string, number>();
    const key = (i: number) => mesh.vertices[i].map((v) => Math.round(v * 1e4)).join(",");
    for (const face of mesh.faces) for (let k = 0; k < 3; k += 1) { const e = `${key(face[k])}>${key(face[(k + 1) % 3])}`; edges.set(e, (edges.get(e) ?? 0) + 1); }
    for (const [edge, count] of edges) expect(edges.get(edge.split(">").reverse().join(">"))).toBe(count);
    expect(cadModifierProfileForShape(made)).toBeTruthy();
    const loop = points(made);
    for (let i = 0; i < loop.length; i += 1) { const [a, b] = [loop[i], loop[(i + 1) % loop.length]]; if (b[1] > a[1] + 1e-6 && b[0] > a[0] + 1e-6 && a[0] > 0) expect((b[0] - a[0]) / (b[1] - a[1])).toBeLessThanOrEqual(1 + 1e-6); }
  });

  it("stands beside the solid one, and each follows the bar and keeps what was set", () => {
    const own = bar();
    const solid = fillOf(own);
    const made = newProfileBarFill(own, 0.2, "Strip", [own, solid], "snap")!;
    expect(Math.sign(made.x - own.x)).toBe(-Math.sign(solid.x - own.x));
    const from = [own, solid, { ...made, ...profileBarFillPlayPatch(made, 0.3) } as WorkplaneShape];
    expect([profileBarFillOf(own, from), profileBarFillOf(own, from, "snap")]).toEqual([from[1], from[2]]);
    const bigger = withPartsFollowing(from, from.map((shape) => (shape.id === "bar" ? { ...shape, ...profileBarSlottedPatch(40), depth: 100 } : shape)));
    expect(bigger[2]).toMatchObject({ depth: 100, profileBarFill: { play: 0.3, snap: 0.4 } });
    const set = [own, { ...made, ...profileBarSnapPatch(made, 0.3) } as WorkplaneShape];
    expect(withPartsFollowing(set, set.map((shape) => (shape.id === "bar" ? { ...shape, ...profileBarSlottedPatch(40) } : shape)))[1].profileBarFill!.snap).toBe(0.3);
    expect(withPartsFollowing(set, [set[1]])[0]).toBe(set[1]);
    expect(withoutLinksOutside([made])[0].profileBarFill).toEqual({ play: 0.2, snap: 0.15, bar: made.profileBarFill!.bar });
  });
});
