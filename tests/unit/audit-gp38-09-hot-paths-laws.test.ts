import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { syncLidPreviewOverlay, syncStretchPreviewOverlay } from "@/components/workplane/LidPreviewOverlay";
import { renderFrame, scaleFlushHatchToView, showFaceMarksThroughPlates, splitFlushHatchAtPlates } from "@/components/workplane/renderFrame";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { arrayOverallSize, boxFootprint, turnedFootprint, type ArrayFootprint, type ArrayPlacement } from "@/lib/arrayOverallSize";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { buildFlushHatchMesh, computeFlushHatch, type FlushHatchBodyInput } from "@/lib/flushHatch";
import { historyFreedBytes, historyStepSizes, historyTotalBytes } from "@/lib/historyStepSizes";
import { rotateAroundVertical } from "@/lib/shapeArray";
import { growsPastItsCorners } from "@/lib/tagCableOffset";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Independent quadratic oracle for growsPastItsCorners (tests every grown point near z against every old triangle). */
function naiveGrowsPastItsCorners(old: ArrayLike<number>, grown: ArrayLike<number>, z: number, reach: number, limit: number): boolean {
  const tri = new THREE.Triangle();
  const pt = new THREE.Vector3();
  const near = new THREE.Vector3();
  const count = Math.floor(old.length / 9);
  for (let at = 0; at + 2 < grown.length; at += 3) {
    if (Math.abs(grown[at + 2] - z) > reach) continue;
    pt.set(grown[at], grown[at + 1], grown[at + 2]);
    let found = false;
    for (let i = 0; i < count; i += 1) {
      const from = i * 9;
      tri.a.fromArray(old, from);
      tri.b.fromArray(old, from + 3);
      tri.c.fromArray(old, from + 6);
      if (tri.closestPointToPoint(pt, near).distanceTo(pt) <= limit) {
        found = true;
        break;
      }
    }
    if (!found) return true;
  }
  return false;
}

function referenceArrayOverallSize(
  footprints: readonly (ArrayFootprint | null)[],
  placements: readonly ArrayPlacement[],
  center: { x: number; y: number },
) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const originals = footprints.map((_f, at) => ({ at, degrees: 0, dx: 0, dy: 0, dz: 0 }));
  for (const { at, degrees, dx, dy, dz } of [...originals, ...placements]) {
    const fp = footprints[at];
    if (!fp) continue;
    minY = Math.min(minY, fp.minY + dy);
    maxY = Math.max(maxY, fp.maxY + dy);
    if (degrees && fp.unrotated && fp.outline.length > 0) {
      let fMinX = Infinity, fMaxX = -Infinity, fMinZ = Infinity, fMaxZ = -Infinity;
      for (const p of fp.outline) {
        fMinX = Math.min(fMinX, p.x); fMaxX = Math.max(fMaxX, p.x);
        fMinZ = Math.min(fMinZ, p.z); fMaxZ = Math.max(fMaxZ, p.z);
      }
      const mid = { x: (fMinX + fMaxX) / 2, z: (fMinZ + fMaxZ) / 2 };
      const turned = rotateAroundVertical(mid, center, degrees);
      const sx = turned.x - mid.x + dx;
      const sz = turned.z - mid.z + dz;
      minX = Math.min(minX, fMinX + sx); maxX = Math.max(maxX, fMaxX + sx);
      minZ = Math.min(minZ, fMinZ + sz); maxZ = Math.max(maxZ, fMaxZ + sz);
      continue;
    }
    for (const p of fp.outline) {
      const turned = degrees ? rotateAroundVertical(p, center, degrees) : p;
      minX = Math.min(minX, turned.x + dx); maxX = Math.max(maxX, turned.x + dx);
      minZ = Math.min(minZ, turned.z + dz); maxZ = Math.max(maxZ, turned.z + dz);
    }
  }
  const size = { x: maxX - minX, y: maxZ - minZ, z: maxY - minY };
  return Object.values(size).every(Number.isFinite) ? size : null;
}

