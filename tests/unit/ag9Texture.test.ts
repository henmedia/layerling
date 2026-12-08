import { describe, expect, it } from "vitest";
import { surfaceTextureFaceIds, surfaceTextureFacePick } from "@/lib/surfaceTexture";
import { base64ToBytes, bytesToBase64, normalizeSurfaceTextureOwnImage } from "@/lib/surfaceTextureImages";
import { faceCross, type SurfaceBase } from "@/lib/surfaceTextureMesh";
import { BARK_KINDS, barkValue, WOOD_KINDS, woodFrame, woodValue } from "@/lib/surfaceTextureWood";

/*
 * The surface texture on large bodies (Antigravity round 9, point 20), quicker with the very same result:
 * - "Pick faces" numbers the faces from flat lists per edge and per corner, each pair of triangles looked at once (a
 *   Map with a small list per edge and per corner took over a second on a vase of 350,000 triangles). The numbers must
 *   be the ones the plain way gives, written out here: on closed bodies, torn ones and any triangles at all.
 * - A bark's and a wood's noise without a list per turn: every value as it was, to the last bit.
 * - One's own image is checked by the length of its text instead of by reading all its bytes at every change of a
 *   setting: taken and refused exactly as the bytes say.
 */

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The faces the plain way: a list of triangles per edge and per corner, every neighbour looked at from either side. */
function plainFaceIds(base: SurfaceBase, edgeAngle: number) {
  const v = base.vertices, I = base.indices, T = I.length / 3;
  const normals = new Float64Array(T * 3), centers = new Float64Array(T * 3);
  const byEdge = new Map<string, number[]>(), byCorner = new Map<number, number[]>();
  const edge = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const add = <K>(map: Map<K, number[]>, key: K, t: number) => map.set(key, [...(map.get(key) ?? []), t]);
  for (let t = 0; t < T; t += 1) {
    const [x, y, z] = faceCross(v, I[t * 3], I[t * 3 + 1], I[t * 3 + 2]);
    const l = Math.hypot(x, y, z) || 1;
    [x / l, y / l, z / l].forEach((value, k) => (normals[t * 3 + k] = value));
    for (let k = 0; k < 3; k += 1) {
      centers[t * 3 + k] = (v[I[t * 3] * 3 + k] + v[I[t * 3 + 1] * 3 + k] + v[I[t * 3 + 2] * 3 + k]) / 3;
      add(byEdge, edge(I[t * 3 + k], I[t * 3 + ((k + 1) % 3)]), t);
      add(byCorner, I[t * 3 + k], t);
    }
  }
  const cosLimit = Math.cos((edgeAngle * Math.PI) / 180);
  const cosOf = (t: number, u: number) => normals[t * 3] * normals[u * 3] + normals[t * 3 + 1] * normals[u * 3 + 1] + normals[t * 3 + 2] * normals[u * 3 + 2];
  const curvatures = new Float64Array(T);
  for (let t = 0; t < T; t += 1) {
    for (let k = 0; k < 3; k += 1) {
      for (const u of byCorner.get(I[t * 3 + k])!) {
        if (u === t || cosOf(t, u) < cosLimit) continue;
        const distance = Math.hypot(centers[t * 3] - centers[u * 3], centers[t * 3 + 1] - centers[u * 3 + 1], centers[t * 3 + 2] - centers[u * 3 + 2]);
        if (distance > 1e-9) curvatures[t] = Math.max(curvatures[t], Math.acos(Math.min(1, cosOf(t, u))) / distance);
      }
    }
  }
  const tight = 10 / Math.max(base.size[0], base.size[1], base.size[2], 1e-9);
  const rounded = (t: number, u: number) => {
    const high = Math.max(curvatures[t], curvatures[u]), low = Math.min(curvatures[t], curvatures[u]);
    return high > tight && high > 4 * low;
  };
  const ids = new Int32Array(T).fill(-1);
  let count = 0;
  for (let first = 0; first < T; first += 1) {
    if (ids[first] >= 0) continue;
    ids[first] = count;
    const queue = [first];
    while (queue.length) {
      const t = queue.pop()!;
      for (let k = 0; k < 3; k += 1) {
        for (const u of byEdge.get(edge(I[t * 3 + k], I[t * 3 + ((k + 1) % 3)]))!) {
          if (ids[u] >= 0 || cosOf(t, u) < cosLimit || rounded(t, u)) continue;
          ids[u] = count;
          queue.push(u);
        }
      }
    }
    count += 1;
  }
  // Small faces split off by the rounding rule alone go back to the face they share most smooth edge with.
  const lo = new Float64Array(count * 3).fill(Infinity), hi = new Float64Array(count * 3).fill(-Infinity), sizes = new Int32Array(count);
  for (let t = 0; t < T; t += 1) {
    sizes[ids[t]] += 1;
    for (let c = 0; c < 3; c += 1) {
      for (let k = 0; k < 3; k += 1) {
        lo[ids[t] * 3 + k] = Math.min(lo[ids[t] * 3 + k], v[I[t * 3 + c] * 3 + k]);
        hi[ids[t] * 3 + k] = Math.max(hi[ids[t] * 3 + k], v[I[t * 3 + c] * 3 + k]);
      }
    }
  }
  const limit = 0.25 * Math.max(base.size[0], base.size[1], base.size[2]);
  const small = (f: number) => Math.hypot(hi[f * 3] - lo[f * 3], hi[f * 3 + 1] - lo[f * 3 + 1], hi[f * 3 + 2] - lo[f * 3 + 2]) < limit;
  const shared = new Map<number, Map<number, number>>();
  for (const [key, list] of byEdge) {
    if (list.length !== 2) continue;
    const [t, u] = list, f = ids[t], g = ids[u];
    if (f === g || cosOf(t, u) < cosLimit) continue;
    const [a, b] = key.split("-").map(Number);
    const length = Math.hypot(v[a * 3] - v[b * 3], v[a * 3 + 1] - v[b * 3 + 1], v[a * 3 + 2] - v[b * 3 + 2]);
    for (const [x, y] of [[f, g], [g, f]]) {
      const row = shared.get(x) ?? new Map<number, number>();
      row.set(y, (row.get(y) ?? 0) + length);
      shared.set(x, row);
    }
  }
  const parent = Int32Array.from({ length: count }, (_, f) => f);
  const root = (f: number): number => (parent[f] === f ? f : (parent[f] = root(parent[f])));
  const order = Array.from({ length: count }, (_, f) => f).filter((f) => shared.has(f) && small(f)).sort((f, g) => sizes[f] - sizes[g]);
  for (const f of order) {
    let best = -1, longest = 0;
    for (const [g, length] of shared.get(f)!) {
      if (length > longest && root(g) !== root(f)) {
        longest = length;
        best = g;
      }
    }
    if (best >= 0) parent[root(f)] = root(best);
  }
  const renumber = new Int32Array(count).fill(-1);
  let merged = 0;
  for (let t = 0; t < T; t += 1) {
    const r = root(ids[t]);
    if (renumber[r] < 0) renumber[r] = merged++;
    ids[t] = renumber[r];
  }
  return { ids, count: merged };
}

