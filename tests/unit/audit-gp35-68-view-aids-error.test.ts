// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { captureCleanImage, openTurnPictures, showWholeDesign } from "@/components/workplane/turnPictures";
import { applyViewCentre } from "@/components/workplane/viewCentre";
import { syncFaceMarks } from "@/components/workplane/viewportFaceMarks";
import { RENDER_LAYER_HELPERS, type ThreeState } from "@/components/workplane/ViewportOverlays";
import {
  applySectionClipping,
  overhangUniforms,
  RENDER_LAYER_PREVIEWS,
  setShapeColorPreview,
} from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

function makeViewState() {
  const scene = new THREE.Scene();
  const bg = new THREE.Color(0x112233);
  scene.background = bg;
  const camera = new THREE.PerspectiveCamera(45, 1.5, 0.1, 1000);
  camera.position.set(100, 100, 100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.layers.enable(RENDER_LAYER_HELPERS);
  camera.layers.enable(RENDER_LAYER_PREVIEWS);

  const head = new THREE.DirectionalLight(0xffffff, 1);
  camera.add(head, head.target);
  scene.add(camera);

  const layer = (name?: string) => {
    const group = new THREE.Group();
    if (name) group.name = name;
    scene.add(group);
    return group;
  };
  const workplaneLayer = layer("Workplane");
  const shapeLayer = layer("Shapes");
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshStandardMaterial({ color: 0x3b82f6 }));
  shapeLayer.add(mesh);
  const shape = {
    id: "b1",
    kind: "box",
    name: "Box",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    color: "#3b82f6",
    hole: false,
    locked: false,
    hidden: false,
  } as unknown as WorkplaneShape;

  const splitLayer = layer("SplitPlane");
  splitLayer.layers.set(RENDER_LAYER_PREVIEWS);

  const canvas = document.createElement("canvas");
  Object.defineProperty(canvas, "clientWidth", { value: 400, configurable: true });
  Object.defineProperty(canvas, "clientHeight", { value: 300, configurable: true });
  const fakeCtx2d = {
    createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: () => {},
  };
  const patchCanvas = () => {
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.getContext = (() => fakeCtx2d) as unknown as typeof origGetContext;
    HTMLCanvasElement.prototype.toDataURL = (() => "data:image/png;base64,ok") as typeof origToDataURL;
    return () => {
      HTMLCanvasElement.prototype.getContext = origGetContext;
      HTMLCanvasElement.prototype.toDataURL = origToDataURL;
    };
  };

  let currentTarget: THREE.WebGLRenderTarget | null = null;
  let clearHex = 0x112233;
  let clearAlpha = 1;
  const renderer = {
    domElement: canvas,
    clippingPlanes: [] as THREE.Plane[],
    getContext: () => ({ isContextLost: () => false }),
    getRenderTarget: () => currentTarget,
    setRenderTarget: (t: THREE.WebGLRenderTarget | null) => { currentTarget = t; },
    getClearColor: (out: THREE.Color) => out.setHex(clearHex),
    getClearAlpha: () => clearAlpha,
    setClearColor: (c: THREE.Color | number, a = 1) => {
      clearHex = c instanceof THREE.Color ? c.getHex() : c;
      clearAlpha = a;
    },
    getSize: (v: THREE.Vector2) => v.set(400, 300),
    render: () => {},
    readRenderTargetPixels: () => {},
  };

  const state = {
    scene,
    camera,
    controls: { target: new THREE.Vector3(0, 0, 0) },
    lights: { head },
    shapeLayer,
    shapeRecords: new Map([["b1", { shape, object: mesh, selected: false }]]),
    raycaster: new THREE.Raycaster(),
    renderer,
    workplaneLayer,
    workplanePreviewLayer: layer("WorkplanePreview"),
    flushHatchLayer: layer("FlushHatch"),
    helperLayer: layer("SelectionHelpers"),
    splitLayer,
    transformGuideLayer: layer("TransformGuides"),
    moveDimensionLayer: layer("MoveDimensions"),
    originDimensionLayer: layer("OriginDimensions"),
    cornerRulerLayer: layer("CornerRuler"),
    modifierLayer: layer("EdgeModifier"),
    sectionPlaneHelper: layer("SectionPlaneHelper"),
    sectionCapGroup: layer("SectionCap"),
    sectionPlane: null,
    needsRender: false,
  } as unknown as ThreeState;

  syncFaceMarks(state, [{ vertices: new Float32Array([0, 20, 0, 10, 20, 0, 0, 20, 10]), role: "source" }]);
  return {
    state,
    camera,
    head,
    mesh,
    shape,
    bg,
    renderer,
    getClear: () => ({ clearHex, clearAlpha }),
    getTarget: () => currentTarget,
    patchCanvas,
  };
}

