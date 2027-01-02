import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, manifoldFromMeshData, restoreGroupedChildren } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { threadNaturalFootprint, threadSettings } from "@/lib/threadGeometry";
import { applyThreadStartAngleAtPath, planThreadMatch } from "@/lib/threadMatch";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Manifold loads its wasm relative to window.location.href; in Node point to apps/web/public/.
(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

const TRIANGLE_LIMIT = 500_000;

function makeThread(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "thread")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0 });
  const merged: WorkplaneShape = {
    ...base,
    threadDiameter: 16,
    threadPitch: 2,
    height: 12,
    ...extra,
  };
  const footprint = threadNaturalFootprint(threadSettings(merged));
  return canonicalizeShape({
    ...merged,
    width: footprint.width,
    depth: footprint.depth,
    size: Math.max(footprint.width, footprint.depth),
  });
}

function makeCylinder(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "cylinder")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0 }),
    width: 24,
    depth: 24,
    height: 12,
    ...extra,
  });
}

function makeBox(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "box")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0 }),
    width: 4,
    depth: 4,
    height: 4,
    ...extra,
  });
}

async function buildGroup(parts: WorkplaneShape[], name: string): Promise<WorkplaneShape> {
  const built = await buildGroupedShapeFromSelection(parts, TRIANGLE_LIMIT);
  if (!built.group) {
    throw new Error(`Failed to build group ${name}: ${built.failureNotice ?? "unknown error"}`);
  }
  return canonicalizeShape({ ...built.group, id: name, name, groupOperation: "group" });
}

function makeBundle(parts: WorkplaneShape[], name: string): WorkplaneShape {
  const minX = Math.min(...parts.map((c) => c.x - c.width / 2));
  const maxX = Math.max(...parts.map((c) => c.x + c.width / 2));
  const minZ = Math.min(...parts.map((c) => c.z - c.depth / 2));
  const maxZ = Math.max(...parts.map((c) => c.z + c.depth / 2));
  const minY = Math.min(...parts.map((c) => c.elevation ?? 0));
  const maxY = Math.max(...parts.map((c) => (c.elevation ?? 0) + c.height));
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const height = maxY - minY;
  return canonicalizeShape({
    ...makeBox({ width, depth, height }),
    id: name,
    name,
    x: cx,
    z: cz,
    elevation: minY,
    groupedShapes: parts.map((c) => ({
      ...c,
      x: c.x - cx,
      z: c.z - cz,
      elevation: (c.elevation ?? 0) - minY,
    })),
    groupOperation: "bundle",
  });
}

async function intersectVolume(a: WorkplaneShape, b: WorkplaneShape): Promise<number> {
  const runtime = await getManifoldRuntime();
  const ma = manifoldFromMeshData(runtime, meshForShape(a));
  const mb = manifoldFromMeshData(runtime, meshForShape(b));
  try {
    const common = ma.intersect(mb);
    try {
      return common.volume();
    } finally {
      common.delete();
    }
  } finally {
    ma.delete();
    mb.delete();
  }
}

function shiftShape(shape: WorkplaneShape, dx: number, dy: number, dz: number): WorkplaneShape {
  return {
    ...shape,
    x: shape.x + dx,
    elevation: (shape.elevation ?? 0) + dy,
    z: shape.z + dz,
  };
}