/** A body turned about y from radius(y, angle), closed with fans, as a soup (inside frame). */
function turned(rings: number, around: number, height: number, radius: (y: number, a: number) => number) {
  const out: number[] = [];
  const at = (i: number, j: number) => {
    const y = (height * i) / rings, a = (2 * Math.PI * (j % around)) / around, r = radius(y, a);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < around; j += 1) out.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
  }
  for (let j = 0; j < around; j += 1) out.push(0, 0, 0, ...at(0, j), ...at(0, j + 1), 0, height, 0, ...at(rings, j + 1), ...at(rings, j));
  return out;
}

/** A rough sheet (a scan), open all round and with holes: bumps the rounding rule splits off. */
function roughSheet(n: number, rand: () => number, bump: number) {
  const y = Array.from({ length: (n + 1) * (n + 1) }, () => bump * rand());
  const at = (i: number, j: number) => [i, y[i * (n + 1) + j], j];
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (rand() < 0.03) continue;
      out.push(...at(i, j), ...at(i, j + 1), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i + 1, j));
    }
  }
  return out;
}

describe("picking faces on a large body", () => {
  it("numbers the faces of bodies as the plain way does", { timeout: 60000 }, () => {
    const rand = random(11);
    // A fillet of 3 mm in twelve rings from the bottom to the mantle, the mantle in one ring.
    const cupHeights = [...Array.from({ length: 13 }, (_, k) => 3 - 3 * Math.cos((k * Math.PI) / 24)), 40];
    const cup = turned(13, 64, 13, (y) => {
      const h = cupHeights[Math.round(y)];
      return h < 3 ? 17 + Math.sqrt(Math.max(0, 9 - (3 - h) ** 2)) : 20;
    }).map((value, i) => (i % 3 === 1 ? cupHeights[Math.round(value)] : value));
    const bodies: [string, number[]][] = [
      ["a vase", turned(40, 72, 80, (y, a) => 20 + 6 * Math.sin(y / 9) + 1.5 * Math.sin(8 * a + y / 5))],
      ["a cylinder", turned(1, 96, 30, () => 15)],
      ["a cup with a fillet", cup],
      ["a rough sheet", roughSheet(30, rand, 0.4)],
      ["a very rough sheet", roughSheet(30, rand, 2.5)],
    ];
    for (const [name, soup] of bodies.slice(0, 3)) {
      const torn: number[] = [];
      for (let t = 0; t < soup.length; t += 9) if (rand() > 0.1) torn.push(...soup.slice(t, t + 9));
      bodies.push([`${name}, torn`, torn]);
    }
    let merged = 0;
    for (const [name, soup] of bodies) {
      for (const angle of [10, 30, 60]) {
        const pick = surfaceTextureFacePick(soup, angle);
        const plain = plainFaceIds(pick.base, angle);
        expect(Array.from(pick.triangleFaces), `${name} at ${angle} degrees`).toEqual(Array.from(plain.ids));
        merged += plain.count;
      }
    }
    expect(merged).toBeGreaterThan(bodies.length * 3);
    // The cup keeps its fillet apart: mantle, fillet, bottom and top.
    expect(new Set(surfaceTextureFacePick(bodies[2][1], 30).triangleFaces).size).toBe(4);
  });

  it("numbers any triangles as the plain way does: edges with many triangles, a corner twice in one", { timeout: 60000 }, () => {
    const rand = random(5);
    let differing = 0;
    for (let round = 0; round < 1500; round += 1) {
      const points = 3 + Math.floor(rand() * 40), triangles = 1 + Math.floor(rand() * 120), flat = round % 3 === 0;
      const base: SurfaceBase = {
        vertices: Float64Array.from({ length: points * 3 }, (_, i) => (flat && i % 3 === 2 ? 0 : Math.round(rand() * 6))),
        indices: Uint32Array.from({ length: triangles * 3 }, () => Math.floor(rand() * points)),
        min: [0, 0, 0], max: [6, 6, flat ? 0 : 6], size: [6, 6, flat ? 0 : 6], area: 1, removed: { invalid: 0, degenerate: 0, tJoints: 0 },
      };
      const angle = [1, 10, 30, 60, 90, 150, 180][round % 7];
      const now = surfaceTextureFaceIds(base, angle), plain = plainFaceIds(base, angle);
      if (now.count !== plain.count || now.ids.some((id, t) => id !== plain.ids[t])) differing += 1;
    }
    expect(differing).toBe(0);
    const none: SurfaceBase = { vertices: new Float64Array(9), indices: new Uint32Array(0), min: [0, 0, 0], max: [1, 1, 1], size: [1, 1, 1], area: 0, removed: { invalid: 0, degenerate: 0, tJoints: 0 } };
    expect(surfaceTextureFaceIds(none, 30).count).toBe(0);
  });
});

