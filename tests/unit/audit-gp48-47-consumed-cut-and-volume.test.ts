import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/lib/workplaneShapes";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function signedVolumePositions(positions: ArrayLike<number>): number {
  let vol = 0;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return Math.abs(vol);
}

function meshDataToPositions(mesh: { vertices: [number, number, number][]; faces: [number, number, number][] }): Float32Array {
  const out = new Float32Array(mesh.faces.length * 9);
  let k = 0;
  for (const [a, b, c] of mesh.faces) {
    const va = mesh.vertices[a], vb = mesh.vertices[b], vc = mesh.vertices[c];
    out[k++] = va[0]; out[k++] = va[1]; out[k++] = va[2];
    out[k++] = vb[0]; out[k++] = vb[1]; out[k++] = vb[2];
    out[k++] = vc[0]; out[k++] = vc[1]; out[k++] = vc[2];
  }
  return out;
}

function bakeAsImported(shape: WorkplaneShape, id: string): WorkplaneShape {
  const mesh = meshForShape(shape);
  const positions = meshDataToPositions(mesh);
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i + 2 < positions.length; i += 3) {
    minX = Math.min(minX, positions[i]);
    minY = Math.min(minY, positions[i + 1]);
    minZ = Math.min(minZ, positions[i + 2]);
    maxX = Math.max(maxX, positions[i]);
    maxY = Math.max(maxY, positions[i + 1]);
    maxZ = Math.max(maxZ, positions[i + 2]);
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const centered = new Float32Array(positions.length);
  for (let i = 0; i + 2 < positions.length; i += 3) {
    centered[i] = positions[i] - cx;
    centered[i + 1] = positions[i + 1] - minY;
    centered[i + 2] = positions[i + 2] - cz;
  }
  const w = maxX - minX;
  const h = maxY - minY;
  const d = maxZ - minZ;
  return {
    id,
    name: id,
    kind: "box",
    color: shape.color,
    hole: shape.hole,
    x: cx,
    z: cz,
    elevation: minY,
    width: w,
    depth: d,
    height: h,
    size: Math.max(w, d),
    rotation: 0,
    importedMesh: {
      sourceFormat: "stl",
      sourceName: `${id}.stl`,
      triangleCount: mesh.faces.length,
      positions: Array.from(centered),
      baseWidth: w,
      baseDepth: d,
      baseHeight: h,
    },
  };
}

function makeShape(
  id: string,
  kind: "box" | "cylinder" | "sphere" | "cone" | "wedge",
  x: number,
  z: number,
  elevation: number,
  w: number,
  d: number,
  h: number,
  opts: Partial<WorkplaneShape> = {},
): WorkplaneShape {
  return {
    id,
    name: id,
    kind,
    color: opts.hole ? "#f97316" : "#38bdf8",
    x,
    z,
    elevation,
    width: w,
    depth: d,
    height: h,
    size: Math.max(w, d),
    rotation: 0,
    ...opts,
  };
}

async function exactManifoldDiffVolume(solid: WorkplaneShape, hole: WorkplaneShape) {
  const runtime = await getManifoldRuntime();
  const toManifold = (shape: WorkplaneShape) => {
    const mesh = meshForShape(shape);
    const vertProperties = new Float32Array(mesh.vertices.length * 3);
    for (let i = 0; i < mesh.vertices.length; i++) {
      vertProperties[i * 3] = mesh.vertices[i][0];
      vertProperties[i * 3 + 1] = mesh.vertices[i][1];
      vertProperties[i * 3 + 2] = mesh.vertices[i][2];
    }
    const triVerts = new Uint32Array(mesh.faces.length * 3);
    for (let i = 0; i < mesh.faces.length; i++) {
      triVerts[i * 3] = mesh.faces[i][0];
      triVerts[i * 3 + 1] = mesh.faces[i][1];
      triVerts[i * 3 + 2] = mesh.faces[i][2];
    }
    const m = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
    m.merge();
    return new runtime.Manifold(m);
  };
  const sm = toManifold(solid);
  const hm = toManifold(hole);
  const diff = sm.subtract(hm);
  const solidVol = sm.volume();
  const diffVol = diff.volume();
  diff.delete();
  hm.delete();
  sm.delete();
  return { solidVol, diffVol };
}

