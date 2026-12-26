import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection, faceReadPositions } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { magnetPocketMeasures, normalizeMagnetPocketSpec, type MagnetPocketSpec } from "@/lib/magnetPocket";
import { checkMagnetPartner, findMagnetPartner, findMagnetPartnerSpot, groupMagnetPartner, magnetInsertSpec, makeMagnetPocketHole, makeMagnetPocketHoles, readMagnetFace } from "@/lib/magnetPocketGeometry";
import { placementPatchForNewShape } from "@/lib/placementWorkplane";
import { measureThreadInsert } from "@/lib/threadInsertGeometry";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/*
 * The Magnet pocket tool on two parts of a joint standing where they fit: a lower block and an upper one resting on it.
 * The pocket goes into the lower block's top at the picked spot, the part that meets it there is found, and the same
 * pocket goes into its bottom facing it. Cut in the kernel, each part loses exactly its pocket and glue well, and the
 * two magnets meet across the joint.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: ManifoldToplevel;

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = (await kernel.runtime) as ManifoldToplevel;
});

const base = { color: "#fff", x: 0, z: 0, size: 30, rotation: 0, locked: false, hidden: false } as const;
const block = (id: string, elevation: number): WorkplaneShape => ({ ...base, id, name: id, kind: "box", elevation, width: 30, depth: 30, height: 10 } as WorkplaneShape);

/** A block's triangles in the scene, as the tool reads them: 30 × 10 × 30 standing at `elevation`, `dx` along x. */
function triangles(elevation: number, dx = 0) {
  const geometry = new THREE.BoxGeometry(30, 10, 30).toNonIndexed();
  geometry.translate(dx, elevation + 5, 0);
  return Array.from(geometry.getAttribute("position").array as Float32Array);
}

function solidOf(shape: WorkplaneShape, created: ManifoldSolid[]) {
  const mesh = meshForShape(shape);
  const made = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertices.flat()), triVerts: new Uint32Array(mesh.faces.flat()), tolerance: 1e-4 });
  made.merge();
  const solid = runtime.Manifold.ofMesh(made);
  created.push(solid);
  return solid;
}

const dispose = (values: { delete?: () => void }[]) => Array.from(new Set(values)).forEach((value) => value.delete?.());

describe("the magnet pocket tool on a joint", () => {
  const spec = normalizeMagnetPocketSpec({ diameter: 5, height: 2, gap: 0.1, well: true });
  const measures = magnetPocketMeasures(spec);
  const spot = { x: 4, y: 10, z: -3 };
  const up = { x: 0, y: 1, z: 0 };

  it("finds the part resting on the face, and its bottom facing the spot", () => {
    const found = findMagnetPartnerSpot(triangles(10), spot, up);
    expect(found).not.toBeNull();
    expect(found!.point.x).toBeCloseTo(4, 6);
    expect(found!.point.y).toBeCloseTo(10, 6);
    expect(found!.point.z).toBeCloseTo(-3, 6);
    expect(found!.normal).toEqual({ x: -0, y: -1, z: -0 });
    expect(found!.distance).toBeCloseTo(0, 6);
    // A part printed a little apart still counts; one well away, or only beside the spot, does not.
    expect(findMagnetPartnerSpot(triangles(10.6), spot, up)?.distance).toBeCloseTo(0.6, 6);
    expect(findMagnetPartnerSpot(triangles(12), spot, up)).toBeNull();
    expect(findMagnetPartnerSpot(triangles(10, 40), spot, up)).toBeNull();
    // The part's own top faces away from it: a part below the face is not its partner.
    expect(findMagnetPartnerSpot(triangles(0), spot, up)).toBeNull();
  });

  it("cuts the same pocket and well into both parts, facing each other, so the magnets meet", async () => {
    const lower = block("lower", 0);
    const upper = block("upper", 10);
    const readLower = readHolePatternFace(triangles(0), spot, up);
    if (!readLower.ok) throw new Error("no face");
    const insert = magnetInsertSpec(spec);
    expect(measureThreadInsert(readLower.face, insert).allowed).toBe(true);
    const partner = findMagnetPartnerSpot(triangles(10), readLower.face.workplane.origin, readLower.face.workplane.normal)!;
    const readUpper = readHolePatternFace(triangles(10), partner.point, partner.normal);
    if (!readUpper.ok) throw new Error("no partner face");
    expect(measureThreadInsert(readUpper.face, insert).allowed).toBe(true);
    const holeLower = makeMagnetPocketHole(readLower.face, spec);
    const holeUpper = makeMagnetPocketHole(readUpper.face, spec);
    expect(holeLower.kind).toBe("counterbore");
    expect(holeLower.hole).toBe(true);
    expect(holeLower.screwHoleShaft).toBeCloseTo(measures.wellDiameter, 6);
    const created: ManifoldSolid[] = [];
    const built = async (parts: WorkplaneShape[]) => {
      const result = await buildGroupedShapeFromSelection(parts, 500_000);
      if (!result.group) throw new Error("no group");
      return solidOf(result.group, created);
    };
    const cutLower = await built([lower, holeLower]);
    const cutUpper = await built([upper, holeUpper]);
    const pocketAndWell = Math.PI * ((measures.pocketDiameter / 2) ** 2 * measures.pocketDepth + (measures.wellDiameter / 2) ** 2 * measures.wellDepth);
    for (const solid of [cutLower, cutUpper]) {
      expect(solid.status()).toBe("NoError");
      expect(30 * 30 * 10 - solid.volume()).toBeGreaterThan(pocketAndWell * 0.97);
      expect(30 * 30 * 10 - solid.volume()).toBeLessThan(pocketAndWell * 1.03);
    }
    // A 5 × 2 magnet on the floor of each pocket touches neither part, and the two meet 0.4 mm apart across the joint.
    const magnet = (bottom: number) => {
      const disc = runtime.Manifold.cylinder(2, 2.5, 2.5, 64);
      created.push(disc);
      const placed = disc.transform([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 4, bottom, -3, 1]);
      created.push(placed);
      return placed;
    };
    const inLower = cutLower.intersect(magnet(10 - measures.pocketDepth + 0.01));
    const inUpper = cutUpper.intersect(magnet(10 + measures.pocketDepth - 2 - 0.01));
    created.push(inLower, inUpper);
    expect(inLower.volume()).toBeLessThan(1e-3);
    expect(inUpper.volume()).toBeLessThan(1e-3);
    expect(2 * (measures.pocketDepth - spec.height)).toBeCloseTo(0.4, 6);
    dispose(created);
  });

  it("blocks a pocket where the part is too thin for it", () => {
    // A 2 mm plate: no room for a 2.2 mm pocket.
    const geometry = new THREE.BoxGeometry(30, 2, 30).toNonIndexed();
    geometry.translate(0, 1, 0);
    const read = readHolePatternFace(Array.from(geometry.getAttribute("position").array as Float32Array), { x: 0, y: 2, z: 0 }, up);
    if (!read.ok) throw new Error("no face");
    const measured = measureThreadInsert(read.face, magnetInsertSpec(spec));
    expect(measured.allowed).toBe(false);
    expect(measured.depthShort).toBe(true);
  });
});

