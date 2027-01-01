// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildGroupedShapeFromSelection, groupedShape, manifoldFromMeshData } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase, transformMesh, type MeshData } from "@/lib/editorMeshCore";
import { drawnMeshVolume, meshWithShellsApart } from "@/lib/touchingShells";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type Solid = ReturnType<typeof manifoldFromMeshData>;
type Block = [number, number, number, number, number, number];

/** Chance that is the same in every run. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const shape = (id: string, kind: string, width: number, depth: number, height: number, x: number, z: number, elevation: number, more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ id, name: id, kind, color: "#ff0000", x, z, elevation, size: width, width, depth, height, rotation: 0, ...more } as WorkplaneShape);

/** Where a body lies in the world, as a matrix. */
function frameOf(body: WorkplaneShape) {
  const [o, x, y, z] = transformMesh({ name: "frame", vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], faces: [] }, body).vertices.map((point) => new THREE.Vector3(...point));
  return new THREE.Matrix4().makeBasis(x.sub(o), y.sub(o), z.sub(o)).setPosition(o);
}

/** A block divided into parts that touch over whole faces and over parts of them, turned, with two holes to cut one after the other. */
function scene(seed: number) {
  const next = seeded(seed);
  const between = (low: number, high: number) => Math.round((low + next() * (high - low)) * 10) / 10;
  let blocks: Block[] = [[0, 0, 0, between(20, 60), between(10, 40), between(20, 60)]];
  const wanted = 2 + Math.floor(next() * 12);
  for (let round = 0; round < 60 && blocks.length < wanted; round += 1) {
    const index = Math.floor(next() * blocks.length);
    const block = blocks[index];
    const axis = Math.floor(next() * 3);
    const length = block[axis + 3] - block[axis];
    if (length < 4) continue;
    const at = Math.round((block[axis] + length * (0.25 + next() * 0.5)) * 10) / 10;
    const [low, high] = [[...block] as Block, [...block] as Block];
    low[axis + 3] = at;
    high[axis] = at;
    blocks.splice(index, 1, low, high);
  }
  blocks = blocks.filter((_, index) => index < 2 || next() > 0.2);
  const parts = blocks.map(([x, y, z, x2, y2, z2], index) => shape(`part-${index}`, "box", x2 - x, z2 - z, y2 - y, (x + x2) / 2 - 20, (z + z2) / 2 - 20, y));
  if (next() < 0.4) {
    const [x, , z, x2, y2, z2] = blocks[0];
    const width = Math.min(x2 - x, z2 - z) * 0.6;
    if (width > 2 && !blocks.some((other) => other[1] >= y2 - 1e-9)) parts.push(shape("rod", "cylinder", width, width, 6, (x + x2) / 2 - 20, (z + z2) / 2 - 20, y2, { sides: 24 }));
  }
  const tilted = seed % 3 === 1;
  const rotation = Math.round(next() * 359);
  const rotationX = tilted ? Math.round(next() * 80 - 40) : 0;
  const rotationZ = tilted && next() < 0.7 ? Math.round(next() * 80 - 40) : 0;
  const group = canonicalizeShape({ ...groupedShape(parts)!, ...(next() < 0.5 ? { groupOperation: "bundle" as const } : {}) });

  let selection: WorkplaneShape[];
  let meshes: MeshData[];
  if (seed % 3 < 2) {
    const turned = canonicalizeShape({ ...group, rotation, rotationX, rotationZ });
    const level = { ...turned, rotation: 0, rotationX: 0, rotationZ: 0 };
    const turn = frameOf(turned).multiply(frameOf(level).invert());
    selection = [turned];
    meshes = parts.map((part) => {
      const mesh = meshForShape(part);
      return { ...mesh, vertices: mesh.vertices.map((point) => new THREE.Vector3(...point).applyMatrix4(turn).toArray()) };
    });
  } else {
    // Each part turned on its own, all by the same angle.
    const [cos, sin] = [Math.cos((rotation * Math.PI) / 180), Math.sin((rotation * Math.PI) / 180)];
    selection = parts.map((part) => canonicalizeShape({ ...part, x: part.x * cos + part.z * sin, z: -part.x * sin + part.z * cos, rotation }));
    meshes = selection.map((part) => meshForShape(part));
  }
  const box = new THREE.Box3().setFromPoints(meshes.flatMap((mesh) => mesh.vertices.map((point) => new THREE.Vector3(...point))));
  const middle = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const hole = (id: string, aside: number) => {
    const width = between(2, 10);
    const depth = between(2, 10);
    const through = next() < 0.6;
    const round = next() < 0.2;
    const far = next() < 0.25;
    return shape(id, round ? "cylinder" : "box", width, round ? width : depth, through ? size.y + 20 : between(4, 20),
      far ? aside : middle.x + (next() - 0.5) * size.x * 0.7, middle.z + (next() - 0.5) * size.z * 0.7, through ? box.min.y - 10 : middle.y,
      { rotation: next() < 0.5 ? rotation : Math.round(next() * 359), sides: 24, hole: !far });
  };
  return { selection, meshes, cutters: [hole("first", 300), hole("second", 340)] as const };
}

