import { describe, expect, it } from "vitest";
import { meshAabb } from "@/lib/editorMeshCore";
import { cutTrianglesAtPlane, keepShapeZonesReaching, keepSizeAxis, offersKeepShapeZone, scaleShapesByPercentKeepingZones as scaleShapesByPercent } from "@/lib/keepShapeZone";
import type { WorkplaneShape } from "@/types/layerling";

const noLimit = () => 10_000;

function plate(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "plate", name: "Plate", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 4, rotation: 0, ...extra } as WorkplaneShape;
}

/** A cylinder 10 mm across at x = 10, reaching out of the plate above and below. */
function zone(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "zone", name: "Zone", kind: "cylinder", color: "#888888", x: 10, z: 0, elevation: -3, size: 10, width: 10, depth: 10, height: 10, rotation: 0, keepShapeZone: true, transparent: true, ...extra } as WorkplaneShape;
}

/** Every edge of a triangle soup, welded by exact position, used by exactly two triangles in opposite directions. */
function isClosed(positions: readonly number[]) {
  const key = (i: number) => `${positions[i]},${positions[i + 1]},${positions[i + 2]}`;
  const edges = new Map<string, number>();
  for (let t = 0; t < positions.length; t += 9) {
    const corners = [key(t), key(t + 3), key(t + 6)];
    for (let k = 0; k < 3; k += 1) {
      const a = corners[k];
      const b = corners[(k + 1) % 3];
      edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1);
    }
  }
  for (const [edge, count] of edges) {
    const [a, b] = edge.split("|");
    if (count !== 1 || edges.get(`${b}|${a}`) !== 1) return false;
  }
  return true;
}