describe("bark and wood values", () => {
  it("are the ones they were, to the last bit", () => {
    // Sums over 2000 places each, taken before the noise was written out per number.
    const were: Record<string, number> = {
      "bark oak": 925.2082095943427, "bark oak open": 972.8645247203044, "bark pine": 909.5477903413249, "bark pine open": 973.545409277267,
      "bark spruce": 1056.999252267119, "bark spruce open": 1025.8207776006063, "bark birch": 199.103227063451, "bark birch open": 192.99993108144128,
      "bark beech": 162.75966084096308, "bark beech open": 186.85693592599256,
      "wood oak": 499.63229546649063, "wood ash": 499.8909500855466, "wood beech": 1063.0880487995944, "wood pine": 1091.3200986633562, "wood walnut": 1054.631980871939,
    };
    const sums: Record<string, number> = {};
    for (const kind of BARK_KINDS) {
      let closed = 0, open = 0;
      for (let k = 0; k < 2000; k += 1) {
        closed += barkValue(kind, (k % 97) * 0.37 - 5, (k % 153) * 0.21 - 3, 8, 31, 7);
        open += barkValue(kind, (k % 97) * 0.41 - 5, (k % 153) * 0.23 - 3, 6.5, null, 12);
      }
      sums[`bark ${kind}`] = closed;
      sums[`bark ${kind} open`] = open;
    }
    const frame = woodFrame("flatSawn", 2, [3, -4], [-20, -30, 0], [30, 20, 60], 3, 2, 7);
    for (const kind of WOOD_KINDS) {
      let sum = 0;
      for (let k = 0; k < 2000; k += 1) sum += woodValue(kind, frame, (k % 97) * 0.5 - 20, (k % 53) * 0.9 - 30, (k % 61) * 0.95, 3, 0.5, 7);
      sums[`wood ${kind}`] = sum;
    }
    expect(sums).toEqual(were);
  });
});