/** What the group should hold after each of the two steps, part by part, and what it holds: as drawn and as read back. */
async function volumes(seed: number) {
  const runtime = await getManifoldRuntime();
  const { selection, meshes, cutters } = scene(seed);
  const made: Solid[] = [];
  const keep = (solid: Solid) => {
    made.push(solid);
    return solid;
  };
  try {
    const parts = meshes.map((mesh) => keep(manifoldFromMeshData(runtime, mesh)));
    const tools = cutters.map((cutter) => keep(manifoldFromMeshData(runtime, meshForShape({ ...cutter, hole: false }))));
    const common = (...with_: Solid[]) => parts.reduce((sum, part) => sum + with_.reduce((at, tool) => keep(at.intersect(tool)), part).volume(), 0);
    const expected: number[] = [];
    let volume = parts.reduce((sum, part) => sum + part.volume(), 0);
    cutters.forEach((cutter, index) => {
      if (!cutter.hole) volume += tools[index].volume();
      else volume -= common(tools[index]) - (index === 1 && cutters[0].hole ? common(tools[0], tools[1]) : 0);
      expected.push(volume);
    });
    const found: { drawn: number; read: number }[] = [];
    let bodies = selection;
    for (const cutter of cutters) {
      const { group } = await buildGroupedShapeFromSelection([...bodies, cutter], 500_000);
      const mesh = meshForShape(group!);
      found.push({ drawn: drawnMeshVolume(mesh), read: keep(manifoldFromMeshData(runtime, mesh)).volume() });
      bodies = [canonicalizeShape(group!)];
    }
    return { expected, found };
  } finally {
    made.forEach((solid) => solid.delete());
  }
}

/** Scenes that lost up to a twelfth of a body: some when the cut body was read again, some in the cut itself. */
const READ = [10, 40, 124, 163, 168, 178, 199, 249, 268, 331];
const CUT = [5, 67, 133, 147, 188, 748, 965, 2330, 2510, 2762];

async function lossesOf(seeds: readonly number[]) {
  const lost: string[] = [];
  for (const seed of seeds) {
    const { expected, found } = await volumes(seed);
    expected.forEach((volume, step) => {
      const { drawn, read } = found[step];
      // A hole is cut half a thousandth wider than it is drawn, which makes up to 2 mm³ here.
      for (const [name, is] of [["drawn", drawn], ["read", read]] as const) {
        if (Math.abs(is - volume) > 2 + volume * 1.5e-4) lost.push(`${seed}, cut ${step + 1}, ${name}: ${is.toFixed(1)} of ${volume.toFixed(1)}`);
      }
    });
  }
  return lost;
}

describe("audit gp55-43: turned groups of parts that touch", () => {
  beforeAll(() => setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href));

  it("keep their volume when the cut group is read again", async () => {
    expect(await lossesOf(READ)).toEqual([]);
  }, 60_000);

  it("lose nothing beside the hole in a second cut", async () => {
    expect(await lossesOf(CUT)).toEqual([]);
  }, 60_000);

  it("gives each pair of faces an edge of its own where a body touches itself", async () => {
    const { Manifold } = await getManifoldRuntime();
    // Two posts that meet along one upright edge, between a floor and a roof: one body, which meets itself there.
    const made = [
      Manifold.cube([20, 20, 5]), Manifold.cube([20, 20, 5]).translate([0, 0, 15]),
      Manifold.cube([10, 10, 10]).translate([0, 0, 5]), Manifold.cube([10, 10, 10]).translate([10, 10, 5]),
    ];
    const body = Manifold.union(made);
    const { numProp, vertProperties, triVerts } = body.getMesh();
    const mesh: MeshData = { name: "posts", vertices: [], faces: [] };
    for (let at = 0; at < vertProperties.length; at += numProp) mesh.vertices.push([vertProperties[at], vertProperties[at + 1], vertProperties[at + 2]]);
    for (let at = 0; at < triVerts.length; at += 3) mesh.faces.push([triVerts[at], triVerts[at + 1], triVerts[at + 2]]);
    [...made, body].forEach((solid) => solid.delete());

    const edgeUses = ({ faces }: MeshData) => {
      const uses = new Map<string, number>();
      faces.forEach((face) => face.forEach((from, side) => {
        const key = [from, face[(side + 1) % 3]].sort((a, b) => a - b).join();
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }));
      return [...new Set(uses.values())].sort();
    };
    const joined = meshWithShellsApart(mesh)!;
    expect(edgeUses(joined)).toEqual([2, 4]);
    const apart = meshWithShellsApart(mesh, false, true)!;
    expect(edgeUses(apart)).toEqual([2]);
    expect(apart.faces).toHaveLength(joined.faces.length + 2);
    expect(drawnMeshVolume(apart)).toBeCloseTo(6000, 6);
  });
});