describe("GP48-47: consumed Manifold cuts and 210 random solid/hole volume checks", () => {
  it("reports consumed instead of falling back to tilted coplanar rescue when an imported hole consumes an imported solid", async () => {
    for (const kind of ["box", "sphere", "wedge"] as const) {
      const solid = bakeAsImported(makeShape(`s-${kind}`, kind, 0, 0, 0, 22, 16, 14), `imp-s-${kind}`);
      const hole = bakeAsImported(makeShape(`h-${kind}`, kind, 0, 0, 0, 22, 16, 14, { hole: true }), `imp-h-${kind}`);
      const result = await buildGroupedShapeFromSelection([solid, hole], 400_000);
      expect(result.group, `${kind} must not return a phantom rescue sliver`).toBeNull();
      expect(result.consumed, `${kind} must report consumed`).toBe(true);
    }
  });

  it("never shows false cutNotClean or loses cuts across 210 random solid/hole pairs (7 placement categories)", async () => {
    const rng = mulberry32(20261231);
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
    const rand = (min: number, max: number) => min + rng() * (max - min);
    const kinds = ["box", "cylinder", "sphere", "cone"] as const;

    const hollowBuilt = await buildGroupedShapeFromSelection(
      [
        makeShape("outer", "box", 0, 0, 0, 40, 40, 30),
        makeShape("inner", "box", 0, 0, 3, 32, 32, 24, { hole: true }),
      ],
      400_000,
    );
    expect(hollowBuilt.group).not.toBeNull();
    const hollowBase: WorkplaneShape = {
      ...hollowBuilt.group!,
      id: "hollow-box",
      name: "Hollow box",
      groupedShapes: undefined,
      groupedBaseWidth: undefined,
      groupedBaseDepth: undefined,
      groupedBaseHeight: undefined,
    };

    const categories = [
      "touch-face",
      "touch-edge",
      "touch-point",
      "inside-cavity",
      "partly-in",
      "hole-larger",
      "disjoint",
    ] as const;

    let checked = 0;
    for (const cat of categories) {
      for (let i = 0; i < 30; i++) {
        checked++;
        const importedSolid = rng() < 0.4;
        const importedHole = rng() < 0.35;
        const sKind = cat === "touch-face" || cat === "touch-edge" || cat === "touch-point" ? "box" : pick(kinds);
        const hKind = cat === "touch-face" || cat === "touch-edge" || cat === "touch-point"
          ? (rng() < 0.6 ? "box" : "cylinder")
          : pick(kinds);

        const sw = Math.round(rand(12, 36) * 2) / 2;
        const sd = Math.round(rand(12, 36) * 2) / 2;
        const sh = Math.round(rand(12, 36) * 2) / 2;
        const hw = Math.round(rand(6, 20) * 2) / 2;
        const hd = hKind === "box" ? Math.round(rand(6, 20) * 2) / 2 : hw;
        const hh = Math.round(rand(6, 20) * 2) / 2;

        let solid: WorkplaneShape;
        let hole: WorkplaneShape;

        if (cat === "inside-cavity") {
          solid = { ...hollowBase, id: `s-${checked}` };
          const cw = Math.round(rand(4, 24) * 2) / 2;
          const cd = hKind === "box" ? Math.round(rand(4, 24) * 2) / 2 : cw;
          const ch = Math.round(rand(4, 18) * 2) / 2;
          const maxOx = Math.max(0, 15 - cw / 2);
          const maxOz = Math.max(0, 15 - cd / 2);
          const maxOy = Math.max(0, 22 - ch);
          hole = makeShape(`h-${checked}`, hKind, rand(-maxOx, maxOx), rand(-maxOz, maxOz), 4 + rand(0, maxOy), cw, cd, ch, {
            hole: true,
            rotation: rng() < 0.4 ? Math.round(rand(0, 90)) : 0,
            rotationX: rng() < 0.3 ? Math.round(rand(0, 90)) : 0,
          });
        } else {
          solid = makeShape(`s-${checked}`, sKind, 0, 0, 0, sw, sd, sh, {
            rotation: cat === "partly-in" || cat === "hole-larger" || cat === "disjoint" ? (rng() < 0.3 ? Math.round(rand(0, 90)) : 0) : 0,
          });
          if (cat === "touch-face") {
            const side = i % 3;
            hole = side === 0
              ? makeShape(`h-${checked}`, hKind, sw / 2 + hw / 2, rand(-sd / 4, sd / 4), rand(0, Math.max(0, sh - hh)), hw, hd, hh, { hole: true })
              : side === 1
                ? makeShape(`h-${checked}`, hKind, rand(-sw / 4, sw / 4), rand(-sd / 4, sd / 4), sh, hw, hd, hh, { hole: true })
                : makeShape(`h-${checked}`, hKind, rand(-sw / 4, sw / 4), sd / 2 + hd / 2, rand(0, Math.max(0, sh - hh)), hw, hd, hh, { hole: true });
          } else if (cat === "touch-edge") {
            hole = makeShape(`h-${checked}`, "box", sw / 2 + hw / 2, sd / 2 + hd / 2, rand(0, Math.max(0, sh - hh)), hw, hd, hh, { hole: true });
          } else if (cat === "touch-point") {
            hole = makeShape(`h-${checked}`, "box", sw / 2 + hw / 2, sd / 2 + hd / 2, sh, hw, hd, hh, { hole: true });
          } else if (cat === "partly-in") {
            hole = makeShape(`h-${checked}`, hKind, rand(-sw * 0.4, sw * 0.4), rand(-sd * 0.4, sd * 0.4), rand(-2, sh * 0.6), hw, hd, hh, {
              hole: true,
              rotation: rng() < 0.5 ? Math.round(rand(0, 90)) : 0,
              rotationX: rng() < 0.35 ? Math.round(rand(0, 90)) : 0,
            });
          } else if (cat === "hole-larger") {
            const margin = rand(2, 12);
            const big = Math.max(sw, sd, sh) * 1.6 + margin;
            hole = makeShape(`h-${checked}`, pick(["box", "cylinder", "sphere"] as const), 0, 0, -margin - 4, big, big, big + 8, {
              hole: true,
              rotation: rng() < 0.5 ? Math.round(rand(0, 90)) : 0,
            });
          } else {
            hole = makeShape(`h-${checked}`, hKind, sw / 2 + hw / 2 + rand(2, 15), rand(-20, 20), rand(0, 20), hw, hd, hh, {
              hole: true,
              rotation: rng() < 0.5 ? Math.round(rand(0, 90)) : 0,
            });
          }
        }

        if (cat !== "inside-cavity" && importedSolid) solid = bakeAsImported(solid, `imp-s-${checked}`);
        if (importedHole) hole = bakeAsImported(hole, `imp-h-${checked}`);

        const truth = await exactManifoldDiffVolume(solid, hole);
        const res = await buildGroupedShapeFromSelection([solid, hole], 400_000);

        expect(Boolean(res.group) || res.consumed, `case ${checked} (${cat}) failed with: ${res.failureNotice}`).toBe(true);
        if (res.group) {
          const actualVol = signedVolumePositions(meshDataToPositions(meshForShape(res.group)));
          const volTol = Math.max(0.25, truth.solidVol * 0.01);
          expect(Math.abs(actualVol - truth.diffVol), `case ${checked} (${cat}) volume mismatch`).toBeLessThanOrEqual(volTol);
        } else {
          expect(truth.diffVol, `case ${checked} (${cat}) false consumed`).toBeLessThanOrEqual(0.5);
        }
      }
    }
    expect(checked).toBe(210);
  });
});
