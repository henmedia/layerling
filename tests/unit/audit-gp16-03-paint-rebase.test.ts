import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  appendEditorHistorySnapshot,
  editorHistoryEntry,
  historyStateAt,
} from "@/lib/editorHistory";
import { DEFAULT_PAINT_TOOL, type PaintStroke, type PaintToolSettings } from "@/lib/paint";
import {
  brushWidthFactor,
  paintLassoStroke,
  paintStrokeAt,
  rebasePaintStrokes,
  stretchedLassoFrame,
} from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
const makeBox = (patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }),
  id: "box-1",
  name: "Box",
  color: "#1c7ed6",
  width: 30,
  height: 30,
  depth: 30,
  size: 30,
  ...patch,
} as WorkplaneShape);
const settings = (patch: Partial<PaintToolSettings>): PaintToolSettings => ({ ...DEFAULT_PAINT_TOOL, ...patch });

function makeRng(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    range: (min: number, max: number) => min + next() * (max - min),
    bool: (p = 0.5) => next() < p,
  };
}

describe("Audit gp16-03: stretchedLassoFrame and rebasePaintStrokes under non-uniform stretch", () => {
  it("keeps an orthonormal ray-preserving frame when a wide perspective lasso is stretched non-uniformly", () => {
    // Shrunken failure from seeded probe: slanted perspective view (sc = 0.7) + non-uniform Z-stretch (0.92, 0.91, 2.6).
    const forward = new THREE.Vector3(-0.7, -0.6, -0.38).normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    const sc = 0.7;
    const outline: Array<[number, number]> = [[-sc, -sc], [sc, -sc], [sc, sc], [-sc, sc]];
    const stroke: PaintStroke = {
      mode: "lasso",
      color: "#e03131",
      size: [30, 30, 30],
      origin: [28, 39, 15],
      right: right.toArray() as [number, number, number],
      up: up.toArray() as [number, number, number],
      forward: forward.toArray() as [number, number, number],
      perspective: true,
      outline,
    };
    const stretch = new THREE.Vector3(0.92, 0.91, 2.6);

    const frame = stretchedLassoFrame(stroke, stretch);
    expect(frame).not.toBeNull();
    if (!frame) return;

    // Frame axes must be finite and orthonormal.
    expect(frame.right.length()).toBeCloseTo(1, 6);
    expect(frame.up.length()).toBeCloseTo(1, 6);
    expect(frame.forward.length()).toBeCloseTo(1, 6);
    expect(Math.abs(frame.right.dot(frame.up))).toBeLessThan(1e-6);
    expect(Math.abs(frame.right.dot(frame.forward))).toBeLessThan(1e-6);
    expect(Math.abs(frame.up.dot(frame.forward))).toBeLessThan(1e-6);

    // Every stretched corner ray must match the new frame's ray direction.
    for (let i = 0; i < outline.length; i++) {
      const [ox, oy] = outline[i];
      const [nx, ny] = frame.outline[i];
      expect(Number.isFinite(nx) && Number.isFinite(ny)).toBe(true);
      const oldRay = right.clone().multiplyScalar(ox).addScaledVector(up, oy).add(forward).multiply(stretch).normalize();
      const newRay = frame.right.clone().multiplyScalar(nx).addScaledVector(frame.up, ny).add(frame.forward).normalize();
      expect(oldRay.dot(newRay)).toBeGreaterThan(1 - 1e-6);
    }

    // Rebased stroke on a stretched box keeps an orthonormal frame.
    const from = makeBox({ width: 27.6, height: 27.3, depth: 78, size: 27.6, paint: [stroke] });
    const to = makeBox({ id: "box-2", width: 27.6, height: 27.3, depth: 78, size: 27.6 });
    const [rebased] = rebasePaintStrokes([stroke], from, to);
    expect(rebased).toBeDefined();
    const r = new THREE.Vector3(...rebased.right!);
    const u = new THREE.Vector3(...rebased.up!);
    const f = new THREE.Vector3(...rebased.forward!);
    expect(Math.abs(r.dot(u))).toBeLessThan(1e-4);
    expect(Math.abs(r.dot(f))).toBeLessThan(1e-4);
    expect(Math.abs(u.dot(f))).toBeLessThan(1e-4);
  });

  it("preserves exact output for narrow perspective lassos that already succeeded", () => {
    const forward = new THREE.Vector3(0, 0, -1);
    const right = new THREE.Vector3(1, 0, 0);
    const up = new THREE.Vector3(0, 1, 0);
    const stroke: PaintStroke = {
      mode: "lasso",
      color: "#e03131",
      size: [20, 20, 20],
      origin: [0, 10, 60],
      right: right.toArray() as [number, number, number],
      up: up.toArray() as [number, number, number],
      forward: forward.toArray() as [number, number, number],
      perspective: true,
      outline: [[-0.1, -0.1], [0.1, -0.1], [0.1, 0.1], [-0.1, 0.1]],
    };
    const frame = stretchedLassoFrame(stroke, new THREE.Vector3(2, 1, 1));
    expect(frame).not.toBeNull();
    expect(frame!.forward.toArray()).toEqual([0, 0, -1]);
    expect(frame!.outline[0][0]).toBeCloseTo(-0.2, 9);
    expect(frame!.outline[0][1]).toBeCloseTo(-0.1, 9);
  });

  it("seeded invariants across 60 random stretches, lassos, brush widths, and undo history", () => {
    const rng = makeRng(160399);
    const base = makeBox();
    for (let i = 0; i < 60; i++) {
      const n = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1));
      const t = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1));
      const stretch = new THREE.Vector3(rng.range(0.2, 4), rng.range(0.2, 4), rng.range(0.2, 4));
      const factor = brushWidthFactor(n, t, stretch);
      if (factor !== null) {
        expect(Number.isFinite(factor) && factor > 0).toBe(true);
      }

      const dir = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1));
      if (dir.lengthSq() < 0.05) continue;
      dir.normalize();
      const refUp = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(dir, refUp).normalize();
      const up = new THREE.Vector3().crossVectors(right, dir).normalize();
      const perspective = rng.bool(0.7);
      const sc = perspective ? rng.range(0.1, 0.85) : rng.range(2, 15);
      const lasso = paintLassoStroke(
        base,
        { origin: dir.clone().multiplyScalar(-50), right, up, forward: dir, perspective },
        [[-sc, -sc], [sc, -sc], [sc, sc], [-sc, sc]],
        settings({ mode: "lasso", color: "#e03131" }),
      )!;
      const frame = stretchedLassoFrame(lasso, stretch);
      expect(frame).not.toBeNull();
      if (!frame) continue;
      expect(Math.abs(frame.right.dot(frame.up))).toBeLessThan(1e-4);
      expect(Math.abs(frame.right.dot(frame.forward))).toBeLessThan(1e-4);
      expect(Math.abs(frame.up.dot(frame.forward))).toBeLessThan(1e-4);
      for (let k = 0; k < lasso.outline!.length; k++) {
        const [ox, oy] = lasso.outline![k];
        const [nx, ny] = frame.outline[k];
        expect(Number.isFinite(nx) && Number.isFinite(ny)).toBe(true);
        if (perspective) {
          const oldRay = right.clone().multiplyScalar(ox).addScaledVector(up, oy).add(dir).multiply(stretch).normalize();
          const newRay = frame.right.clone().multiplyScalar(nx).addScaledVector(frame.up, ny).add(frame.forward).normalize();
          expect(oldRay.dot(newRay)).toBeGreaterThan(1 - 1e-4);
        }
      }
    }

    // Undo returns the exact paint
    const c1 = paintStrokeAt(base, { x: 0, y: 15, z: 15 }, { x: 0, y: 0, z: 1 }, settings({ mode: "circle", color: "#e03131", diameter: 8 }))!;
    const c2 = paintStrokeAt(base, { x: 0, y: 15, z: 15 }, { x: 0, y: 0, z: 1 }, settings({ mode: "fill", color: "#2f9e44", angle: 30 }))!;
    let entries = [editorHistoryEntry([base], [], "init")];
    let idx = 0;
    const s1 = appendEditorHistorySnapshot(entries, idx, editorHistoryEntry([{ ...base, paint: [c1] }], [base.id], "p1"));
    entries = s1.entries; idx = s1.index;
    const s2 = appendEditorHistorySnapshot(entries, idx, editorHistoryEntry([{ ...base, paint: [c1, c2] }], [base.id], "p2"));
    entries = s2.entries; idx = s2.index;
    expect(historyStateAt(entries, 0)?.shapes[0].paint).toBeUndefined();
    expect(historyStateAt(entries, 1)?.shapes[0].paint).toEqual([c1]);
    expect(historyStateAt(entries, 2)?.shapes[0].paint).toEqual([c1, c2]);
  });
});
