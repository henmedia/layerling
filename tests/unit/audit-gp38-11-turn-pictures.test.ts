// @vitest-environment jsdom
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { openTurnPictures } from "@/components/workplane/turnPictures";
import { RENDER_LAYER_HELPERS, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { RENDER_LAYER_MODIFIERS, RENDER_LAYER_PREVIEWS, turnTagsShown } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

afterEach(() => {
  turnTagsShown(null, []);
});

describe("Audit gp38-11: openTurnPictures strips overlays, flipped tags, and releases canvas", () => {
  it("strips flush hatch, snap guides, gizmos, and flipped letter tags in openTurnPictures, and releases canvas on close", () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1.5, 0.1, 1000);
    camera.position.set(100, 100, 100);
    camera.lookAt(0, 0, 0);
    camera.layers.enable(RENDER_LAYER_HELPERS);
    camera.layers.enable(RENDER_LAYER_MODIFIERS);
    camera.layers.enable(RENDER_LAYER_PREVIEWS);
    const head = new THREE.DirectionalLight(0xffffff, 1);
    camera.add(head, head.target);
    scene.add(camera);

    const group = (name: string, layer?: number) => {
      const g = new THREE.Group();
      g.name = name;
      if (layer !== undefined) g.layers.set(layer);
      scene.add(g);
      return g;
    };
    const shapeLayer = group("Shapes");
    const tagGroup = new THREE.Group();
    tagGroup.add(new THREE.Mesh(new THREE.BoxGeometry(20, 4, 10), new THREE.MeshStandardMaterial()));
    shapeLayer.add(tagGroup);
    const tagShape = {
      id: "tag-1",
      kind: "box",
      name: "NameTag",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 10,
      height: 4,
      rotation: 0,
      color: "#ffffff",
      hole: false,
      locked: false,
      hidden: false,
    } as unknown as WorkplaneShape;

    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", { value: 400, configurable: true });
    Object.defineProperty(canvas, "clientHeight", { value: 300, configurable: true });
    const fakeCtx2d = {
      createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: () => {},
    };
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = (() => fakeCtx2d) as unknown as typeof origGetContext;

    const flushHatchLayer = group("FlushHatch", RENDER_LAYER_PREVIEWS);
    const helperLayer = group("SelectionHelpers", RENDER_LAYER_HELPERS);
    const modifierLayer = group("EdgeModifier", RENDER_LAYER_MODIFIERS);
    const splitLayer = group("SplitPlane", RENDER_LAYER_PREVIEWS);
    const sectionPlaneHelper = group("SectionPlaneHelper", RENDER_LAYER_HELPERS);
    const workplaneLayer = group("Workplane");
    const heightSnapGuides = group("HeightSnapGuides");
    const objectSnapGuides = group("ObjectSnapGuides");
    const objectSnapPanes = group("ObjectSnapPanes");
    const faceMarks = group("FaceMarks");

    const observedDuringRender: {
      flush: boolean;
      helper: boolean;
      modifier: boolean;
      split: boolean;
      sectionHelper: boolean;
      workplane: boolean;
      heightSnap: boolean;
      objectSnap: boolean;
      snapPanes: boolean;
      faceMarks: boolean;
      tagRotZ: number;
      camHelpers: boolean;
      camPreviews: boolean;
      camModifiers: boolean;
    }[] = [];

    const renderer = {
      domElement: canvas,
      clippingPlanes: [],
      getContext: () => ({ isContextLost: () => false }),
      getRenderTarget: () => null,
      setRenderTarget: () => {},
      getSize: (v: THREE.Vector2) => v.set(400, 300),
      render: (_s: THREE.Scene, cam: THREE.Camera) => {
        observedDuringRender.push({
          flush: flushHatchLayer.visible,
          helper: helperLayer.visible,
          modifier: modifierLayer.visible,
          split: splitLayer.visible,
          sectionHelper: sectionPlaneHelper.visible,
          workplane: workplaneLayer.visible,
          heightSnap: heightSnapGuides.visible,
          objectSnap: objectSnapGuides.visible,
          snapPanes: objectSnapPanes.visible,
          faceMarks: faceMarks.visible,
          tagRotZ: tagGroup.rotation.z,
          camHelpers: cam.layers.isEnabled(RENDER_LAYER_HELPERS),
          camPreviews: cam.layers.isEnabled(RENDER_LAYER_PREVIEWS),
          camModifiers: cam.layers.isEnabled(RENDER_LAYER_MODIFIERS),
        });
      },
      readRenderTargetPixels: () => {},
    };

    const state = {
      scene,
      camera,
      controls: { target: new THREE.Vector3(0, 0, 0) },
      lights: { head },
      shapeLayer,
      shapeRecords: new Map([["tag-1", { shape: tagShape, object: tagGroup, selected: false }]]),
      raycaster: new THREE.Raycaster(),
      renderer,
      workplaneLayer,
      workplanePreviewLayer: group("WorkplanePreview", RENDER_LAYER_PREVIEWS),
      flushHatchLayer,
      helperLayer,
      splitLayer,
      transformGuideLayer: group("TransformGuides", RENDER_LAYER_HELPERS),
      moveDimensionLayer: group("MoveDimensions", RENDER_LAYER_HELPERS),
      originDimensionLayer: group("OriginDimensions", RENDER_LAYER_HELPERS),
      cornerRulerLayer: group("CornerRuler", RENDER_LAYER_HELPERS),
      modifierLayer,
      sectionPlaneHelper,
      sectionPlane: null,
      needsRender: false,
    } as unknown as ThreeState;

    try {
      turnTagsShown(state, ["tag-1"]);
      expect(tagGroup.rotation.z).toBeCloseTo(Math.PI, 6);

      const pictures = openTurnPictures(state, 640);
      expect(pictures).not.toBeNull();
      expect(tagGroup.rotation.z).toBeCloseTo(Math.PI, 6);

      pictures!.draw(0);
      expect(observedDuringRender).toEqual([{
        flush: false,
        helper: false,
        modifier: false,
        split: false,
        sectionHelper: false,
        workplane: false,
        heightSnap: false,
        objectSnap: false,
        snapPanes: false,
        faceMarks: false,
        tagRotZ: 0,
        camHelpers: false,
        camPreviews: false,
        camModifiers: false,
      }]);

      expect(flushHatchLayer.visible).toBe(true);
      expect(helperLayer.visible).toBe(true);
      expect(heightSnapGuides.visible).toBe(true);
      expect(objectSnapGuides.visible).toBe(true);
      expect(objectSnapPanes.visible).toBe(true);
      expect(tagGroup.rotation.z).toBeCloseTo(Math.PI, 6);

      pictures!.close();
      expect(pictures!.canvas.width).toBe(0);
      expect(pictures!.canvas.height).toBe(0);
    } finally {
      HTMLCanvasElement.prototype.getContext = origGetContext;
    }
  });
});
