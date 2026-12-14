import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  projectToScreen,
  projectToScreenInFront,
  syncCornerRulerToolOverlay,
  syncNoteOverlay,
  syncRulerDimensionOverlay,
  syncTapeOverlay,
  type CornerRulerInstance,
  type CornerRulerOverlayState,
  type NoteOverlayState,
  type RulerDimensionOverlayState,
  type TapeModel,
  type TapeOverlayState,
  type ThreeState,
} from "@/components/workplane/ViewportOverlays";
import { syncProtractorOverlay, type ProtractorModel, type ProtractorOverlayState } from "@/components/workplane/viewportProtractor";
import { syncSectionMeasureOverlay, type SectionMeasureModel, type SectionMeasureOverlayState } from "@/components/workplane/viewportTape";
import { syncClearanceMarkOverlay, type ClearanceMarkOverlayState } from "@/components/workplane/ClearanceMarkOverlay";
import { pointAsSeen, angleAtVertex } from "@/lib/protractor";
import { nearestReferenceOnScreen, pivotReference } from "@/lib/referencePoints";
import { sectionMeasurement } from "@/lib/sectionMeasure";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

function makePerspectiveState(width = 800, height = 600): ThreeState {
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 6000);
  // Camera at (0, 0, 50) looking toward -Z: points with z > 50 lie behind the camera!
  camera.position.set(0, 0, 50);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const canvas = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width, height }),
  };
  const renderer = {
    domElement: canvas,
    getSize: (target: THREE.Vector2) => target.set(width, height),
  };

  return {
    camera,
    renderer,
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    shapeRecords: new Map(),
    raycaster: new THREE.Raycaster(),
    cornerRulerLayer: new THREE.Group(),
    sectionPlane: null,
    needsRender: false,
  } as unknown as ThreeState;
}

