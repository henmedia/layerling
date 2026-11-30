import { describe, expect, it } from "vitest";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { closeFlatMeshGaps, closeSmallMeshHoles, type IndexedMesh } from "@/lib/meshHoleFill";

/*
 * Since 1.186 the hole filling welds corners and counts edges in flat lists, and the two tries at a sliver share
 * what they read. The answers are held here as they were with a text per corner and per edge: the same corners,
 * the same triangles in the same order, the same rim first. The sums below were taken from the way it worked
 * before; a sum that changes means an answer changed.
 */

type Face = [number, number, number];

/** The same numbers every run. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** A closed torus of shared corners: quad (i, j) is faces 2 * (i * along + j) and the one after. */
function torus(around: number, along: number): MeshData {
  const vertices: Vec3[] = [];
  const faces: Face[] = [];
  for (let i = 0; i < around; i += 1) {
    for (let j = 0; j < along; j += 1) {
      const u = (i / around) * Math.PI * 2, v = (j / along) * Math.PI * 2;
      vertices.push([(10 + 3 * Math.cos(v)) * Math.cos(u), 3 * Math.sin(v), (10 + 3 * Math.cos(v)) * Math.sin(u)]);
      const a = i * along + j, b = ((i + 1) % around) * along + j, c = ((i + 1) % around) * along + ((j + 1) % along), d = i * along + ((j + 1) % along);
      faces.push([a, b, c], [a, c, d]);
    }
  }
  return { name: "torus", vertices, faces };
}

/** Every triangle with corners of its own. */
function perTriangle(mesh: MeshData): MeshData {
  const vertices: Vec3[] = [];
  const faces: Face[] = [];
  for (const face of mesh.faces) {
    const start = vertices.length;
    for (const corner of face) vertices.push([...mesh.vertices[corner]] as Vec3);
    faces.push([start, start + 1, start + 2]);
  }
  return { name: mesh.name, vertices, faces };
}

const copy = (mesh: MeshData): MeshData => ({ name: mesh.name, vertices: mesh.vertices.map((v) => [...v] as Vec3), faces: mesh.faces.map((f) => [...f] as Face) });
const withoutFaces = (mesh: MeshData, drop: number[]): MeshData => ({ ...mesh, faces: mesh.faces.filter((_, index) => !drop.includes(index)) });

/** The faces of the quads i0..i0+w-1, j0..j0+h-1 of a torus. */
function patch(around: number, along: number, i0: number, j0: number, w: number, h: number) {
  const drop: number[] = [];
  for (let i = 0; i < w; i += 1) for (let j = 0; j < h; j += 1) {
    const quad = ((i0 + i) % around) * along + ((j0 + j) % along);
    drop.push(quad * 2, quad * 2 + 1);
  }
  return drop;
}

/** A slit along row j of a torus, from column i0 over `length` edges: the corners between its tips are doubled, `gap` apart. */
function slit(mesh: MeshData, around: number, along: number, i0: number, j: number, length: number, gap: number): MeshData {
  const out = copy(mesh);
  const twin = new Map<number, number>();
  for (let step = 1; step < length; step += 1) {
    const at = ((i0 + step) % around) * along + j;
    const towards = ((i0 + step) % around) * along + ((j + along - 1) % along);
    const [x, y, z] = out.vertices[at];
    const [tx, ty, tz] = out.vertices[towards];
    const far = Math.hypot(tx - x, ty - y, tz - z) || 1;
    twin.set(at, out.vertices.length);
    out.vertices.push([x + ((tx - x) / far) * gap, y + ((ty - y) / far) * gap, z + ((tz - z) / far) * gap]);
  }
  // The quads of the row before use the slit's corners.
  for (let step = -1; step < length; step += 1) {
    const quad = ((i0 + step + around) % around) * along + ((j + along - 1) % along);
    for (const face of [out.faces[quad * 2], out.faces[quad * 2 + 1]]) for (let corner = 0; corner < 3; corner += 1) face[corner] = twin.get(face[corner]) ?? face[corner];
  }
  return out;
}

/** A third triangle on the edge a-b of face `index`, its third corner on the edge (`off` 0) or beside it; `both`: a second one back to back. */
function fin(mesh: MeshData, index: number, along: number, off: number, both = false): MeshData {
  const out = copy(mesh);
  const [a, b] = out.faces[index];
  const [ax, ay, az] = out.vertices[a];
  const [bx, by, bz] = out.vertices[b];
  const q = out.vertices.length;
  out.vertices.push([ax + (bx - ax) * along + off, ay + (by - ay) * along + off * 0.7, az + (bz - az) * along - off * 0.4]);
  out.faces.push([a, b, q]);
  if (both) out.faces.push([b, a, q]);
  return out;
}

function indexed(mesh: MeshData): IndexedMesh {
  return {
    positions: Float32Array.from(mesh.vertices.flat()),
    normals: new Float32Array(mesh.vertices.length * 3),
    indices: Uint32Array.from(mesh.faces.flat()),
    vertexCount: mesh.vertices.length,
    triangleCount: mesh.faces.length,
  };
}