/*
 * A pin standing on a base with nothing between them, the magnet in the middle of its round foot: the pin was said to have
 * no material there. Found, checked and cut as the window and the AI's command do it, each part must lose the pocket and
 * its glue well and nothing else, on one line through both, as deep as asked.
 */
describe("the magnet pocket tool on a pin standing on its base", () => {
  const part = (id: string, extra: Partial<WorkplaneShape>) => canonicalizeShape({ ...base, id, name: id, kind: "box", elevation: 0, width: 44, depth: 44, height: 12, ...extra } as WorkplaneShape);
  const pinOf = (extra: Partial<WorkplaneShape> = {}) => part("pin", { kind: "cylinder", width: 28, depth: 28, size: 28, height: 20, elevation: 12, ...extra });
  const top = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3(1, 0, 0);
  const turned = { rotation: 20, rotationX: 41, rotationZ: -17, x: 13.7, z: -8.2, elevation: 21.3 };

  it.each([
    ["with nothing between them", {}, top, "base", 0, {}, false],
    ["a hair into each other", {}, top, "base", -0.01, {}, false],
    ["a hair apart", {}, top, "base", 0.01, {}, false],
    ["0.4 mm apart, the pin hidden", {}, top, "base", 0.4, {}, true],
    ["picked on the pin's foot", {}, top, "pin", 0, {}, false],
    ["six-sided", {}, top, "base", 0, { shape: "hex" }, false],
    ["without a glue well, a small one", {}, top, "base", 0, { diameter: 4, height: 2, well: false }, false],
    ["on a base turned every way", turned, top, "base", 0, {}, true],
    ["six-sided on a base turned every way, picked on the pin", turned, top, "pin", 0, { shape: "hex" }, false],
    ["on a side wall of the base", {}, side, "base", 0, { diameter: 6, height: 2 }, false],
    ["on a side wall of a base turned every way", turned, side, "base", 0, { diameter: 6, height: 2, shape: "hex" }, false],
  ] as [string, Partial<WorkplaneShape>, THREE.Vector3, "base" | "pin", number, Partial<MagnetPocketSpec>, boolean][])("%s", async (_name, turn, way, picked, gap, size, hidden) => {
    const spec = normalizeMagnetPocketSpec({ diameter: 10, height: 3, ...size });
    const measures = magnetPocketMeasures(spec);
    const insert = magnetInsertSpec(spec);
    const lower = part("base", turn);
    const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(...[turn.rotationX ?? 0, turn.rotation ?? 0, turn.rotationZ ?? 0].map(THREE.MathUtils.degToRad) as [number, number, number], "XYZ"));
    const out = way.clone().applyQuaternion(quaternion);
    const joint = new THREE.Vector3(lower.x, (lower.elevation ?? 0) + 6, lower.z).addScaledVector(out, way === top ? 6 : 22);
    const faceAt = async (shape: WorkplaneShape, point: THREE.Vector3, normal: THREE.Vector3) => {
      const read = readMagnetFace(await faceReadPositions(shape), point, normal);
      if (!read.ok) throw new Error(`no face: ${read.reason}`);
      return read.face;
    };
    const lowerFace = await faceAt(lower, joint, out);
    const foot = joint.clone().addScaledVector(out, gap);
    const upper = canonicalizeShape({ ...pinOf({ hidden }), ...placementPatchForNewShape(pinOf(), lowerFace.workplane, foot) });
    const [source, other] = picked === "base" ? [lower, upper] : [upper, lower];
    const face = picked === "base" ? lowerFace : await faceAt(upper, foot, out.clone().negate());
    expect(measureThreadInsert(face, insert).allowed).toBe(true);
    const partner = await findMagnetPartner([lower, upper], source.id, face, faceReadPositions);
    if (partner?.state !== "found") throw new Error("no partner");
    expect(partner.shape.id).toBe(other.id);
    expect(checkMagnetPartner(partner.shape, partner.face, insert).allowed).toBe(true);

    const build = (parts: WorkplaneShape[]) => buildGroupedShapeFromSelection(parts, 500_000);
    const cut = await build([source, ...makeMagnetPocketHoles(face, spec)]);
    const cutOther = await groupMagnetPartner(partner.shape, makeMagnetPocketHoles(partner.face, spec), build);
    expect(Boolean(cutOther.group?.hidden)).toBe(hidden);
    const created: ManifoldSolid[] = [];
    const [across, along] = [new THREE.Vector3(0, 0, 1), side.clone().cross(way).lengthSq() > 0.5 ? side.clone() : top.clone()].map((axis) => axis.applyQuaternion(quaternion));
    for (const [before, group, from, into] of [[source, cut.group, picked === "base" ? joint : foot, picked === "base" ? -1 : 1], [other, cutOther.group, picked === "base" ? foot : joint, picked === "base" ? 1 : -1]] as const) {
      if (!group) throw new Error("no group");
      const whole = solidOf({ ...before, hidden: false }, created);
      const after = solidOf({ ...group, hidden: false }, created);
      expect(after.status()).toBe("NoError");
      const gone = whole.subtract(after);
      // Round the spot, from 2 micrometres below the face: a group's corners are kept to a ten-thousandth, which leaves a
      // skin that thin all over the body.
      const direction = out.clone().multiplyScalar(into);
      const placed = new THREE.Matrix4().compose(from.clone().addScaledVector(direction, 0.002), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction), new THREE.Vector3(1, 1, 1));
      const room = runtime.Manifold.cylinder(9, measures.pocketWidest / 2 + 0.5, measures.pocketWidest / 2 + 0.5, 64);
      const around = room.transform(placed.toArray() as Parameters<typeof room.transform>[0]);
      const removed = gone.intersect(around);
      created.push(gone, room, around, removed);
      // Nothing is gone or added anywhere else.
      expect(gone.volume() - removed.volume()).toBeLessThan(0.6);
      expect(Math.abs(whole.volume() - after.volume() - removed.volume())).toBeLessThan(0.6);
      const area = spec.shape === "hex" ? (Math.sqrt(3) / 2) * measures.pocketDiameter ** 2 : Math.PI * (measures.pocketDiameter / 2) ** 2;
      const volume = area * measures.pocketDepth + Math.PI * (measures.wellDiameter / 2) ** 2 * measures.wellDepth;
      expect(removed.volume() / volume).toBeGreaterThan(0.98);
      expect(removed.volume() / volume).toBeLessThan(1.005);
      // It starts at the joint, goes straight into this part and lies on the one line through both.
      const mesh = removed.getMesh();
      const reach = (axis: THREE.Vector3) => {
        const values = [];
        for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) values.push(new THREE.Vector3(mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]).sub(from).dot(axis));
        return [Math.min(...values), Math.max(...values)];
      };
      const [near, far] = reach(direction);
      expect(Math.abs(near)).toBeLessThan(0.006);
      expect(Math.abs(far - measures.totalDepth)).toBeLessThan(0.006);
      for (const axis of [across, along]) {
        const [low, high] = reach(axis);
        expect(Math.abs(low + high) / 2).toBeLessThan(0.02);
        expect(high - low).toBeGreaterThan(measures.pocketDiameter * 0.99);
        expect(high - low).toBeLessThan(measures.pocketWidest + 0.02);
      }
    }
    dispose(created);
  });
});