describe("audit gp38-09: hot-path laws (flush hatch, previews, cable tag, arrayOverallSize, historyStepSizes)", () => {
  it("zooming and orbiting with flush faces enabled triggers zero geometry rebuilds and preserves plate/mark handling", () => {
    const scene = new THREE.Scene();
    const workplaneLayer = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: true }),
    );
    plate.name = "WorkplaneBase";
    plate.rotation.x = -Math.PI / 2;
    plate.updateMatrixWorld(true);
    workplaneLayer.add(plate);

    const shapeLayer = new THREE.Group();
    for (let i = 0; i < 60; i += 1) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshStandardMaterial()));
      g.position.set((i % 10) * 15, 5, Math.floor(i / 10) * 15);
      shapeLayer.add(g);
    }

    const flushHatchLayer = new THREE.Group();
    flushHatchLayer.name = "FlushHatch";
    const boxGeo = new THREE.BoxGeometry(20, 20, 20);
    const bodyA: FlushHatchBodyInput = {
      id: "a",
      meshes: [{ geometry: boxGeo, matrixWorld: new THREE.Matrix4() }],
    };
    const bodyB: FlushHatchBodyInput = {
      id: "b",
      meshes: [{ geometry: boxGeo, matrixWorld: new THREE.Matrix4().makeTranslation(10, 0, 0) }],
    };
    const overlay = computeFlushHatch([bodyA, bodyB], ["a"]);
    const hatchGroup = buildFlushHatchMesh(overlay);
    expect(hatchGroup).not.toBeNull();
    flushHatchLayer.add(hatchGroup!);

    const faceMarks = new THREE.Group();
    faceMarks.name = "FaceMarks";
    const markMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4, 4, 4),
      new THREE.MeshBasicMaterial({ transparent: true, depthTest: true }),
    );
    markMesh.position.set(0, -10, 0);
    markMesh.updateMatrixWorld(true);
    faceMarks.add(markMesh);

    scene.add(workplaneLayer, shapeLayer, flushHatchLayer, faceMarks);
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 2000);
    const renderer = {
      getSize: (v: THREE.Vector2) => v.set(1440, 900),
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(1440, 900),
      getRenderTarget: () => null,
      render: () => undefined,
    } as unknown as THREE.WebGLRenderer;

    const initialGeos: THREE.BufferGeometry[] = [];
    flushHatchLayer.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) initialGeos.push((obj as THREE.Mesh).geometry);
    });
    expect(initialGeos.length).toBeGreaterThan(0);

    const state = {
      renderer,
      scene,
      camera,
      controls: { target: new THREE.Vector3(0, 0, 0) },
      shapeLayer,
      shapeRecords: new Map(),
      sectionPlane: null,
    };

    for (let step = 0; step < 60; step += 1) {
      const dist = 40 + step * 8;
      const angle = step * 0.25;
      camera.position.set(Math.cos(angle) * dist, 80, Math.sin(angle) * dist);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld(true);
      renderFrame(state as never);
    }

    const afterGeos: THREE.BufferGeometry[] = [];
    flushHatchLayer.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) afterGeos.push((obj as THREE.Mesh).geometry);
    });
    expect(afterGeos).toEqual(initialGeos);

    // Verify showFaceMarksThroughPlates & splitFlushHatchAtPlates match with or without skipLayer.
    camera.position.set(0, 120, 120);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    scaleFlushHatchToView(state);
    const undoA = showFaceMarksThroughPlates(scene, camera);
    expect(undoA).not.toBeNull();
    expect((plate.material as THREE.MeshBasicMaterial).depthWrite).toBe(false);
    undoA!();
    expect((plate.material as THREE.MeshBasicMaterial).depthWrite).toBe(true);

    const undoB = showFaceMarksThroughPlates(scene, camera, shapeLayer);
    expect(undoB).not.toBeNull();
    expect((plate.material as THREE.MeshBasicMaterial).depthWrite).toBe(false);
    undoB!();
    expect((plate.material as THREE.MeshBasicMaterial).depthWrite).toBe(true);

    const undoHatch = splitFlushHatchAtPlates(state);
    undoHatch?.();
  });

  it("LidPreviewOverlay and stretch previews build zero wasted shapeEdge lines across diverse shapes", () => {
    const kinds = ["box", "cylinder", "cone", "tube", "torus", "gear", "polygon", "pyramid", "roof", "wedge"] as const;
    const shapes = kinds.map((kind, i) => canonicalizeShape({
      id: `prev-${i}`,
      name: kind,
      kind,
      color: "#3b82f6",
      x: i * 30,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 12,
      rotation: 0,
    } as WorkplaneShape));

    const lidState = { scene: new THREE.Scene(), needsRender: false } as unknown as ThreeState;
    syncLidPreviewOverlay(lidState, shapes.map((shape) => ({ shape, role: "lid" as const })));
    let wastedLidEdges = 0;
    let hiddenLidLines = 0;
    lidState.scene.traverse((obj) => {
      if (obj.userData?.shapeEdge) wastedLidEdges += 1;
      if ((obj as THREE.LineSegments).isLineSegments && !obj.visible) hiddenLidLines += 1;
    });
    expect(wastedLidEdges).toBe(0);
    expect(hiddenLidLines).toBe(0);

    const stretchState = { scene: new THREE.Scene(), needsRender: false } as unknown as ThreeState;
    syncStretchPreviewOverlay(stretchState, shapes);
    let wastedStretchEdges = 0;
    let hiddenStretchLines = 0;
    stretchState.scene.traverse((obj) => {
      if (obj.userData?.shapeEdge) wastedStretchEdges += 1;
      if ((obj as THREE.LineSegments).isLineSegments && !obj.visible) hiddenStretchLines += 1;
    });
    expect(wastedStretchEdges).toBe(0);
    expect(hiddenStretchLines).toBe(0);
  });

  it("arrayOverallSize hoisted rotation matches rotateAroundVertical across 150 seeded random placement sets", () => {
    const rng = mulberry32(20261227);
    for (let c = 0; c < 150; c += 1) {
      const fpCount = 1 + Math.floor(rng() * 4);
      const footprints: Array<ArrayFootprint | null> = [];
      for (let f = 0; f < fpCount; f += 1) {
        if (rng() < 0.15) {
          footprints.push(null);
          continue;
        }
        if (rng() < 0.4) {
          const x0 = (rng() - 0.5) * 40;
          const z0 = (rng() - 0.5) * 40;
          const y0 = (rng() - 0.5) * 20;
          footprints.push(boxFootprint({
            minX: x0, maxX: x0 + 2 + rng() * 30,
            minY: y0, maxY: y0 + 2 + rng() * 20,
            minZ: z0, maxZ: z0 + 2 + rng() * 30,
          }, rng() < 0.4));
        } else {
          const pts = Array.from({ length: 12 }, () => ({
            x: (rng() - 0.5) * 40,
            y: (rng() - 0.5) * 20,
            z: (rng() - 0.5) * 40,
          }));
          footprints.push(turnedFootprint((cb) => { for (const p of pts) cb(p.x, p.y, p.z); }));
        }
      }
      const placements: ArrayPlacement[] = Array.from({ length: Math.floor(rng() * 25) }, () => ({
        at: Math.floor(rng() * fpCount),
        degrees: rng() < 0.2 ? 0 : (rng() - 0.5) * 720,
        dx: (rng() - 0.5) * 100,
        dy: (rng() - 0.5) * 50,
        dz: (rng() - 0.5) * 100,
      }));
      const center = { x: (rng() - 0.5) * 60, y: (rng() - 0.5) * 60 };
      const got = arrayOverallSize(footprints, placements, center);
      const want = referenceArrayOverallSize(footprints, placements, center);
      if (want === null) {
        expect(got).toBeNull();
      } else {
        expect(got).not.toBeNull();
        expect(Math.abs(got!.x - want.x)).toBeLessThan(1e-11);
        expect(Math.abs(got!.y - want.y)).toBeLessThan(1e-11);
        expect(Math.abs(got!.z - want.z)).toBeLessThan(1e-11);
      }
    }
  });

  it("tagCableOffset.growsPastItsCorners matches quadratic oracle across 80 seeded random meshes including narrow-X", () => {
    const rng = mulberry32(771122);
    for (let c = 0; c < 80; c += 1) {
      const narrow = c % 4 === 0;
      const triCount = 5 + Math.floor(rng() * 35);
      const old = new Float32Array(triCount * 9);
      for (let i = 0; i < triCount; i += 1) {
        const bx = narrow ? (rng() - 0.5) * 0.5 : (rng() - 0.5) * 120;
        const by = (rng() - 0.5) * 20;
        const bz = (rng() - 0.5) * 40;
        const span = 1 + rng() * 6;
        old.set([
          bx, by, bz,
          bx + (narrow ? 0.1 : span), by + (rng() - 0.5) * span, bz + (rng() - 0.5) * span,
          bx + (narrow ? -0.1 : (rng() - 0.5) * span), by + span, bz + (rng() - 0.5) * span,
        ], i * 9);
      }
      const ptCount = 8 + Math.floor(rng() * 25);
      const grown = new Float32Array(ptCount * 3);
      for (let i = 0; i < ptCount; i += 1) {
        const pick = Math.floor(rng() * triCount) * 9;
        const jitter = rng() < 0.7 ? 0.5 : 8;
        grown[i * 3] = old[pick] + (rng() - 0.5) * jitter;
        grown[i * 3 + 1] = old[pick + 1] + (rng() - 0.5) * jitter;
        grown[i * 3 + 2] = old[pick + 2] + (rng() - 0.5) * jitter;
      }
      const z = (rng() - 0.5) * 20;
      const reach = 2 + rng() * 15;
      const limit = 0.5 + rng() * 5;
      expect(growsPastItsCorners(old, grown, z, reach, limit), `case ${c}`).toBe(naiveGrowsPastItsCorners(old, grown, z, reach, limit));
    }
  });

  it("historyStepSizes computes identical totals and freed bytes with shared edgeTreatmentHistory and pictures", () => {
    const baseBox = canonicalizeShape({
      id: "h-1", name: "Box", kind: "box", color: "#3b82f6",
      x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0,
    } as WorkplaneShape);
    const bigPicture = "A".repeat(3000);
    const sharedEdgeHistory = [{
      kind: "fillet" as const,
      amount: 2,
      before: {
        ...baseBox,
        surfaceTexture: { pattern: "image", imageOwn: { data: bigPicture } } as unknown as WorkplaneShape["surfaceTexture"],
      },
      feature: { surfaceTexture: { pattern: "image", imageOwn: { data: bigPicture } } } as unknown as NonNullable<WorkplaneShape["edgeTreatmentHistory"]>[number]["feature"],
    }] as unknown as NonNullable<WorkplaneShape["edgeTreatmentHistory"]>;

    const shapeWithEdge = canonicalizeShape({
      ...baseBox,
      id: "h-edge",
      edgeTreatmentHistory: sharedEdgeHistory,
    } as WorkplaneShape);
    const shapeWithTex = canonicalizeShape({
      ...baseBox,
      id: "h-tex",
      surfaceTexture: { pattern: "image", imageOwn: { data: "B".repeat(2500) } } as unknown as WorkplaneShape["surfaceTexture"],
      surfaceTextureLayers: [{ pattern: "image", imageOwn: { data: "C".repeat(2500) } }] as unknown as WorkplaneShape["surfaceTextureLayers"],
      vase: { patternImage: { data: "D".repeat(2500) } } as unknown as WorkplaneShape["vase"],
    } as WorkplaneShape);

    const entries = [
      editorHistoryEntry([baseBox], []),
      editorHistoryEntry([shapeWithEdge, shapeWithTex], []),
      editorHistoryEntry([{ ...shapeWithEdge, x: 10 }, { ...shapeWithTex, x: 10 }], []),
      editorHistoryEntry([{ ...shapeWithEdge, x: 20 }], []),
    ];
    const sizes = historyStepSizes(entries);
    expect(sizes.total).toBe(historyTotalBytes(entries));
    expect(sizes.own.length).toBe(entries.length);
    expect(sizes.own[0]).toBeGreaterThan(0);
    // Deleting steps 1 and 2 together must free the textures (B, C, D) that only they hold.
    const freed12 = historyFreedBytes(entries, [1, 2]);
    expect(freed12).toBeGreaterThan(sizes.own[1] + sizes.own[2]);
    // Deleting step 1, 2, 3 together frees the shared edgeTreatmentHistory and its picture A too.
    const freed123 = historyFreedBytes(entries, [1, 2, 3]);
    expect(freed123).toBeGreaterThan(freed12);
  });
});
