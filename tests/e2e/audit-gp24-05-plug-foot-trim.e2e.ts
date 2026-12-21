import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { applySplitConnectors, planSplitConnectors, type ManifoldSolid } from "@/lib/manifoldSplit";
import { normalizeSplitConnectorOptions, plugHeight, SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";

/*
 * Plug pegs extend CONNECTOR_OVERLAP (0.5 mm) into the minus half so they join cleanly without a coplanar skin.
 * When the minus half is thinner than that overlap, has an internal cavity right behind the cut face, or tapers
 * inward behind the cut face, only the protruding part of the foot must be trimmed while thick halves stay
 * bit-identical to the untrimmed union path.
 */

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const dispose = (values: { delete?: () => void }[]) => Array.from(new Set(values)).forEach((value) => value.delete?.());
const plugs: SplitConnectorOptions = normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, kind: "plugs" });

function expectOriginalVerticesPreserved(original: ManifoldSolid, result: ManifoldSolid) {
  const origMesh = original.getMesh();
  const resMesh = result.getMesh();
  const resVerts = new Set<string>();
  for (let i = 0; i < resMesh.vertProperties.length; i += resMesh.numProp) {
    resVerts.add(`${resMesh.vertProperties[i]},${resMesh.vertProperties[i + 1]},${resMesh.vertProperties[i + 2]}`);
  }
  for (let i = 0; i < origMesh.vertProperties.length; i += origMesh.numProp) {
    const key = `${origMesh.vertProperties[i]},${origMesh.vertProperties[i + 1]},${origMesh.vertProperties[i + 2]}`;
    expect(resVerts.has(key), `original vertex (${key}) missing or drifted`).toBe(true);
  }
}