/** A sum over every number of an answer, in order, -0 apart from 0. */
function sumOf(values: Iterable<number>, start = 2166136261) {
  let sum = start;
  const one = new Float64Array(1);
  const bytes = new Uint8Array(one.buffer);
  for (const value of values) {
    one[0] = value;
    for (const byte of bytes) sum = Math.imul(sum ^ byte, 16777619) >>> 0;
  }
  return sum;
}

function sumOfFill(mesh: MeshData, share?: number) {
  const answer = closeSmallMeshHoles(mesh, share);
  return sumOf([answer.closed, answer.open, answer.mesh === mesh ? 1 : 0, answer.mesh.vertices.length, ...answer.mesh.vertices.flat(), ...answer.mesh.faces.flat()]);
}

function sumOfFlat(mesh: MeshData) {
  const flat = indexed(mesh);
  const answer = closeFlatMeshGaps(flat);
  return sumOf([answer === flat ? 1 : 0, answer.vertexCount, answer.triangleCount, ...answer.positions, ...answer.normals, ...answer.indices]);
}

describe("closing small holes on flat lists", () => {
  it("gives a closed mesh back as it is, corners shared or per triangle", () => {
    const ring = torus(12, 8);
    expect(closeSmallMeshHoles(ring)).toEqual({ mesh: ring, closed: 0, open: 0 });
    expect(closeSmallMeshHoles(ring).mesh).toBe(ring);
    const apart = perTriangle(ring);
    expect(closeSmallMeshHoles(apart).mesh).toBe(apart);
    const empty: MeshData = { name: "", vertices: [], faces: [] };
    expect(closeSmallMeshHoles(empty)).toEqual({ mesh: empty, closed: 0, open: 0 });
  });

  it("caps a missing triangle with the triangle turned round, corners welded in the order they first come", () => {
    const ring = torus(6, 4);
    const open = perTriangle(withoutFaces(ring, [0]));
    const answer = closeSmallMeshHoles(open);
    expect(answer).toMatchObject({ closed: 1, open: 0 });
    // The welded corners are copies, the first of each point.
    expect(answer.mesh.vertices.length).toBe(24);
    expect(answer.mesh.vertices[0]).toEqual(open.vertices[0]);
    expect(answer.mesh.vertices[0]).not.toBe(open.vertices[0]);
    expect(answer.mesh.faces.length).toBe(48);
    // Face 1 of the torus is [0, 5, 1] and comes first now: its corners get the numbers 0, 1, 2. The cap is the missing [0, 4, 5].
    const [a, b, c] = answer.mesh.faces[47];
    const corners = [a, b, c].map((corner) => answer.mesh.vertices[corner]);
    expect(corners).toEqual(expect.arrayContaining([ring.vertices[0], ring.vertices[4], ring.vertices[5]]));
    expect(answer.mesh.faces[0]).toEqual([0, 1, 2]);
  });

  it("leaves a mesh with a triangle on an edge two others share, and takes a stray one without width away", () => {
    const ring = torus(30, 12);
    const wide = fin(ring, 100, 0.5, 0.2);
    expect(closeSmallMeshHoles(wide).mesh).toBe(wide);
    // On the first try: all three corners of the stray triangle lie on bad edges.
    const stray = fin(ring, 100, 0.5, 0);
    const mended = closeSmallMeshHoles(stray);
    expect(mended).toMatchObject({ closed: 0, open: 0 });
    expect(mended.mesh.faces).toEqual(ring.faces);
    // A sliver's answer keeps the caller's own corners.
    expect(mended.mesh.vertices[0]).toBe(stray.vertices[0]);
    // Only on the second try: two back to back, their third corner on no bad edge.
    const flap = fin(ring, 100, 0.5, 0, true);
    const unfolded = closeSmallMeshHoles(flap);
    expect(unfolded.mesh.faces).toEqual(ring.faces);
    const flat = closeFlatMeshGaps(indexed(flap));
    expect(flat.triangleCount).toBe(ring.faces.length);
    expect(Array.from(flat.indices)).toEqual(ring.faces.flat());
  });

  it("closes a slit too long and bent for a cap with a strip between its sides", () => {
    const cut = slit(torus(60, 16), 60, 16, 4, 3, 12, 0.02);
    const answer = closeSmallMeshHoles(cut);
    expect(answer).toMatchObject({ closed: 1, open: 0 });
    // A rim of 24 edges: 22 triangles between the two sides.
    expect(answer.mesh.faces.length).toBe(cut.faces.length + 22);
    expect(closeFlatMeshGaps(indexed(cut)).triangleCount).toBe(cut.faces.length + 22);
    // Wider than a sliver: it stays open.
    const wide = slit(torus(60, 16), 60, 16, 4, 3, 12, 0.4);
    expect(closeSmallMeshHoles(wide)).toMatchObject({ closed: 0, open: 1 });
  });

  it("caps a flat rim of 300,000 edges, too many for one Math.max call", () => {
    const count = 300000;
    const disc: MeshData = { name: "disc", vertices: [[0, 0, 0]], faces: [] };
    for (let i = 0; i < count; i += 1) {
      disc.vertices.push([100 * Math.cos((i / count) * Math.PI * 2), 0, 100 * Math.sin((i / count) * Math.PI * 2)]);
      disc.faces.push([0, 1 + i, 1 + ((i + 1) % count)]);
    }
    expect(closeSmallMeshHoles(disc)).toMatchObject({ closed: 1, open: 0 });
  });

  it("answers as before for holes, slits, stray triangles and random damage", () => {
    const sums: number[] = [];
    for (const shared of [true, false]) {
      const form = (mesh: MeshData) => (shared ? mesh : perTriangle(mesh));
      const ring = torus(40, 24);
      for (const [w, h] of [[1, 1], [2, 1], [3, 3], [10, 10]]) for (const share of [undefined, 0, 0.5]) sums.push(sumOfFill(form(withoutFaces(ring, patch(40, 24, 3, 5, w, h))), share));
      // Holes that touch at a corner, several holes, a slit beside a hole, stray triangles beside a slit.
      sums.push(sumOfFill(form(withoutFaces(ring, [...patch(40, 24, 5, 5, 1, 1), ...patch(40, 24, 6, 6, 1, 1)]))));
      sums.push(sumOfFill(form(withoutFaces(ring, [...patch(40, 24, 1, 1, 2, 2), ...patch(40, 24, 10, 7, 1, 3), 900, 1203]))));
      sums.push(sumOfFlat(form(withoutFaces(ring, [...patch(40, 24, 1, 1, 2, 2), 900, 1203]))));
      const cut = slit(torus(60, 16), 60, 16, 4, 3, 12, 0.02);
      sums.push(sumOfFill(form(cut)), sumOfFlat(form(cut)), sumOfFill(form(withoutFaces(cut, patch(60, 16, 45, 2, 2, 2)))));
      sums.push(sumOfFill(form(fin(cut, 500, 0.5, 0))), sumOfFlat(form(fin(cut, 500, 0.5, 0, true))));
    }
    expect(sums).toEqual(BUILT_SUMS);
  });

  it("answers as before for random damage to random meshes", () => {
    const roll = random(791);
    const pick = (n: number) => Math.floor(roll() * n);
    let sum = 2166136261;
    for (let round = 0; round < 400; round += 1) {
      const around = 5 + pick(10), along = 4 + pick(6);
      let mesh = torus(around, along);
      const damages = 1 + pick(4);
      for (let step = 0; step < damages; step += 1) {
        const what = pick(7);
        const count = mesh.faces.length;
        if (what === 0) mesh = withoutFaces(mesh, [pick(count)]);
        else if (what === 1) mesh = withoutFaces(mesh, patch(around, along, pick(around), pick(along), 1 + pick(3), 1 + pick(3)));
        else if (what === 2) {
          // A corner split: some of its faces get a copy, on the same point or a little way off.
          mesh = copy(mesh);
          const corner = mesh.faces[pick(count)][pick(3)];
          const off = [0, 3e-6, 4e-5, 3e-4, 0.02][pick(5)];
          const twin = mesh.vertices.length;
          const [x, y, z] = mesh.vertices[corner];
          mesh.vertices.push([x + off * (roll() - 0.5), y + off * (roll() - 0.5), z + off * (roll() - 0.5)]);
          mesh.faces = mesh.faces.map((face) => (face.includes(corner) && roll() < 0.5 ? face.map((c) => (c === corner ? twin : c)) as Face : face));
        } else if (what === 3) mesh = { ...mesh, faces: [...mesh.faces, mesh.faces[pick(count)], [mesh.faces[0][0], mesh.faces[0][0], mesh.faces[0][1]]] };
        else if (what === 4) mesh = fin(mesh, pick(count), roll(), roll() < 0.6 ? 0 : 0.01, roll() < 0.4);
        else if (what === 5 && count === around * along * 2) mesh = slit(mesh, around, along, pick(around), pick(along), 2 + pick(around - 3), [3e-5, 0.03, 0.3][pick(3)]);
        else mesh = { ...mesh, faces: [...mesh.faces, [pick(mesh.vertices.length), pick(mesh.vertices.length), pick(mesh.vertices.length)]] };
      }
      if (round % 2 === 1) mesh = perTriangle(mesh);
      sum = sumOf([sumOfFill(mesh, round % 3 === 0 ? 0 : undefined), round % 4 === 0 ? sumOfFlat(mesh) : 0], sum);
    }
    expect(sum).toBe(RANDOM_SUM);
  });
});

const BUILT_SUMS = [
  2708414661, 2708414661, 2708414661, 2046365577, 2046365577, 2046365577, 2084001992, 2084001992, 112581012, 3009400076,
  3009400076, 3009400076, 2949786801, 3304601506, 742215923, 2314323960, 108159738, 2958697914, 1792554113, 250624797,
  992512273, 992512273, 992512273, 4273740849, 4273740849, 4273740849, 3764562335, 3764562335, 2150055320, 3825923120,
  3825923120, 3825923120, 3972296267, 2151705460, 3299798035, 612939642, 1399642940, 358436266, 763533091, 946904674,
];
const RANDOM_SUM = 1011526138;
