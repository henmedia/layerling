import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { adapterForShapes } from "@/lib/adapterBody";
import { ADAPTER_DEFAULTS } from "@/lib/adapterOptions";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { sectionShellPositions } from "@/lib/sectionShell";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

const body = (kind: WorkplaneShape["kind"], more: Partial<WorkplaneShape>): WorkplaneShape =>
  canonicalizeShape({
    id: `${kind}-${more.id ?? "a"}`,
    name: kind,
    kind,
    color: "#d97706",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 20,
    rotation: 0,
    ...more,
  } as WorkplaneShape);

/** Builds a watertight revolved mesh from radius(y) for y in [0, H]. */
function makeRevolvedMesh(id: string, H: number, rOfY: (y: number) => number, segs = 64, rings = 96): WorkplaneShape {
  const pos: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const allRings: Array<Array<[number, number, number]>> = [];
  for (let j = 0; j <= rings; j++) {
    const y = (j / rings) * H;
    const r = rOfY(y);
    allRings.push(
      Array.from({ length: segs }, (_, i) => {
        const ang = (i / segs) * Math.PI * 2;
        return [r * Math.cos(ang), y, r * Math.sin(ang)];
      }),
    );
  }
  for (let j = 0; j < rings; j++) {
    const r0 = allRings[j];
    const r1 = allRings[j + 1];
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % segs;
      pushTri(r0[i], r1[next], r0[next]);
      pushTri(r0[i], r1[i], r1[next]);
    }
  }
  const botCenter: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < segs; i++) {
    pushTri(botCenter, allRings[0][i], allRings[0][(i + 1) % segs]);
  }
  const topCenter: [number, number, number] = [0, H, 0];
  for (let i = 0; i < segs; i++) {
    pushTri(topCenter, allRings[rings][(i + 1) % segs], allRings[rings][i]);
  }
  const maxR = Math.max(...Array.from({ length: rings + 1 }, (_, j) => rOfY((j / rings) * H)));
  return canonicalizeShape({
    id,
    name: id,
    kind: "mesh",
    color: "#d97706",
    x: 0,
    z: 0,
    elevation: 0,
    size: maxR * 2,
    width: maxR * 2,
    depth: maxR * 2,
    height: H,
    rotation: 0,
    importedMesh: {
      positions: pos,
      baseWidth: maxR * 2,
      baseDepth: maxR * 2,
      baseHeight: H,
      triangleCount: pos.length / 9,
      sourceFormat: "stl",
    },
  } as WorkplaneShape);
}

/** Measures minimum 3D wall thickness across heights of an open top/bottom revolved shell. */
function measureMinWall3D(
  runtime: Awaited<ReturnType<typeof getManifoldRuntime>>,
  positions: number[],
  H: number,
  rOfY: (y: number) => number,
  wall: number,
) {
  const profile = Array.from({ length: 401 }, (_, i) => {
    const y = (i / 400) * H;
    return [rOfY(y), y] as const;
  });
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(positions),
    triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
  });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  const rotated = solid.rotate([90, 0, 0]);
  const status = solid.status();
  const genus = solid.genus();
  let minWall = Infinity;
  const lowCut = wall * 0.6;
  const highCut = H - wall * 0.6;
  for (let k = 0; k <= 160; k++) {
    const y = lowCut + ((highCut - lowCut) * k) / 160;
    const sec = rotated.slice(y);
    const area = sec.area();
    sec.delete();
    const rOut = rOfY(y);
    const innerArea = Math.PI * rOut * rOut - area;
    if (!(innerArea > 0.01)) continue;
    const rIn = Math.sqrt(innerArea / Math.PI);
    let best = Infinity;
    for (const [pr, py] of profile) {
      const d = Math.hypot(rIn - pr, y - py);
      if (d < best) best = d;
    }
    if (best < minWall) minWall = best;
  }
  rotated.delete();
  solid.delete();
  return { status, genus, minWall };
}

describe("Audit gp32-01: sectionShell slanted-wall midpoint check", () => {
  it("subdivides slanted walls that bow inward between initial levels so 3D wall stays >= 95% of requested", async () => {
    const runtime = await getManifoldRuntime();
    const wall = 3;
    const H = 80;

    // Constant-slope cone (slope 2.0, widening ~2.24) with an inward dent at y = 35 (midpoint between levels 30 and 40).
    const dentR = (y: number) => {
      const base = 20 + 2.0 * y;
      const d = Math.abs(y - 35);
      return d < 5 ? base - 2.5 * (1 - d / 5) : base;
    };
    const dentRes = await sectionShellPositions(makeRevolvedMesh("dent", H, dentR), wall, ["top", "bottom"], "round", null, runtime);
    expect("positions" in dentRes).toBe(true);
    const dent = measureMinWall3D(runtime, (dentRes as { positions: number[] }).positions, H, dentR, wall);
    expect(dent.status).toBe("NoError");
    expect(dent.genus).toBe(1);
    expect(dent.minWall).toBeGreaterThan(wall * 0.94);

    // Wavy slanted cone whose troughs fall between the 9 initial levels.
    const wavyR = (y: number) => 25 + 1.8 * y + 2.5 * Math.cos((y / 10) * Math.PI);
    const wavyRes = await sectionShellPositions(makeRevolvedMesh("wavy", H, wavyR), wall, ["top", "bottom"], "round", null, runtime);
    expect("positions" in wavyRes).toBe(true);
    const wavy = measureMinWall3D(runtime, (wavyRes as { positions: number[] }).positions, H, wavyR, wall);
    expect(wavy.status).toBe("NoError");
    expect(wavy.genus).toBe(1);
    expect(wavy.minWall).toBeGreaterThan(wall * 0.94);
  });

  it("still hollows straight cones and round-to-square adapters cleanly", async () => {
    const runtime = await getManifoldRuntime();
    const wall = 2;
    const coneR = (y: number) => 20 + 1.5 * y;
    const coneRes = await sectionShellPositions(makeRevolvedMesh("cone", 40, coneR), wall, ["top", "bottom"], "round", null, runtime);
    expect("positions" in coneRes).toBe(true);
    const cone = measureMinWall3D(runtime, (coneRes as { positions: number[] }).positions, 40, coneR, wall);
    expect(cone.status).toBe("NoError");
    expect(cone.genus).toBe(1);
    expect(cone.minWall).toBeGreaterThan(wall * 0.95);

    const a = body("cylinder", { id: "c1", width: 40, depth: 40, height: 10 });
    const b = body("box", { id: "b1", width: 60, depth: 30, height: 10, x: 10, elevation: 50 });
    const ad = await adapterForShapes([a, b], ADAPTER_DEFAULTS);
    expect(ad.adapter).not.toBeNull();
    const adRes = await sectionShellPositions(ad.adapter!, wall, ["top", "bottom"], "round", null, runtime);
    expect("positions" in adRes).toBe(true);
  });
});
