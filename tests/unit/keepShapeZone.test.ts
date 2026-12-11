import { describe, expect, it } from "vitest";
import { meshAabb } from "@/lib/editorMeshCore";
import { cutTrianglesAtPlane, cutTrianglesAtPlanes, deformKeepingZones, stretchPlaneClearOfZones, keepShapeZonesForDeform, keepShapeZonesReaching, offersKeepShapeZone, scaleShapesByPercentKeepingZones as scaleShapesByPercent } from "@/lib/keepShapeZone";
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
function isClosed(positions: readonly number[], round = false) {
  // Welded exactly, or to a millionth of a millimetre for a round body whose seam two angles give a hair apart.
  const key = (i: number) => [positions[i], positions[i + 1], positions[i + 2]].map((v) => (round ? (Math.round(v * 1e6) / 1e6 || 0).toFixed(6) : String(v))).join(",");
  const edges = new Map<string, number>();
  for (let t = 0; t < positions.length; t += 9) {
    const corners = [key(t), key(t + 3), key(t + 6)];
    // A sliver welded to a line takes no part.
    if (new Set(corners).size < 3) continue;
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

  it("cuts at many planes in one pass into a strip of pieces, keeping the mesh closed (Antigravity, round 3 of PR #2614)", () => {
    const p = [[0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]];
    const faces = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]];
    const soup = faces.flatMap((face) => face.flatMap((index) => p[index]));
    const values = Array.from({ length: 47 }, (_, k) => ((k + 1) * 10) / 48);
    const cut = cutTrianglesAtPlanes(soup, 0, values);
    expect(isClosed(cut)).toBe(true);
    // Each of the three faces the planes cross gives at most three pieces per slice, not more with every plane.
    expect(cut.length / 9).toBeLessThan(4 * 48 * 3);
    expect(isClosed(cutTrianglesAtPlanes(cut, 1, values))).toBe(true);
  });

  it("takes only the part of a zone inside the body as kept, when it sticks out at one end (Antigravity, round 3 of PR #2614)", () => {
    const scene = [plate({ height: 20 }), zone({ kind: "box", x: 0, elevation: 10, height: 25 })];
    for (const percent of [120, 80]) {
      const result = scaleShapesByPercent([scene[0]], percent, "together", noLimit, scene);
      expect(result.ok).toBe(true);
    }
  });

  it("keeps a hole's width when a plate grows, and lets it run through the thicker plate", () => {
    // A square zone, whose corners lie on the cuts the plate gets.
    const scene = [plate(), zone({ kind: "box" })];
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
    // The zone's sides (x 5 and 15) only moved, by as much as the scale moves its middle (10 → 20): 10 mm apart still.
    // Far from it the plate is scaled as always.
    const xs = new Set<number>();
    for (let i = 0; i < positions.length; i += 3) xs.add(Number((positions[i] + scaled.x).toFixed(6)));
    expect(xs.has(15)).toBe(true);
    expect(xs.has(25)).toBe(true);
    // The zone moved along and grew with the plate's thickness, so it still goes through.
    const moved = result.patches.find((entry) => entry.id === "zone")!.patch;
    expect(moved.x).toBeCloseTo(20, 6);
    expect(moved.height).toBeCloseTo(20, 6);
    expect(moved.width).toBeUndefined();
  });

  it("keeps a bottle's neck as it was on the grown bottle, which stays round", () => {
    const cylinder = (id: string, width: number, height: number, elevation: number) =>
      ({ id, name: id, kind: "cylinder", color: "#888888", x: 0, z: 0, elevation, size: width, width, depth: width, height, rotation: 0, sides: 48 }) as WorkplaneShape;
    const body = cylinder("body", 60, 90, 0);
    const neck = cylinder("neck", 20, 20, 90);
    // The zone round the neck, reaching into the body's top and out above the neck.
    const guard = zone({ x: 0, z: 0, elevation: 85, height: 30, width: 30, depth: 30, size: 30 });
    const result = scaleShapesByPercent([body, neck], 150, "together", noLimit, [body, neck, guard]);
    if (!result.ok) throw new Error(result.reason);
    const grownBody = result.patches.find((entry) => entry.id === "body")!.replace!;
    const keptNeck = result.patches.find((entry) => entry.id === "neck")!.replace!;
    expect(isClosed(grownBody.importedMesh!.positions, true)).toBe(true);
    // The neck keeps its size exactly: 20 mm across and 20 mm high.
    const neckBox = meshAabb(keptNeck);
    expect(neckBox.maxX - neckBox.minX).toBeCloseTo(20, 6);
    expect(neckBox.maxY - neckBox.minY).toBeCloseTo(20, 6);
    // Far from the neck the body grew by half and stays round: its bottom rim is 45 mm out all round.
    const positions = grownBody.importedMesh!.positions;
    const bottom: number[] = [];
    let middleTop = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i] + grownBody.x;
      const y = positions[i + 1] + grownBody.elevation!;
      const z = positions[i + 2] + grownBody.z;
      if (Math.abs(y) < 1e-6) bottom.push(Math.hypot(x, z));
      if (Math.hypot(x, z) < 1e-6) middleTop = Math.max(middleTop, y);
    }
    expect(Math.max(...bottom)).toBeCloseTo(45, 3);
    expect(bottom.filter((r) => Math.abs(r - 45) < 1e-3).length).toBeGreaterThanOrEqual(48);
    // The neck still stands on the body: its foot is where the middle of the body's top went.
    expect(neckBox.minY).toBeCloseTo(middleTop, 6);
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

  it("keeps a deformed box small and quick (Antigravity, round 3 of PR #2614)", () => {
    const start = performance.now();
    const result = deformKeepingZones(block(), [block(), core]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.shape.importedMesh!.positions.length / 9).toBeLessThan(20_000);
    expect(performance.now() - start).toBeLessThan(2_000);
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

  // A body of many points (an imported scan) must not overflow the stack when its extent along the plane is worked out.
  it("works out the extent of a body with very many points (Gemini round 1)", () => {
    const flat = scaleShapesByPercent([plate()], 100.0001, "together", noLimit, [plate(), zone()]);
    if (!flat.ok) throw new Error(flat.reason);
    const mesh = flat.patches.find((entry) => entry.id === "plate")!.replace!;
    const source = mesh.importedMesh!.positions;
    // The same plate, its points repeated a hair apart until there are far more than a call can take as arguments.
    const positions: number[] = [];
    for (let copy = 0; positions.length < 3 * 300_000; copy += 1) {
      for (let i = 0; i < source.length; i += 1) positions.push(source[i] + (i % 3 === 1 ? copy * 1e-7 : 0));
    }
    const big = { ...mesh, importedMesh: { ...mesh.importedMesh!, positions } } as WorkplaneShape;
    const scene = [big, zone()];
    const result = stretchPlaneClearOfZones(plane(13), [big], scene)!;
    expect(result.moved).toBe(true);
    expect(result.plane.position).toBeCloseTo(15.01, 2);
  });

  it("keeps a flipped plane's side and says when there is no room beside the zone", () => {
    const scene = [plate(), zone()];
    const flipped = stretchPlaneClearOfZones({ ...plane(-13), normal: [-1, 0, 0] as [number, number, number] }, [scene[0]], scene)!;
    expect(flipped.plane.position).toBeCloseTo(-15.01, 6);
    const wide = [plate(), zone({ x: 0, size: 50, width: 50, depth: 10 })];
    expect(stretchPlaneClearOfZones(plane(0), [wide[0]], wide)).toBeNull();
  });

  // Shortening takes out the stretch after the plane and replacing makes it anew: all of it must miss the zone (x 5..15).
  it("keeps the whole stretch taken out or replaced clear of a zone (Antigravity, round 3 of PR #2614)", () => {
    const scene = [plate(), zone()];
    for (const stretch of [{ length: -12, fill: "cut" }, { length: 12, fill: "replace" }]) {
      // Shortening needs body beyond the 12 mm it takes out: after the zone only 5 mm are left, so it goes before it.
      const after = stretchPlaneClearOfZones(plane(6), [scene[0]], scene, stretch)!;
      expect(after.plane.position).toBeCloseTo(stretch.length < 0 ? -7.01 : 15.01, 6);
      const before = stretchPlaneClearOfZones(plane(-5), [scene[0]], scene, stretch)!;
      expect(before.moved).toBe(true);
      expect(before.plane.position).toBeCloseTo(-7.01, 6);
      expect(stretchPlaneClearOfZones(plane(-10), [scene[0]], scene, stretch)!.moved).toBe(false);
    }
    // A zone in the middle leaves no room for 12 mm out on either side (Antigravity, round 4).
    const middle = [plate(), zone({ x: 0, size: 20, width: 20, depth: 10 })];
    expect(stretchPlaneClearOfZones(plane(0), [middle[0]], middle, { length: -12, fill: "cut" })).toBeNull();
    // Lengthening only draws out the plane's cut: a plane before the zone stays.
    expect(stretchPlaneClearOfZones(plane(-5), [scene[0]], scene, { length: 12, fill: "cut" })!.moved).toBe(false);
  });
});
