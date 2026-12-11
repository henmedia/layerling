import { describe, expect, it } from "vitest";
import { meshAabb } from "@/lib/editorMeshCore";
import { cutTrianglesAtPlane, deformKeepingZones, stretchPlaneClearOfZones, keepShapeZonesForDeform, keepShapeZonesReaching, keepSizeAxis, offersKeepShapeZone, scaleShapesByPercentKeepingZones as scaleShapesByPercent } from "@/lib/keepShapeZone";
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

describe("keep-shape zones with a taper, a twist and a lean", () => {
  /** A tall block narrowing to half at the top, with a zone straight through its middle. */
  const block = (extra: Partial<WorkplaneShape> = {}) => plate({ id: "block", name: "Block", width: 40, depth: 40, size: 40, height: 40, taperTopWidth: 20, taperTopDepth: 20, ...extra });
  const core = zone({ x: 0, elevation: -5, height: 50 });

  it("keeps the part in the zone at its size while the rest narrows", () => {
    const result = deformKeepingZones(block(), [block(), core]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.zones).toBe(1);
    expect(result.shape.kind).toBe("mesh");
    expect(result.shape.id).toBe("block");
    const positions = result.shape.importedMesh!.positions;
    expect(isClosed(positions)).toBe(true);
    const box = meshAabb(result.shape);
    // The bottom keeps its 40 mm, the top narrowed towards 20 mm.
    expect(box.maxX - box.minX).toBeCloseTo(40, 3);
    let topWidth = 0;
    for (let i = 0; i < positions.length; i += 3) {
      if (Math.abs(positions[i + 1] + result.shape.elevation! - 40) < 1e-6) topWidth = Math.max(topWidth, Math.abs(positions[i] + result.shape.x));
    }
    expect(topWidth * 2).toBeCloseTo(20, 3);
  });

  it("turns a zone's part as a whole with a twist instead of shearing it", () => {
    const twisted = block({ taperTopWidth: undefined, taperTopDepth: undefined, extrudeTwist: 90 });
    const side = zone({ x: 12, z: 0, elevation: 15, height: 10, width: 8, depth: 8, size: 8 });
    const result = deformKeepingZones(twisted, [twisted, side]);
    if (!result.ok) throw new Error(result.reason);
    expect(isClosed(result.shape.importedMesh!.positions)).toBe(true);
    // Without the zone the same block is a plain twisted mesh: the zone changes the result.
    expect(keepShapeZonesForDeform(twisted, [twisted])).toHaveLength(0);
    expect(deformKeepingZones(twisted, [twisted]).ok).toBe(false);
  });

  it("refuses a group", () => {
    const group = { ...block(), groupedShapes: [plate({ id: "inner" })] } as WorkplaneShape;
    const refused = deformKeepingZones(group, [group, core]);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toBe("zoneGroup");
  });

  // A group cut into one body is a mesh that only remembers its parts: it is deformed as the mesh it is.
  it("deforms a group already cut into one mesh body", () => {
    const flat = scaleShapesByPercent([block({ taperTopWidth: undefined, taperTopDepth: undefined })], 100.0001, "together", noLimit, [block(), zone({ x: 0, elevation: -5, height: 50, width: 4, depth: 4, size: 4 })]);
    if (!flat.ok) throw new Error(flat.reason);
    const asMesh = flat.patches[0].replace!;
    const cut = { ...asMesh, groupedShapes: [plate({ id: "remembered" })], taperTopWidth: 20, taperTopDepth: 20 } as WorkplaneShape;
    const result = deformKeepingZones(cut, [cut, core]);
    expect(result.ok).toBe(true);
  });
});

describe("keep-shape zones with a stretch", () => {
  const plane = (position: number) => ({ axis: "x" as const, normal: [1, 0, 0] as [number, number, number], position });

  it("moves the plane just beside a zone it goes through, to the nearer side", () => {
    const scene = [plate(), zone()];
    // The zone takes up x 5..15 of the plate (-20..20).
    const near = stretchPlaneClearOfZones(plane(13), [scene[0]], scene)!;
    expect(near.moved).toBe(true);
    expect(near.zones).toBe(1);
    expect(near.plane.position).toBeCloseTo(15.01, 6);
    const other = stretchPlaneClearOfZones(plane(6), [scene[0]], scene)!;
    expect(other.plane.position).toBeCloseTo(4.99, 6);
    // Beside the zone the plane stays where it is.
    const clear = stretchPlaneClearOfZones(plane(-10), [scene[0]], scene)!;
    expect(clear.moved).toBe(false);
    expect(clear.plane.position).toBe(-10);
  });

  it("keeps a flipped plane's side and says when there is no room beside the zone", () => {
    const scene = [plate(), zone()];
    const flipped = stretchPlaneClearOfZones({ ...plane(-13), normal: [-1, 0, 0] as [number, number, number] }, [scene[0]], scene)!;
    expect(flipped.plane.position).toBeCloseTo(-15.01, 6);
    const wide = [plate(), zone({ x: 0, size: 50, width: 50, depth: 10 })];
    expect(stretchPlaneClearOfZones(plane(0), [wide[0]], wide)).toBeNull();
  });
});
