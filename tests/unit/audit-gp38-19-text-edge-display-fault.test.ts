import path from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { rebuildShapes } from "@/components/workplane/viewportShapeObjects";
import { measuredShapeExtent, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { clearUnplacedMeshCache, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { forgetManifoldRuntime, loadedManifoldRuntime, madeToKeep, manifoldFaults, measuredForView } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { textDisplayGeometry, textEdgeExportPieces, textEdgeGeometry } from "@/lib/textFill";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold } from "./breakManifold";

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

const viewState = () =>
  ({
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    helperLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane: null,
    officialShapeLayerActive: false,
    needsRender: false,
  }) as unknown as ThreeState;

let textAsset: (typeof toolbarShapeAssets)[number];

beforeAll(async () => {
  await loadTextFonts();
  textAsset = toolbarShapeAssets.find((asset) => asset.kind === "text")!;
});

const makeText = (id: string, extra: Partial<WorkplaneShape>) =>
  canonicalizeShape({ ...makeShapeFromAsset(textAsset, { x: 0, z: 0 }), id, text: "Ab", height: 4, ...extra } as WorkplaneShape);

describe("audit gp38-19: textFill display memory faults never reach React uncaught", () => {
  beforeEach(() => {
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    vi.stubGlobal("window", { location: { href: "http://localhost/" }, dispatchEvent: () => true });
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("does not throw uncaught into React render when geometryIsSolid hits a plain-Error memory fault on edged text", async () => {
    const edged = makeText("edged-oom", { textEdge: { kind: "chamfer", size: 0.4, side: "both" } });
    for (const msg of ["Aborted(OOM)", "bad_alloc", "Cannot enlarge memory"]) {
      forgetManifoldRuntime();
      clearUnplacedMeshCache();
      const runtime = await getManifoldRuntime();
      const origOfMesh = runtime.Manifold.ofMesh;
      runtime.Manifold.ofMesh = (() => {
        throw new Error(msg);
      }) as typeof origOfMesh;
      try {
        const state = viewState();
        expect(() => rebuildShapes(state, [edged], []), msg).not.toThrow();
        const width = new THREE.Box3().setFromObject(state.shapeRecords.get(edged.id)!.object).getSize(new THREE.Vector3()).x;
        expect(width, msg).toBeGreaterThan(3);
        const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)] as const;
        expect(() => measuredForView(() => measuredShapeExtent({ ...edged, rotation: 15 }, ...axes, new THREE.Vector3())), msg).not.toThrow();
      } finally {
        runtime.Manifold.ofMesh = origOfMesh;
      }
    }
  }, 30_000);

  it("stops before textEdgeSlabGeometry and returns plain letters when geometryIsSolid hits a RuntimeError in display", async () => {
    const edged = makeText("edged-rt", { textEdge: { kind: "chamfer", size: 0.4, side: "both" } });
    const runtime = await getManifoldRuntime();
    const origOfMesh = runtime.Manifold.ofMesh;
    const origExtrude = runtime.Manifold.extrude;
    let extrudeCallsAfterDrop = 0;
    runtime.Manifold.ofMesh = (() => {
      throw new WebAssembly.RuntimeError("memory access out of bounds");
    }) as typeof origOfMesh;
    runtime.Manifold.extrude = ((...args: Parameters<typeof origExtrude>) => {
      if (loadedManifoldRuntime() !== runtime) extrudeCallsAfterDrop += 1;
      return origExtrude.apply(runtime.Manifold, args);
    }) as typeof origExtrude;
    try {
      const faultsBefore = manifoldFaults();
      expect(textEdgeGeometry(runtime, edged)).toBeNull();
      expect(extrudeCallsAfterDrop).toBe(0);
      expect(manifoldFaults()).toBe(faultsBefore + 1);
      expect(loadedManifoldRuntime()).toBeNull();
    } finally {
      runtime.Manifold.ofMesh = origOfMesh;
      runtime.Manifold.extrude = origExtrude;
    }

    // Export path (textEdgeExportPieces) must STILL rethrow the Manifold fault.
    forgetManifoldRuntime();
    const exportRuntime = await getManifoldRuntime();
    const origExportOfMesh = exportRuntime.Manifold.ofMesh;
    exportRuntime.Manifold.ofMesh = (() => {
      throw new WebAssembly.RuntimeError("memory access out of bounds");
    }) as typeof origExportOfMesh;
    try {
      expect(() => textEdgeExportPieces(exportRuntime, edged)).toThrow("memory access out of bounds");
    } finally {
      exportRuntime.Manifold.ofMesh = origExportOfMesh;
    }

    // Viewport display path falls back cleanly to plain letters (not a 0.001 mm dot), while madeToKeep / direct meshForShape throw.
    forgetManifoldRuntime();
    clearUnplacedMeshCache();
    const displayRuntime = await getManifoldRuntime();
    const origDisplayOfMesh = displayRuntime.Manifold.ofMesh;
    displayRuntime.Manifold.ofMesh = (() => {
      throw new WebAssembly.RuntimeError("memory access out of bounds");
    }) as typeof origDisplayOfMesh;
    try {
      const state = viewState();
      expect(() => rebuildShapes(state, [edged], [])).not.toThrow();
      const width = new THREE.Box3().setFromObject(state.shapeRecords.get(edged.id)!.object).getSize(new THREE.Vector3()).x;
      expect(width).toBeGreaterThan(3);
    } finally {
      displayRuntime.Manifold.ofMesh = origDisplayOfMesh;
    }

    forgetManifoldRuntime();
    clearUnplacedMeshCache();
    const keepRuntime = await getManifoldRuntime();
    const origKeepOfMesh = keepRuntime.Manifold.ofMesh;
    keepRuntime.Manifold.ofMesh = (() => {
      throw new WebAssembly.RuntimeError("memory access out of bounds");
    }) as typeof origKeepOfMesh;
    try {
      expect(() => textDisplayGeometry(edged)).toThrow("memory access out of bounds");
    } finally {
      keepRuntime.Manifold.ofMesh = origKeepOfMesh;
    }

    forgetManifoldRuntime();
    clearUnplacedMeshCache();
    const keepMeshRuntime = await getManifoldRuntime();
    const origKeepMeshOfMesh = keepMeshRuntime.Manifold.ofMesh;
    keepMeshRuntime.Manifold.ofMesh = (() => {
      throw new WebAssembly.RuntimeError("memory access out of bounds");
    }) as typeof origKeepMeshOfMesh;
    try {
      expect(() => madeToKeep(() => meshForShape(edged))).toThrow("memory access out of bounds");
    } finally {
      keepMeshRuntime.Manifold.ofMesh = origKeepMeshOfMesh;
    }
  });

  it("does not call textFillComponents on a broken runtime after textFillClosedGeometry catches a RuntimeError", async () => {
    const stroked = makeText("stroke-rt", { textStroke: { width: 1.2, align: "outside", join: "round", cap: "round" } });
    const runtime = await getManifoldRuntime();
    const broken = breakManifold(runtime, 2);
    const faultsBefore = manifoldFaults();
    const state = viewState();
    expect(() => rebuildShapes(state, [stroked], [])).not.toThrow();
    const width = new THREE.Box3().setFromObject(state.shapeRecords.get(stroked.id)!.object).getSize(new THREE.Vector3()).x;
    expect(manifoldFaults()).toBe(faultsBefore + 1);
    expect(width).toBeGreaterThan(3);
    expect(broken.after).toBe(0);
  });
});