async function matchAndVerify(
  stationary: WorkplaneShape,
  target: WorkplaneShape,
  headShift: [number, number, number],
  label: string,
): Promise<{ matched: WorkplaneShape; plan: Extract<ReturnType<typeof planThreadMatch>, { ok: true }> }> {
  const plan = planThreadMatch([stationary, target]);
  expect(plan.ok, `${label}: planThreadMatch`).toBe(true);
  if (!plan.ok) throw new Error(`${label} failed: ${plan.reason}`);
  expect(plan.targetIndex, `${label}: targetIndex`).toBe(1);
  expect(plan.centered, `${label}: centered`).toBe(false);
  expect(plan.halfAxialPlayMm, `${label}: halfAxialPlayMm`).toBeGreaterThan(0.05);

  const matched = await applyThreadStartAngleAtPath(
    target,
    plan.targetPath,
    plan.newAngle,
    (parts) => buildGroupedShapeFromSelection(parts, TRIANGLE_LIMIT),
  );
  expect(matched, `${label}: rebuilt target`).not.toBeNull();
  if (!matched) throw new Error(`${label}: applyThreadStartAngleAtPath returned null`);

  // Second run must be idempotent (changed: false)
  const second = planThreadMatch([stationary, matched]);
  expect(second.ok, `${label}: second plan ok`).toBe(true);
  if (second.ok) {
    expect(second.changed, `${label}: second run unchanged`).toBe(false);
    expect(second.newAngle, `${label}: second angle equal`).toBe(plan.newAngle);
  }

  // Real boolean intersection of the two finished group bodies:
  // 1) At matched position: practically zero overlap (rounding threadStartAngle to 0.01 deg can touch by < 1 micron).
  const volMatched = await intersectVolume(stationary, matched);
  expect(volMatched, `${label}: matched intersection volume`).toBeLessThan(0.2);

  // 2) Target moved 0.02 mm towards its head side: loaded flanks clearly overlap!
  const shiftedTarget = shiftShape(matched, headShift[0], headShift[1], headShift[2]);
  const volTight = await intersectVolume(stationary, shiftedTarget);
  expect(volTight, `${label}: shifted +0.02mm overlap`).toBeGreaterThan(volMatched + 0.5);

  // 3) Target moved 0.02 mm away from its head side: zero overlap!
  const shiftedAway = shiftShape(matched, -headShift[0], -headShift[1], -headShift[2]);
  const volAway = await intersectVolume(stationary, shiftedAway);
  expect(volAway, `${label}: shifted -0.02mm clear`).toBeLessThan(0.01);

  return { matched, plan };
}