describe("keep-shape zones when scaling by percent", () => {
  it("keeps the kept slabs at their length and lets the rest take the change", () => {
    const axis = keepSizeAxis(-20, 20, 0, 2, [[5, 15]])!;
    expect(axis.at(-20)).toBeCloseTo(-40, 9);
    expect(axis.at(20)).toBeCloseTo(40, 9);
    expect(axis.at(15) - axis.at(5)).toBeCloseTo(10, 9);
    // Inside the slab a point only moves.
    expect(axis.at(12) - axis.at(8)).toBeCloseTo(4, 9);
    expect(axis.breaks).toEqual([5, 15]);
  });

  it("refuses to squeeze the free part below nothing", () => {
    expect(keepSizeAxis(-20, 20, 0, 0.2, [[-10, 10]])).toBeNull();
    // A whole axis kept cannot change, but can stay as it is.
    expect(keepSizeAxis(0, 10, 0, 2, [[-1, 11]])).toBeNull();
    expect(keepSizeAxis(0, 10, 0, 1, [[-1, 11]])).not.toBeNull();
  });

  it("cuts triangles at a plane into pieces that keep the mesh closed", () => {
    // A tetrahedron cut through its middle.
    const p = [[0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]];
    const faces = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]];
    const soup = faces.flatMap((face) => face.flatMap((index) => p[index]));
    expect(isClosed(soup)).toBe(true);
    const cut = cutTrianglesAtPlane(soup, 0, 4);
    expect(cut.length).toBeGreaterThan(soup.length);
    expect(isClosed(cut)).toBe(true);
  });

  it("keeps a hole's width when a plate grows, and lets it run through the thicker plate", () => {
    const scene = [plate(), zone()];
    const result = scaleShapesByPercent([scene[0]], 200, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    expect(result.zones).toBe(1);
    const scaled = result.patches.find((entry) => entry.id === "plate")!.replace!;
    expect(scaled.kind).toBe("mesh");
    expect(scaled.id).toBe("plate");
    expect(scaled.name).toBe("Plate");
    const box = meshAabb(scaled);
    expect(box.maxX - box.minX).toBeCloseTo(80, 6);
    expect(box.maxZ - box.minZ).toBeCloseTo(80, 6);
    // The zone reaches out above and below: the plate's thickness follows the scale.
    expect(box.maxY - box.minY).toBeCloseTo(8, 6);
    expect(box.minY).toBeCloseTo(0, 6);
    const positions = scaled.importedMesh!.positions;
    expect(isClosed(positions)).toBe(true);
    // The zone's slab across x keeps its 10 mm: there are corners at both of its sides, 10 mm apart.
    const xs = new Set<number>();
    for (let i = 0; i < positions.length; i += 3) xs.add(Number((positions[i] + scaled.x).toFixed(6)));
    const left = -40 + 25 * (70 / 30);
    expect(xs.has(Number(left.toFixed(6)))).toBe(true);
    expect(xs.has(Number((left + 10).toFixed(6)))).toBe(true);
    // The zone moved along with it, still on the same spot of the plate, at its size.
    const moved = result.patches.find((entry) => entry.id === "zone")!.patch;
    expect(moved.x).toBeCloseTo(left + 5, 6);
    expect(moved.width).toBeUndefined();
  });

  it("keeps a blind hole's depth when the zone reaches out on one side only", () => {
    const scene = [plate({ height: 10 }), zone({ elevation: 6, height: 10 })];
    const result = scaleShapesByPercent([scene[0]], 200, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    const scaled = result.patches.find((entry) => entry.id === "plate")!.replace!;
    const box = meshAabb(scaled);
    expect(box.maxY - box.minY).toBeCloseTo(20, 6);
    // The top 4 mm the zone takes up stay 4 mm: the zone sits on the new top, its bottom 4 mm below it.
    const moved = result.patches.find((entry) => entry.id === "zone")!.patch;
    expect((moved.elevation ?? 0) + 10).toBeCloseTo(20 + 6, 6);
  });

  it("scales as before without a zone reaching in, and names the zones that reach in", () => {
    const far = zone({ x: 200 });
    const scene = [plate(), far];
    const result = scaleShapesByPercent([scene[0]], 200, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    expect(result.zones).toBe(0);
    const entry = result.patches.find((item) => item.id === "plate")!;
    expect(entry.replace).toBeUndefined();
    expect(entry.patch.width).toBeCloseTo(80, 9);
    expect(keepShapeZonesReaching([plate()], scene)).toHaveLength(0);
    expect(keepShapeZonesReaching([plate()], [plate(), zone()])).toHaveLength(1);
  });

  it("does not scale a zone picked with the body, and says when the zones take up too much", () => {
    const scene = [plate(), zone()];
    const result = scaleShapesByPercent(scene, 150, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    const moved = result.patches.find((entry) => entry.id === "zone")!;
    expect(moved.replace).toBeUndefined();
    expect(moved.patch.width).toBeUndefined();
    const wide = [plate(), zone({ x: 0, size: 36, width: 36, depth: 36 })];
    const refused = scaleShapesByPercent([wide[0]], 50, "together", noLimit, wide);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toBe("zoneTooLarge");
  });

  it("takes only zones that reach into a body, not one in the gap between two or resting on a face", () => {
    const left = plate({ id: "left", name: "Left", x: -40 });
    const right = plate({ id: "right", name: "Right", x: 40 });
    const gap = zone({ x: 0 });
    const scene = [left, right, gap];
    const result = scaleShapesByPercent([left, right], 150, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    expect(result.zones).toBe(0);
    expect(result.patches.every((entry) => !entry.replace)).toBe(true);
    // On top of the plate, touching it only with its underside.
    const resting = zone({ elevation: 4, height: 5 });
    const onTop = scaleShapesByPercent([plate()], 150, "together", noLimit, [plate(), resting]);
    if (!onTop.ok) throw new Error(onTop.reason);
    expect(onTop.zones).toBe(0);
  });

  it("scales each body by its own map in the mode each", () => {
    const left = plate({ id: "left", name: "Left", x: -40 });
    const right = plate({ id: "right", name: "Right", x: 40 });
    const scene = [left, right, zone({ x: -30 })];
    const result = scaleShapesByPercent([left, right], 200, "each", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    expect(result.zones).toBe(1);
    expect(result.patches.find((entry) => entry.id === "left")!.replace?.kind).toBe("mesh");
    // The right plate has no zone: it is scaled as a whole, as before.
    const plain = result.patches.find((entry) => entry.id === "right")!;
    expect(plain.replace).toBeUndefined();
    expect(plain.patch.width).toBeCloseTo(80, 9);
  });

  it("changes nothing at 100 %, refuses a size below 0.01 mm and a group", () => {
    const scene = [plate(), zone()];
    const same = scaleShapesByPercent([scene[0]], 100, "together", noLimit, scene);
    if (!same.ok) throw new Error(same.reason);
    expect(same.zones).toBe(0);
    expect(same.patches.every((entry) => !entry.replace)).toBe(true);
    const thin = [plate({ width: 400, depth: 400, size: 400, height: 0.1 }), zone({ elevation: -3 })];
    const tooSmall = scaleShapesByPercent([thin[0]], 5, "together", noLimit, thin);
    expect(tooSmall.ok).toBe(false);
    if (!tooSmall.ok) expect(tooSmall.reason).toBe("tooSmall");
    const group = { ...plate(), kind: "box", groupedShapes: [plate({ id: "inner" })] } as WorkplaneShape;
    const refused = scaleShapesByPercent([group], 150, "together", noLimit, [group, zone()]);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toBe("zoneGroup");
  });

  it("judges a hole through one body against that body, not the taller one beside it (Antigravity round 1)", () => {
    const low = plate({ height: 10 });
    const tower = plate({ id: "tower", name: "Tower", x: 60, width: 20, depth: 20, size: 20, height: 50 });
    // A cylinder running right through the low plate along y, reaching out above and below it, and past neither end of the tower's height.
    const hole = zone({ elevation: -5, height: 20 });
    const scene = [low, tower, hole];
    const result = scaleShapesByPercent([low, tower], 200, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    const box = meshAabb(result.patches.find((entry) => entry.id === "plate")!.replace!);
    expect(box.maxY - box.minY).toBeCloseTo(20, 6);
  });

  it("scales a group no zone reaches plainly, and moves a loose zone with the layout (Antigravity round 1)", () => {
    const body = plate();
    const group = { ...plate({ id: "grp", name: "Group", x: 100 }), groupedShapes: [plate({ id: "inner" })] } as WorkplaneShape;
    const loose = zone({ id: "loose", x: -200 });
    const scene = [body, group, loose, zone()];
    const result = scaleShapesByPercent([body, group, loose], 200, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    expect(result.patches.some((entry) => entry.id === "grp" && !entry.replace)).toBe(true);
    const moved = result.patches.find((entry) => entry.id === "loose")!;
    expect(moved.patch.width).toBeUndefined();
    expect(moved.patch.x).not.toBe(-200);
  });

  it("grows a group no zone reaches from the same point as the rest (Antigravity round 2)", () => {
    const body = plate();
    const group = { ...plate({ id: "grp", name: "Group", x: 40 }), groupedShapes: [plate({ id: "inner" })] } as WorkplaneShape;
    const scene = [body, group, zone()];
    const result = scaleShapesByPercent([body, group], 200, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    const shifted = result.patches.find((entry) => entry.id === "grp")!.patch;
    // Both grow from x = 20, the middle of the pair: the group's middle goes from 40 to 60.
    expect(shifted.x).toBeCloseTo(20 + (40 - 20) * 2, 6);
  });

  it("does not turn a body inside a zone down for being small beside an untouched group (Antigravity round 3)", () => {
    const body = plate({ height: 40 });
    const tiny = plate({ id: "tiny", name: "Tiny", x: 10, size: 0.05, width: 0.05, depth: 0.05, height: 0.05, elevation: 1.5 });
    const group = { ...plate({ id: "grp", name: "Group", x: 100 }), groupedShapes: [plate({ id: "inner" })] } as WorkplaneShape;
    const scene = [body, tiny, group, zone({ size: 4, width: 4, depth: 4, elevation: 1, height: 3 })];
    const without = scaleShapesByPercent([body, tiny], 15, "together", noLimit, scene);
    if (!without.ok) throw new Error(`without: ${without.reason} ${without.name}`);
    const result = scaleShapesByPercent([body, tiny, group], 15, "together", noLimit, scene);
    if (!result.ok) throw new Error(`${result.reason} ${result.name}`);
  });

  it("keeps a turned round body and an untouched group flush when scaled together (Antigravity round 4)", () => {
    const cylinder = zone({ id: "cyl", name: "Cyl", kind: "cylinder", keepShapeZone: undefined, x: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 45 });
    const hole = zone({ id: "hole", x: 0, size: 4, width: 4, depth: 4, elevation: 5, height: 5 });
    const group = { ...plate({ id: "grp", name: "Group", x: 20, width: 20, depth: 20, size: 20, height: 20 }), groupedShapes: [plate({ id: "inner" })] } as WorkplaneShape;
    const result = scaleShapesByPercent([cylinder, group], 200, "together", noLimit, [cylinder, group, hole]);
    if (!result.ok) throw new Error(`${result.reason} ${result.name}`);
    const mesh = meshAabb(result.patches.find((entry) => entry.id === "cyl")!.replace!);
    const moved = result.patches.find((entry) => entry.id === "grp")!.patch;
    expect((moved.x ?? 0) - (moved.width ?? 0) / 2).toBeCloseTo(mesh.maxX, 3);
  });

  it("leaves a single part of one size alone when no zone reaches it (Antigravity round 5)", () => {
    const peg = { ...plate({ id: "peg", name: "Peg" }), kind: "skadis", skadisPart: "railPeg" } as unknown as WorkplaneShape;
    const result = scaleShapesByPercent([peg], 200, "together", noLimit, [peg, zone({ x: 300 })]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.patches).toHaveLength(0);
  });

  it("only moves a reference image a zone reaches into", () => {
    const image = plate({ id: "image", name: "Photo", imagePlate: { src: "data:image/png;base64,", opacity: 0.5 } } as Partial<WorkplaneShape>);
    const scene = [plate(), image, zone()];
    const result = scaleShapesByPercent([scene[0], image], 200, "together", noLimit, scene);
    if (!result.ok) throw new Error(result.reason);
    expect(result.patches.find((entry) => entry.id === "image")!.replace).toBeUndefined();
    expect(result.patches.find((entry) => entry.id === "plate")!.replace?.kind).toBe("mesh");
  });

  it("offers the zone only on simple bodies", () => {
    expect(offersKeepShapeZone(zone())).toBe(true);
    expect(offersKeepShapeZone({ ...zone(), kind: "mesh", importedMesh: { positions: [], baseWidth: 1, baseDepth: 1, baseHeight: 1 } } as unknown as WorkplaneShape)).toBe(false);
    expect(offersKeepShapeZone({ ...zone(), kind: "text" } as WorkplaneShape)).toBe(false);
  });
});
