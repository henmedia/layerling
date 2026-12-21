// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  applySectionClipping,
  flushGroupDisplayMerges,
  rebuildShapes,
} from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizePaintStroke } from "@/lib/paint";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function makeState(sectionPlane: THREE.Plane | null = null): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  const helperLayer = new THREE.Group();
  const previewLayer = new THREE.Group();
  scene.add(shapeLayer, helperLayer, previewLayer);
  return {
    scene,
    shapeLayer,
    helperLayer,
    previewLayer,
    shapeRecords: new Map(),
    raycaster: new THREE.Raycaster(),
    sectionPlane,
    needsRender: false,
  } as unknown as ThreeState;
}

function makeShape(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 10,
    rotation: 0,
    color: "#e67e22",
    ...extra,
  };
}

function edgeVertexCounts(state: ThreeState): number[] {
  const counts: number[] = [];
  state.shapeLayer.traverse((child) => {
    if (child.userData.shapeDecoration && child.userData.shapeEdge) {
      const pos = (child as THREE.LineSegments).geometry?.getAttribute("position");
      counts.push(pos?.count ?? 0);
    }
  });
  return counts;
}

describe("Audit gp21-04: display-merged group selection-only fast path parity", () => {
  it("draws the same selection edges on a display-merged group (top-level and inside a bundle) as a full rebuild", () => {
    const cylGroup = makeShape("gp21-04-merged-cyl", {
      kind: "mesh",
      width: 40,
      depth: 20,
      height: 10,
      groupedShapes: [
        makeShape("mc-1", { kind: "cylinder", x: -10, width: 20, depth: 20, height: 10, color: "#dd4422" }),
        makeShape("mc-2", { kind: "cylinder", x: 10, width: 20, depth: 20, height: 10, color: "#2244dd" }),
      ],
    });
    const outerBundle = makeShape("gp21-04-bundle-merged", {
      kind: "mesh",
      groupOperation: "bundle",
      width: 40,
      depth: 20,
      height: 10,
      groupedShapes: [cylGroup],
    });

    const wp = horizontalPlacementWorkplane();
    const warmup = makeState();
    rebuildShapes(warmup, [cylGroup, outerBundle], [], false, wp);
    flushGroupDisplayMerges();

    for (const [label, shapes, selectIds] of [
      ["top-level display-merged group", [cylGroup], ["gp21-04-merged-cyl"]],
      ["display-merged group nested in bundle", [outerBundle], ["gp21-04-bundle-merged"]],
    ] as const) {
      const fast = makeState();
      rebuildShapes(fast, [...shapes], [], false, wp);
      rebuildShapes(fast, [...shapes], [...selectIds], false, wp);

      const full = makeState();
      rebuildShapes(full, [...shapes], [...selectIds], false, wp);

      expect(edgeVertexCounts(fast), label).toEqual(edgeVertexCounts(full));
    }
  });

  it("keeps section clipping, display finishes, and selection depth bias in sync across selection fast path", () => {
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 5);
    const wp = horizontalPlacementWorkplane();
    const shapes = [
      makeShape("gp21-04-metal", { finish: "metal" }),
      makeShape("gp21-04-hole", { hole: true, x: 30 }),
      makeShape("gp21-04-ruler", { kind: "ruler", width: 80, depth: 15, height: 3, x: 60 }),
    ];

    const fast = makeState(plane);
    applySectionClipping(fast, plane);
    try {
      rebuildShapes(fast, shapes, [], false, wp);
      rebuildShapes(fast, shapes, ["gp21-04-metal", "gp21-04-hole", "gp21-04-ruler"], false, wp);

      const full = makeState(plane);
      applySectionClipping(full, plane);
      rebuildShapes(full, shapes, ["gp21-04-metal", "gp21-04-hole", "gp21-04-ruler"], false, wp);

      const collect = (state: ThreeState) => {
        const out: unknown[] = [];
        state.shapeLayer.traverse((child) => {
          if (child instanceof THREE.Mesh && child.userData.shapeSurface) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            out.push(mats.map((m) => ({
              polygonOffset: m.polygonOffset,
              polygonOffsetUnits: m.polygonOffsetUnits,
              clipping: m.clippingPlanes?.length ?? 0,
              metalness: (m as THREE.MeshStandardMaterial).metalness,
            })));
          }
        });
        return out;
      };
      expect(collect(fast)).toEqual(collect(full));
    } finally {
      applySectionClipping(fast, null);
    }
  });

  it("draws the same selection edges on a painted twisted body as on a full rebuild", () => {
    const wp = horizontalPlacementWorkplane();
    const stroke = normalizePaintStroke({
      mode: "fill",
      color: "#00ff00",
      size: [20, 10, 20],
      point: [0, 10, 0],
      normal: [0, 1, 0],
    })!;
    const paintedTwisted = makeShape("gp21-04-paint-twist", {
      extrudeTwist: 30,
      paint: [stroke],
    });
    const paintedPlain = makeShape("gp21-04-paint-plain", {
      x: 30,
      paint: [stroke],
    });

    const fast = makeState();
    rebuildShapes(fast, [paintedTwisted, paintedPlain], [], false, wp);
    rebuildShapes(fast, [paintedTwisted, paintedPlain], ["gp21-04-paint-twist", "gp21-04-paint-plain"], false, wp);

    const full = makeState();
    rebuildShapes(full, [paintedTwisted, paintedPlain], ["gp21-04-paint-twist", "gp21-04-paint-plain"], false, wp);

    expect(edgeVertexCounts(fast)).toEqual(edgeVertexCounts(full));
    // Twisted body uses the 25-degree crease threshold (hundreds of vertices), not 1-degree band diagonals (tens of thousands).
    expect(edgeVertexCounts(full)[0]).toBeLessThan(1000);
  });
});