describe("audit gp24-05: plug peg foot stays inside the minus half", () => {
  it("does not poke out the back of a thin 0.3 mm minus half", () => {
    const created: ManifoldSolid[] = [];
    try {
      const pos = runtime.Manifold.cube([30, 40, 30]).translate([0, 0, -15]);
      const neg = runtime.Manifold.cube([0.3, 40, 30]).translate([-0.3, 0, -15]);
      created.push(pos, neg);
      const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, plugs, created);
      expect(plan.points.length).toBeGreaterThan(0);
      const applied = applySplitConnectors(runtime, pos, neg, plan, plugs, { min: [-0.3, 0, -15], max: [30, 40, 15] }, created);
      expect(applied.negative.status()).toBe("NoError");
      expect(applied.negative.decompose()).toHaveLength(1);
      // Nothing on the minus side may protrude past the original back face at x = -0.3.
      expect(applied.negative.boundingBox().min[0]).toBeGreaterThanOrEqual(-0.3 - 1e-4);
      // Pegs still stand out on the plus side to their full plug height.
      expect(applied.negative.boundingBox().max[0]).toBeCloseTo(plugHeight(plugs), 2);
      expectOriginalVerticesPreserved(neg, applied.negative);
    } finally {
      dispose(created);
    }
  });

  it("does not poke into an internal cavity 0.2 mm behind the cut face on the minus half", () => {
    const created: ManifoldSolid[] = [];
    try {
      const pos = runtime.Manifold.cube([30, 40, 30]).translate([0, 0, -15]);
      const negOuter = runtime.Manifold.cube([30, 40, 30]).translate([-30, 0, -15]);
      const cavity = runtime.Manifold.cube([10, 36, 26]).translate([-10.2, 2, -13]);
      const neg = negOuter.subtract(cavity);
      created.push(pos, negOuter, cavity, neg);
      const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, plugs, created);
      expect(plan.points.length).toBeGreaterThan(0);
      const applied = applySplitConnectors(runtime, pos, neg, plan, plugs, { min: [-30, 0, -15], max: [30, 40, 15] }, created);
      const cavityInset = runtime.Manifold.cube([9.99, 35.99, 25.99]).translate([-10.195, 2.005, -12.995]);
      const insideCavity = applied.negative.intersect(cavityInset);
      created.push(cavityInset, insideCavity);
      expect(applied.negative.status()).toBe("NoError");
      // Before the fix, 11.55 mm³ of plug peg foot protruded 0.3 mm into the cavity.
      expect(insideCavity.volume()).toBeLessThan(1e-6);
      const shells = applied.negative.decompose();
      created.push(...shells);
      expect(shells.filter((shell) => shell.volume() > 0)).toHaveLength(1);
      expect(shells.filter((shell) => shell.volume() < 0)).toHaveLength(1);
      expect(applied.negative.boundingBox().max[0]).toBeCloseTo(plugHeight(plugs), 2);
      expectOriginalVerticesPreserved(neg, applied.negative);
    } finally {
      dispose(created);
    }
  });

  it("trims protruding peg feet on tilted thin halves without slivers", () => {
    const created: ManifoldSolid[] = [];
    try {
      const angle = (20 * Math.PI) / 180;
      const normal: [number, number, number] = [Math.cos(angle), Math.sin(angle), 0];
      const body = runtime.Manifold.cube([30.3, 40, 30]).translate([-0.3, -20, -15]).rotate([0, 0, 20]);
      const pos = body.trimByPlane(normal, 0);
      const neg = body.trimByPlane([-normal[0], -normal[1], -normal[2]], 0);
      created.push(body, pos, neg);
      const plan = planSplitConnectors(runtime, pos, neg, normal, 0, plugs, created);
      expect(plan.points.length).toBeGreaterThan(0);
      const applied = applySplitConnectors(runtime, pos, neg, plan, plugs, body.boundingBox(), created);
      const minusSide = applied.negative.trimByPlane([-normal[0], -normal[1], -normal[2]], 0);
      const outsideNeg = minusSide.subtract(neg);
      created.push(minusSide, outsideNeg);
      expect(applied.negative.status()).toBe("NoError");
      expect(applied.negative.decompose()).toHaveLength(1);
      expect(outsideNeg.volume()).toBeLessThan(1e-6);
      expectOriginalVerticesPreserved(neg, applied.negative);
    } finally {
      dispose(created);
    }
  });

  it("keeps all minus-half vertices untouched on 3D tilted off-origin thin halves with features", () => {
    const created: ManifoldSolid[] = [];
    try {
      const rot: [number, number, number] = [17, 29, 37];
      const shift: [number, number, number] = [53.7, -27.3, 41.9];
      const slab = runtime.Manifold.cube([30.3, 40, 30]).translate([-0.3, -20, -15]);
      const boss = runtime.Manifold.cylinder(12, 4, 4, 16).rotate([0, -90, 0]).translate([-0.3, 14, 8]);
      const body = slab.add(boss).rotate(rot).translate(shift);
      const probe = runtime.Manifold.cube([1e-4, 1e-4, 1e-4]).translate([10, 0, 0]).rotate(rot);
      const pbb = probe.boundingBox();
      const nx = (pbb.min[0] + pbb.max[0]) / 2;
      const ny = (pbb.min[1] + pbb.max[1]) / 2;
      const nz = (pbb.min[2] + pbb.max[2]) / 2;
      const nl = Math.hypot(nx, ny, nz);
      const normal: [number, number, number] = [nx / nl, ny / nl, nz / nl];
      const offset = normal[0] * shift[0] + normal[1] * shift[1] + normal[2] * shift[2];
      const pos = body.trimByPlane(normal, offset);
      const neg = body.trimByPlane([-normal[0], -normal[1], -normal[2]], -offset);
      created.push(slab, boss, body, probe, pos, neg);
      const plan = planSplitConnectors(runtime, pos, neg, normal, offset, plugs, created);
      expect(plan.points.length).toBeGreaterThan(0);
      const applied = applySplitConnectors(runtime, pos, neg, plan, plugs, body.boundingBox(), created);
      const minusSide = applied.negative.trimByPlane([-normal[0], -normal[1], -normal[2]], -offset);
      const outsideNeg = minusSide.subtract(neg);
      created.push(minusSide, outsideNeg);
      expect(applied.negative.status()).toBe("NoError");
      expect(applied.negative.decompose()).toHaveLength(1);
      expect(outsideNeg.volume()).toBeLessThan(1e-6);
      expectOriginalVerticesPreserved(neg, applied.negative);
    } finally {
      dispose(created);
    }
  });

  it("trims only the protruding edge on a stepped/undercut minus half while leaving thick pegs full-footed", () => {
    const created: ManifoldSolid[] = [];
    try {
      // Plus half is full 30x40x30; minus half is thick (20 mm) on y > 20 and thin (0.25 mm) on y <= 20.
      const pos = runtime.Manifold.cube([30, 40, 30]).translate([0, 0, -15]);
      const negThin = runtime.Manifold.cube([0.25, 40, 30]).translate([-0.25, 0, -15]);
      const negThick = runtime.Manifold.cube([20, 20, 30]).translate([-20, 20, -15]);
      const neg = negThin.add(negThick);
      created.push(pos, negThin, negThick, neg);
      const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, plugs, created);
      expect(plan.points.length).toBeGreaterThanOrEqual(2);
      const applied = applySplitConnectors(runtime, pos, neg, plan, plugs, { min: [-20, 0, -15], max: [30, 40, 15] }, created);
      const minusSide = applied.negative.trimByPlane([-1, 0, 0], 0);
      const outsideNeg = minusSide.subtract(neg);
      created.push(minusSide, outsideNeg);
      expect(applied.negative.status()).toBe("NoError");
      expect(applied.negative.decompose()).toHaveLength(1);
      expect(outsideNeg.volume()).toBeLessThan(1e-6);
      expect(applied.negative.boundingBox().max[0]).toBeCloseTo(plugHeight(plugs), 2);
      expectOriginalVerticesPreserved(neg, applied.negative);
    } finally {
      dispose(created);
    }
  });

  it("keeps normal thick halves, mirrored bodies, and small (<=10 tri) meshes intact", () => {
    const created: ManifoldSolid[] = [];
    try {
      // Standard thick block.
      const pos = runtime.Manifold.cube([30, 40, 30]).translate([0, 0, -15]);
      const neg = runtime.Manifold.cube([30, 40, 30]).translate([-30, 0, -15]);
      created.push(pos, neg);
      const plan = planSplitConnectors(runtime, pos, neg, [1, 0, 0], 0, plugs, created);
      expect(plan.points.length).toBeGreaterThan(0);
      const applied = applySplitConnectors(runtime, pos, neg, plan, plugs, { min: [-30, 0, -15], max: [30, 40, 15] }, created);
      expect(applied.negative.status()).toBe("NoError");
      expect(applied.negative.decompose()).toHaveLength(1);
      expect(applied.negative.boundingBox().min[0]).toBeCloseTo(-30, 4);
      expect(applied.negative.boundingBox().max[0]).toBeCloseTo(plugHeight(plugs), 2);

      // 4-triangle tetrahedron (small mesh <= 10 triangles).
      const tet = runtime.Manifold.tetrahedron().scale([60, 60, 60]);
      const tetPos = tet.trimByPlane([0, 0, 1], 0);
      const tetNeg = tet.trimByPlane([0, 0, -1], 0);
      created.push(tet, tetPos, tetNeg);
      const tetPlan = planSplitConnectors(runtime, tetPos, tetNeg, [0, 0, 1], 0, plugs, created);
      expect(tetPlan.points.length).toBeGreaterThan(0);
      const tetApplied = applySplitConnectors(runtime, tetPos, tetNeg, tetPlan, plugs, tet.boundingBox(), created);
      expect(tetApplied.negative.status()).toBe("NoError");
      expect(tetApplied.negative.decompose()).toHaveLength(1);

      // Mirrored / negatively scaled box.
      const mirrored = runtime.Manifold.cube([60, 40, 30]).translate([-30, 0, -15]).scale([-1, 1, 1]);
      const mPos = mirrored.trimByPlane([1, 0, 0], 0);
      const mNeg = mirrored.trimByPlane([-1, 0, 0], 0);
      created.push(mirrored, mPos, mNeg);
      const mPlan = planSplitConnectors(runtime, mPos, mNeg, [1, 0, 0], 0, plugs, created);
      expect(mPlan.points.length).toBeGreaterThan(0);
      const mApplied = applySplitConnectors(runtime, mPos, mNeg, mPlan, plugs, mirrored.boundingBox(), created);
      expect(mApplied.negative.status()).toBe("NoError");
      expect(mApplied.negative.decompose()).toHaveLength(1);
    } finally {
      dispose(created);
    }
  });
});