function expectAidsVisible(state: ThreeState, camera: THREE.Camera, expectPlate = true) {
  expect(state.helperLayer.visible).toBe(true);
  expect(state.splitLayer!.visible).toBe(true);
  expect(state.sectionPlaneHelper!.visible).toBe(true);
  expect(state.flushHatchLayer.visible).toBe(true);
  expect(state.scene.getObjectByName("FaceMarks")!.visible).toBe(true);
  if (expectPlate) expect(state.workplaneLayer.visible).toBe(true);
  expect(camera.layers.isEnabled(RENDER_LAYER_HELPERS)).toBe(true);
  expect(camera.layers.isEnabled(RENDER_LAYER_PREVIEWS)).toBe(true);
}

describe("Audit gp35-68: view aids come back after an error at any point", () => {
  describe("showWholeDesign", () => {
    it("restores view aids and section state when applySectionClipping throws in between", () => {
      const { state, camera } = makeViewState();
      const cut = new THREE.Plane(new THREE.Vector3(1, 0, 0), 3);
      applySectionClipping(state, cut);
      overhangUniforms.uOverhangOn.value = 1;

      const origTraverse = state.shapeLayer.traverse.bind(state.shapeLayer);
      let calls = 0;
      state.shapeLayer.traverse = ((cb: (obj: THREE.Object3D) => void) => {
        calls += 1;
        if (calls === 1) throw new Error("boom in applySectionClipping");
        return origTraverse(cb);
      }) as typeof state.shapeLayer.traverse;

      try {
        expect(() => showWholeDesign(state)).toThrow("boom in applySectionClipping");
        expectAidsVisible(state, camera, true);
        expect(state.sectionPlane).toBe(cut);
        expect(overhangUniforms.uOverhangOn.value).toBe(1);
        expect(state.needsRender).toBe(true);
      } finally {
        overhangUniforms.uOverhangOn.value = 0;
      }
    });

    it("restores view aids and section cut when clearing renderer.clippingPlanes throws", () => {
      const { state, camera } = makeViewState();
      const cut = new THREE.Plane(new THREE.Vector3(1, 0, 0), 3);
      applySectionClipping(state, cut);
      const lower = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -2)];
      Object.defineProperty(state.renderer, "clippingPlanes", {
        get: () => lower,
        set: () => { throw new Error("boom setting clippingPlanes"); },
        configurable: true,
      });

      expect(() => showWholeDesign(state)).toThrow("boom setting clippingPlanes");
      expectAidsVisible(state, camera, true);
      expect(state.sectionPlane).toBe(cut);
      expect(state.needsRender).toBe(true);
    });

    it("restores view aids even when applySectionClipping throws during restore()", () => {
      const { state, camera } = makeViewState();
      const cut = new THREE.Plane(new THREE.Vector3(1, 0, 0), 3);
      applySectionClipping(state, cut);
      const restore = showWholeDesign(state);
      expect(state.helperLayer.visible).toBe(false);

      state.shapeLayer.traverse = (() => {
        throw new Error("boom restoring section");
      }) as typeof state.shapeLayer.traverse;

      expect(() => restore()).toThrow("boom restoring section");
      expectAidsVisible(state, camera, true);
      expect(state.needsRender).toBe(true);
    });
  });

  describe("captureCleanImage (window.layerlingCaptureImage)", () => {
    it("leaves view aids visible when withColorPreviewSuspended throws before drawing", () => {
      const { state, camera, mesh, shape } = makeViewState();
      setShapeColorPreview(state, { ids: ["b1"], color: "#ef4444" }, [shape]);
      state.sectionPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 3);
      mesh.traverse = (() => { throw new Error("boom suspending color preview"); }) as typeof mesh.traverse;

      expect(() => captureCleanImage(state, { plate: false, transparent: true })).toThrow("boom suspending color preview");
      expectAidsVisible(state, camera, true);
    });

    it("leaves view aids visible when withLensCentred throws before drawing", () => {
      const { state, camera } = makeViewState();
      applyViewCentre(camera, 400, 300, 120);
      camera.clearViewOffset = () => { throw new Error("boom centering lens"); };

      expect(() => captureCleanImage(state, { plate: false, transparent: true })).toThrow("boom centering lens");
      expectAidsVisible(state, camera, true);
    });

    it("restores view aids, background and clear color when setClearColor or renderFrame throws", () => {
      const { state, camera, bg, renderer, getClear, getTarget } = makeViewState();
      renderer.setClearColor = () => { throw new Error("boom in setClearColor"); };
      expect(() => captureCleanImage(state, { plate: false, transparent: true })).toThrow("boom in setClearColor");
      expectAidsVisible(state, camera, true);
      expect(state.scene.background).toBe(bg);

      const second = makeViewState();
      second.renderer.render = () => { throw new Error("boom in renderFrame"); };
      expect(() => captureCleanImage(second.state, { plate: false, transparent: true })).toThrow("boom in renderFrame");
      expectAidsVisible(second.state, second.camera, true);
      expect(second.state.scene.background).toBe(second.bg);
      expect(second.getClear()).toEqual({ clearHex: 0x112233, clearAlpha: 1 });
      expect(second.getTarget()).toBeNull();
      void getClear;
      void getTarget;
    });

    it("still restores view aids and background when setRenderTarget(null) throws in finally", () => {
      const { state, camera, bg, renderer, patchCanvas } = makeViewState();
      const unpatch = patchCanvas();
      try {
        let calls = 0;
        renderer.setRenderTarget = () => {
          calls += 1;
          if (calls === 2) throw new Error("boom unbinding target");
        };
        expect(() => captureCleanImage(state, { plate: false, transparent: true })).toThrow("boom unbinding target");
        expectAidsVisible(state, camera, true);
        expect(state.scene.background).toBe(bg);
        expect(state.needsRender).toBe(true);
      } finally {
        unpatch();
      }
    });

    it("returns a clean PNG and restores aids, background and clear color on the normal path", () => {
      const { state, camera, bg, getClear, getTarget, patchCanvas } = makeViewState();
      const unpatch = patchCanvas();
      try {
        const url = captureCleanImage(state, { plate: false, transparent: true, scale: 1 });
        expect(url).toBe("data:image/png;base64,ok");
        expectAidsVisible(state, camera, true);
        expect(state.scene.background).toBe(bg);
        expect(getClear()).toEqual({ clearHex: 0x112233, clearAlpha: 1 });
        expect(getTarget()).toBeNull();
      } finally {
        unpatch();
      }
    });

    it("is what window.layerlingCaptureImage delegates to in WorkplaneViewport.tsx", () => {
      const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
      expect(source).toContain("window.layerlingCaptureImage = (options) => captureCleanImage(state, options);");
    });
  });

  describe("openTurnPictures", () => {
    it("restores view aids, camera and headlight when renderFrame throws", () => {
      const { state, camera, head, renderer, patchCanvas } = makeViewState();
      const unpatch = patchCanvas();
      try {
        const pictures = openTurnPictures(state, 128);
        expect(pictures).not.toBeNull();
        const childrenBefore = state.scene.children.length;
        renderer.render = () => { throw new Error("boom in turn render"); };
        expect(() => pictures!.draw(0)).toThrow("boom in turn render");
        expectAidsVisible(state, camera, true);
        expect(head.parent).toBe(camera);
        expect(state.scene.children.length).toBe(childrenBefore);
        pictures!.close();
      } finally {
        unpatch();
      }
    });

    it("restores view aids, camera and headlight even when setRenderTarget throws in finally", () => {
      const { state, camera, head, renderer, patchCanvas } = makeViewState();
      const unpatch = patchCanvas();
      try {
        const pictures = openTurnPictures(state, 128);
        expect(pictures).not.toBeNull();
        const childrenBefore = state.scene.children.length;
        let setCalls = 0;
        renderer.setRenderTarget = () => {
          setCalls += 1;
          if (setCalls === 2) throw new Error("boom restoring target");
        };
        expect(() => pictures!.draw(0)).toThrow("boom restoring target");
        expectAidsVisible(state, camera, true);
        expect(head.parent).toBe(camera);
        expect(state.scene.children.length).toBe(childrenBefore);
        expect(state.needsRender).toBe(true);
        pictures!.close();
      } finally {
        unpatch();
      }
    });
  });
});