describe("Match the threads on real grouped bodies (Manifold boolean verification)", () => {
  it("cap with a hanging rod on body with a tapped hole (upright)", async () => {
    // Body: cylinder y=0..16, tapped hole y=4..16 (starts at y=4, reaches top face y=16)
    const body = await buildGroup(
      [
        makeCylinder({ id: "body-cyl", width: 26, depth: 26, height: 16, elevation: 0 }),
        makeThread({ id: "body-bore", threadRole: "bore", hole: true, threadClearance: 0.4, height: 12, elevation: 4 }),
      ],
      "body",
    );
    // Cap: cap head y=16.2..22.2 (small 0.2mm axial gap so end faces don't touch in Manifold), hanging rod y=6.2..16.2
    const cap = await buildGroup(
      [
        makeCylinder({ id: "cap-head", width: 26, depth: 26, height: 6, elevation: 16.2 }),
        makeThread({ id: "cap-rod", threadRole: "rod", height: 10, elevation: 6.2 }),
      ],
      "cap",
    );
    // Cap head is at +Y, so moving cap +0.02 mm in Y pulls the external crest towards the cap head!
    await matchAndVerify(body, cap, [0, 0.02, 0], "hanging rod upright");
  });

  it("cap as the internal side (tapped hole) on a body with an external neck (rod)", async () => {
    // Body: base y=0..8, neck rod y=8..18
    const body = await buildGroup(
      [
        makeCylinder({ id: "body-base", width: 26, depth: 26, height: 8, elevation: 0 }),
        makeThread({ id: "body-neck", threadRole: "rod", height: 10, elevation: 8 }),
      ],
      "neck-body",
    );
    // Cap: outer shell y=8.2..22.2, tapped hole y=8.2..18.2 (internal thread in cap)
    const cap = await buildGroup(
      [
        makeCylinder({ id: "cap-shell", width: 26, depth: 26, height: 14, elevation: 8.2 }),
        makeThread({ id: "cap-bore", threadRole: "bore", hole: true, threadClearance: 0.4, height: 10, elevation: 8.2 }),
      ],
      "internal-cap",
    );
    // External head (body base) is at -Y; moving cap +0.02 mm in Y is equivalent to moving body -0.02 mm towards its base!
    await matchAndVerify(body, cap, [0, 0.02, 0], "cap as internal side on neck");
  });

  it("target group turned 37 degrees about the vertical", async () => {
    const body = await buildGroup(
      [
        makeCylinder({ id: "b-cyl", width: 26, depth: 26, height: 16, elevation: 0 }),
        makeThread({ id: "b-bore", threadRole: "bore", hole: true, threadClearance: 0.4, height: 12, elevation: 4 }),
      ],
      "body-37",
    );
    const cap = await buildGroup(
      [
        makeCylinder({ id: "c-head", width: 26, depth: 26, height: 6, elevation: 16.2 }),
        makeThread({ id: "c-rod", threadRole: "rod", height: 10, elevation: 6.2 }),
      ],
      "cap-37",
    );
    const capTurned: WorkplaneShape = { ...cap, rotation: 37 };
    await matchAndVerify(body, capTurned, [0, 0.02, 0], "turned 37 deg");
  });

  it("lying groups (rotated 90 degrees about X)", async () => {
    // Both centered at y = 13 before rotating 90 deg about X (local +Y maps to world +Z)
    const body = await buildGroup(
      [
        makeCylinder({ id: "b-cyl", width: 26, depth: 26, height: 16, elevation: 0 }),
        makeThread({ id: "b-bore", threadRole: "bore", hole: true, threadClearance: 0.4, height: 12, elevation: 4 }),
      ],
      "body-lying",
    );
    const cap = await buildGroup(
      [
        makeCylinder({ id: "c-head", width: 26, depth: 26, height: 6, elevation: 16.2 }),
        makeThread({ id: "c-rod", threadRole: "rod", height: 10, elevation: 6.2 }),
      ],
      "cap-lying",
    );
    // Rotate both around world origin (0, 15, 0) by +90 deg about X:
    // A shape with center (0, cy, 0) rotated +90 about X around (0, 15, 0) moves to (0, 15, cy - 15).
    const bodyCy = (body.elevation ?? 0) + body.height / 2;
    const capCy = (cap.elevation ?? 0) + cap.height / 2;
    const bodyLying: WorkplaneShape = { ...body, rotationX: 90, elevation: 15 - body.height / 2, z: bodyCy - 15 };
    const capLying: WorkplaneShape = { ...cap, rotationX: 90, elevation: 15 - cap.height / 2, z: capCy - 15 };
    // Local +Y rotated +90 about X points along +Z, so cap head is at +Z!
    await matchAndVerify(bodyLying, capLying, [0, 0, 0.02], "lying 90 deg");
  });

  it("upside down groups (rotated 180 degrees about X)", async () => {
    const body = await buildGroup(
      [
        makeCylinder({ id: "b-cyl", width: 26, depth: 26, height: 16, elevation: 0 }),
        makeThread({ id: "b-bore", threadRole: "bore", hole: true, threadClearance: 0.4, height: 12, elevation: 4 }),
      ],
      "body-up",
    );
    const cap = await buildGroup(
      [
        makeCylinder({ id: "c-head", width: 26, depth: 26, height: 6, elevation: 16.2 }),
        makeThread({ id: "c-rod", threadRole: "rod", height: 10, elevation: 6.2 }),
      ],
      "cap-up",
    );
    // Rotate both 180 deg about X around y = 12: cy -> 24 - cy
    const bodyCy = (body.elevation ?? 0) + body.height / 2;
    const capCy = (cap.elevation ?? 0) + cap.height / 2;
    const bodyDown: WorkplaneShape = { ...body, rotationX: 180, elevation: 24 - bodyCy - body.height / 2 };
    const capDown: WorkplaneShape = { ...cap, rotationX: 180, elevation: 24 - capCy - cap.height / 2 };
    // Cap head is now at -Y!
    await matchAndVerify(bodyDown, capDown, [0, -0.02, 0], "upside down");
  });

  it("mirrored groups (both parts mirrored in X)", async () => {
    const body = await buildGroup(
      [
        makeCylinder({ id: "b-cyl", width: 26, depth: 26, height: 16, elevation: 0 }),
        makeThread({ id: "b-bore", threadRole: "bore", hole: true, threadClearance: 0.4, height: 12, elevation: 4 }),
      ],
      "body-mir",
    );
    const cap = await buildGroup(
      [
        makeCylinder({ id: "c-head", width: 26, depth: 26, height: 6, elevation: 16.2 }),
        makeThread({ id: "c-rod", threadRole: "rod", height: 10, elevation: 6.2 }),
      ],
      "cap-mir",
    );
    await matchAndVerify({ ...body, mirrorX: true }, { ...cap, mirrorX: true }, [0, 0.02, 0], "mirrored");
  });

  it("nested group (cap group grouped with a handle)", async () => {
    const body = await buildGroup(
      [
        makeCylinder({ id: "b-cyl", width: 26, depth: 26, height: 16, elevation: 0 }),
        makeThread({ id: "b-bore", threadRole: "bore", hole: true, threadClearance: 0.4, height: 12, elevation: 4 }),
      ],
      "body-nest",
    );
    const innerCap = await buildGroup(
      [
        makeCylinder({ id: "c-head", width: 26, depth: 26, height: 6, elevation: 16.2 }),
        makeThread({ id: "c-rod", threadRole: "rod", height: 10, elevation: 6.2 }),
      ],
      "inner-cap",
    );
    const outerCap = await buildGroup(
      [innerCap, makeBox({ id: "c-mark", width: 4, depth: 4, height: 4, x: 10, elevation: 22.2 })],
      "outer-cap",
    );
    await matchAndVerify(body, outerCap, [0, 0.02, 0], "nested group");
  });

  it("bundle containing cap head and hanging rod", async () => {
    const body = await buildGroup(
      [
        makeCylinder({ id: "b-cyl", width: 26, depth: 26, height: 16, elevation: 0 }),
        makeThread({ id: "b-bore", threadRole: "bore", hole: true, threadClearance: 0.4, height: 12, elevation: 4 }),
      ],
      "body-bundle",
    );
    const capBundle = makeBundle(
      [
        makeCylinder({ id: "c-head", width: 26, depth: 26, height: 6, elevation: 16.2 }),
        makeThread({ id: "c-rod", threadRole: "rod", height: 10, elevation: 6.2 }),
      ],
      "cap-bundle",
    );
    const plan = planThreadMatch([body, capBundle]);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const matched = await applyThreadStartAngleAtPath(
      capBundle,
      plan.targetPath,
      plan.newAngle,
      (parts) => buildGroupedShapeFromSelection(parts, TRIANGLE_LIMIT),
    );
    expect(matched).not.toBeNull();
    if (!matched) return;
    // Bundle has no single boolean mesh; intersect body with the restored rod child of the bundle!
    const children = restoreGroupedChildren(matched);
    const rod = children.find((c) => c.kind === "thread")!;
    const volMatched = await intersectVolume(body, rod);
    expect(volMatched).toBeLessThan(0.05);
    const volTight = await intersectVolume(body, shiftShape(rod, 0, 0.02, 0));
    expect(volTight).toBeGreaterThan(volMatched + 0.005);
    const second = planThreadMatch([body, matched]);
    expect(second.ok && !second.changed).toBe(true);
  });

  it("group whose widest part is the thread itself keeps every other part's world position within 1e-6", async () => {
    // Body with M20 tapped hole (threadQuality: 64 keeps polygonal chord error on the 20 mm mesh tiny at 23 deg turn)
    const body = await buildGroup(
      [
        makeCylinder({ id: "b-cyl", width: 30, depth: 30, height: 16, elevation: 0 }),
        makeThread({ id: "b-bore", threadRole: "bore", hole: true, threadDiameter: 20, threadPitch: 2.5, threadClearance: 0.4, threadQualityAuto: false, threadQuality: 64, height: 12, elevation: 4 }),
      ],
      "body-wide",
    );
    // Cap whose widest part is the M20 thread itself (small 8 mm stem + small 3 mm offset mark on top, well inside 20 mm)
    const cap = await buildGroup(
      [
        makeCylinder({ id: "c-stem", width: 8, depth: 8, height: 6, elevation: 16.2 }),
        makeBox({ id: "c-mark", width: 3, depth: 3, height: 3, x: 3, z: -2, elevation: 22.2 }),
        makeThread({ id: "c-rod", threadRole: "rod", threadDiameter: 20, threadPitch: 2.5, threadQualityAuto: false, threadQuality: 64, height: 10, elevation: 6.2 }),
      ],
      "cap-wide",
    );
    // Turn cap by 23 degrees about the thread axis (0, 0) so the threads stay coaxial while any uncompensated box shift would displace children in rotated world space!
    const rad = (23 * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const capTurned: WorkplaneShape = {
      ...cap,
      rotation: 23,
      x: cap.x * cos + cap.z * sin,
      z: -cap.x * sin + cap.z * cos,
    };
    const beforeChildren = restoreGroupedChildren(capTurned);
    const beforeStem = beforeChildren.find((c) => c.kind === "cylinder")!;
    const beforeMark = beforeChildren.find((c) => c.kind === "box")!;

    const { matched } = await matchAndVerify(body, capTurned, [0, 0.02, 0], "thread is widest part");

    const afterChildren = restoreGroupedChildren(matched);
    const afterStem = afterChildren.find((c) => c.kind === "cylinder")!;
    const afterMark = afterChildren.find((c) => c.kind === "box")!;

    for (const [label, before, after] of [
      ["stem", beforeStem, afterStem],
      ["mark", beforeMark, afterMark],
    ] as const) {
      const bPos = new THREE.Vector3(before.x, before.elevation ?? 0, before.z);
      const aPos = new THREE.Vector3(after.x, after.elevation ?? 0, after.z);
      expect(aPos.distanceTo(bPos), `${label} world position drift`).toBeLessThan(1e-6);
    }
  });
});