describe("audit gp2-07: behind-camera perspective projection guards and section measurement frame", () => {
  it("projectToScreenInFront and nearestReferenceOnScreen reject behind-camera points that mirror onto the viewport", () => {
    const state = makePerspectiveState();
    const behind = new THREE.Vector3(0, 0, 90);
    // Raw projection mirrors behind-camera point directly onto viewport center (400, 300).
    const mirrored = projectToScreen(behind, state);
    expect(mirrored.x).toBeCloseTo(400, 3);
    expect(mirrored.y).toBeCloseTo(300, 3);
    expect(projectToScreenInFront(behind, state)).toBeNull();

    const points = [{ id: "behind", x: 0, y: 0, z: 90 }, { id: "front", x: 1, y: 0, z: 10 }];
    const hit = nearestReferenceOnScreen(
      points,
      (p) => projectToScreenInFront(new THREE.Vector3(p.x, p.y, p.z), state),
      { x: 400, y: 300 },
      5,
    );
    expect(hit).toBeNull();
    expect(
      pivotReference(
        points,
        { visible: true, faceCentre: false },
        (p) => projectToScreenInFront(new THREE.Vector3(p.x, p.y, p.z), state),
        { x: 400, y: 300 },
        5,
      ),
    ).toBeNull();
  });

  it("syncNoteOverlay marks behind-camera and eye-plane notes behind, while keeping notes beyond camera.far visible", () => {
    const state = makePerspectiveState();
    const ref = { current: null as NoteOverlayState | null };
    let out: NoteOverlayState | null = null;
    syncNoteOverlay(
      state,
      [
        { id: "behind", text: "Behind", x: 0, y: 0, z: 80 },
        { id: "at-eye", text: "Eye", x: 0, y: 0, z: 50 },
        { id: "far-front", text: "Far", x: 0, y: 0, z: -7000 },
      ],
      true,
      ref,
      (next) => { out = next; },
    );
    expect(out?.notes.find((n) => n.id === "behind")?.behind).toBe(true);
    expect(out?.notes.find((n) => n.id === "at-eye")?.behind).toBe(true);
    // In front of camera at distance 7050 > camera.far (6000): projected.z > 1, yet still in front of camera!
    const farNote = out?.notes.find((n) => n.id === "far-front");
    expect(farNote?.behind).toBe(false);
    expect(Number.isFinite(farNote?.screenX)).toBe(true);
  });

  it("syncProtractorOverlay and pointAsSeen do not invert or mirror legs when a point lies behind the perspective camera", () => {
    // Eye at z = 50 looking along -Z (normal = (0, 0, 1)), vertex at origin, leg A along +X, leg B orbited to z = 80 (behind original eye).
    const view = { normal: { x: 0, y: 0, z: 1 }, eye: { x: 0, y: 0, z: 50 } };
    const seenBehind = pointAsSeen({ x: 0, y: 0, z: 0 }, { x: 0, y: 20, z: 80 }, view);
    // Must flatten onto the vertex plane (+Y), not invert through eye to -Y!
    expect(seenBehind.y).toBeGreaterThan(0);
    expect(angleAtVertex({ x: 0, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }, { x: 0, y: 20, z: 80 }, view)).toBeCloseTo(90, 5);

    const state = makePerspectiveState();
    const model: ProtractorModel = {
      kind: "points",
      points: [
        { id: "p1", x: 0, y: 0, z: 10 },
        { id: "p2", x: 20, y: 0, z: 10 },
        { id: "p3", x: 0, y: 10, z: 120 }, // behind camera at z = 50
      ],
      faces: [],
      hoverPoint: null,
      hoverFace: null,
      view: null,
    };
    const ref = { current: null as ProtractorOverlayState | null };
    let out: ProtractorOverlayState | null = null;
    syncProtractorOverlay(state, true, model, ref, (v) => { out = typeof v === "function" ? v(out) : v; });
    expect(out).not.toBeNull();
    // Only the 2 in-front dots are emitted; behind-camera p3 dot is omitted and legs have finite clipped coords.
    expect(out!.dots).toHaveLength(2);
    for (const leg of out!.legs) {
      expect(leg.points).not.toContain("NaN");
    }
  });

  it("syncSectionMeasureOverlay clips behind-camera outlines, updates when far loops change, and applies rotated section frames", () => {
    const state = makePerspectiveState();
    const longFirstLoop = {
      closed: false,
      points: Array.from({ length: 12 }, (_, i) => ({ u: i * 2, v: 0 })),
    };
    const makeModel = (secondX: number): SectionMeasureModel => ({
      axis: "y",
      offset: 0,
      frame: null,
      loops: [
        longFirstLoop,
        { closed: false, points: [{ u: secondX, v: 10 }, { u: secondX + 10, v: 10 }] },
      ],
      a: null,
      b: null,
      hover: null,
    });
    const ref = { current: null as SectionMeasureOverlayState | null };
    let out: SectionMeasureOverlayState | null = null;
    syncSectionMeasureOverlay(state, true, makeModel(100), ref, (v) => { out = typeof v === "function" ? v(out) : v; }, 2);
    const firstOutlines = out!.outlines;
    // Moving loop[1] from 100 -> 200 keeps string length and outlines[0].slice(0, 40) identical, yet must update!
    syncSectionMeasureOverlay(state, true, makeModel(200), ref, (v) => { out = typeof v === "function" ? v(out) : v; }, 2);
    expect(out!.outlines).not.toEqual(firstOutlines);

    // Loop completely behind camera (z = 90..110 > camera z = 50) clips to zero runs.
    const behindModel: SectionMeasureModel = {
      axis: "y",
      offset: 0,
      frame: null,
      loops: [{ closed: true, points: [{ u: -10, v: 90 }, { u: 10, v: 90 }, { u: 10, v: 110 }] }],
      a: { u: 0, v: 90 },
      b: null,
      hover: null,
    };
    syncSectionMeasureOverlay(state, true, behindModel, ref, (v) => { out = typeof v === "function" ? v(out) : v; }, 2);
    expect(out!.outlines).toEqual([]);
    expect(out!.a).toBeNull();

    // Rotated section frame (vertical wall facing +X: yAxis = (1,0,0), xAxis = (0,0,-1), zAxis = (0,1,0)):
    // moving along local v (+10) moves +10 along world Y (editor Z / height), NOT depth!
    const verticalFrame = {
      origin: { x: 5, y: 0, z: 0 },
      xAxis: { x: 0, y: 0, z: -1 },
      yAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: 1, z: 0 },
    };
    const measured = sectionMeasurement({ u: 0, v: 0 }, { u: 0, v: 10 }, "y", 0, [], verticalFrame);
    expect(measured.distance).toBeCloseTo(10, 6);
    expect(measured.deltaHeight).toBeCloseTo(10, 6);
    expect(measured.deltaDepth).toBeCloseTo(0, 6);
  });

  it("syncTapeOverlay, syncClearanceMarkOverlay, syncRulerDimensionOverlay, and syncCornerRulerToolOverlay hide behind-camera handles and clip lines", () => {
    const state = makePerspectiveState();

    // Tape hover in front (z = 20) with thickness exit behind camera (z = 90): line is clipped and end circle hidden.
    const tapeModel: TapeModel = {
      points: [],
      segments: [],
      startPointId: null,
      hover: { x: 0, y: 0, z: 20, thickness: { exit: [0, 0, 90], value: 70 } },
    };
    const tapeRef = { current: null as TapeOverlayState | null };
    let tapeOut: TapeOverlayState | null = null;
    syncTapeOverlay(state, tapeModel, tapeRef, (v) => { tapeOut = typeof v === "function" ? v(tapeOut) : v; }, 2, { shapes: [], selectedIds: [] });
    expect(tapeOut?.hover?.thickness).toBeDefined();
    expect(tapeOut?.hover?.thickness?.endShown).toBe(false);

    // Clearance mark completely behind camera clears overlay instead of mirroring onto screen center.
    const clearRef = { current: null as ClearanceMarkOverlayState | null };
    let clearOut: ClearanceMarkOverlayState | null = null;
    syncClearanceMarkOverlay(
      state,
      { kind: "tight", a: [-5, 0, 90], b: [5, 0, 90], label: "0.2 mm", box: { min: [-5, 0, 90], max: [5, 0, 90] }, request: 1 },
      clearRef,
      (v) => { clearOut = typeof v === "function" ? v(clearOut) : v; },
    );
    expect(clearOut).toBeNull();

    // Framing square whose corner lies behind camera (z = 100) marks handleBehind and disables behind-camera grip.
    const ruler: CornerRulerInstance = {
      id: "cr-1",
      corner: { x: 0, y: 0, z: 100 },
      workplane: horizontalPlacementWorkplane(),
      frame: { xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: -1 }, normal: { x: 0, y: 1, z: 0 } },
      armLengthX: 40, // ends at (40, 0, 100) -> behind camera
      armLengthZ: 120, // ends at (0, 0, -20) -> in front of camera!
    };
    const crRef = { current: null as CornerRulerOverlayState | null };
    let crOut: CornerRulerOverlayState | null = null;
    syncCornerRulerToolOverlay(state, [ruler], [], [], crRef, (v) => { crOut = typeof v === "function" ? v(crOut) : v; }, 2);
    expect(crOut?.items[0].handleBehind).toBe(true);
    expect(crOut?.items[0].ends.x.grip).toBe(false);
    expect(crOut?.items[0].ends.z.grip).toBe(true);

    // Physical ruler behind camera omits mirrored dimension items.
    const shapes: WorkplaneShape[] = [
      { id: "r1", name: "Ruler", kind: "ruler", color: "#888", x: 0, z: 100, size: 100, width: 100, depth: 12, height: 2, rotation: 0 },
      { id: "b1", name: "Box", kind: "box", color: "#369", x: 0, z: 80, size: 20, width: 20, depth: 20, height: 10, rotation: 0 },
    ];
    const rdRef = { current: null as RulerDimensionOverlayState | null };
    let rdOut: RulerDimensionOverlayState | null = null;
    syncRulerDimensionOverlay(state, shapes, rdRef, (v) => { rdOut = typeof v === "function" ? v(rdOut) : v; }, 2);
    expect(rdOut?.items).toEqual([]);
  });
});