describe("one's own image in the settings", () => {
  it("is taken when its text holds exactly as many bytes as the image has points, whatever its padding", () => {
    const rand = random(9);
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const text = (n: number) => Array.from({ length: n }, () => letters[Math.floor(rand() * 64)]).join("");
    let taken = 0, refused = 0;
    const check = (width: number, height: number, data: string) => {
      const expected = /^[A-Za-z0-9+/]*={0,2}$/.test(data) && base64ToBytes(data).length === width * height;
      const image = normalizeSurfaceTextureOwnImage({ width, height, data });
      expect(image, `${width} x ${height}, ${data.length} characters ending in "${data.slice(-3)}"`).toEqual(expected ? { width, height, data } : null);
      if (image) taken += 1;
      else refused += 1;
    };
    for (let round = 0; round < 3000; round += 1) {
      const width = 2 + Math.floor(rand() * 12), height = 2 + Math.floor(rand() * 12);
      // Lengths round the right one (not all a multiple of four), with none to three signs of padding.
      const length = Math.max(0, Math.ceil((width * height * 4) / 3) + Math.floor(rand() * 7) - 3);
      let data = text(length) + "=".repeat(Math.floor(rand() * 4));
      if (round % 11 === 0) data = data.slice(0, length >> 1) + ["=", " ", "\n", "-"][round % 4] + data.slice(length >> 1);
      check(width, height, data);
    }
    for (const data of ["", "=", "==", "===", "AAAAA", "AAAAAA", "AAAAAA==", "AAAAAA=", "AAAAAAA=", "AAAAAAAA", "=AAAAAA", "AAAAA=A"]) {
      for (const [width, height] of [[2, 2], [2, 3], [3, 2]]) check(width, height, data);
    }
    expect(taken).toBeGreaterThan(300);
    expect(refused).toBeGreaterThan(300);
    // A real one, as the image import writes it.
    const data = bytesToBase64(Uint8Array.from({ length: 7 * 5 }, (_, i) => i * 7));
    expect(normalizeSurfaceTextureOwnImage({ width: 7, height: 5, data })).toEqual({ width: 7, height: 5, data });
    expect(normalizeSurfaceTextureOwnImage({ width: 7, height: 6, data })).toBeNull();
  });
});
