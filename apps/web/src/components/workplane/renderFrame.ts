import * as THREE from "three";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import { updateSplitPlaneArrowScale } from "@/components/workplane/viewportScene";
import { flushHatchSpacing, setFlushHatchSpacing } from "@/lib/flushHatch";
import { worldLengthForScreenPixels } from "@/lib/workplaneGrid";

/** What drawing one frame needs: the main view's state, or the second view's camera on the same scene. */
export type FrameState = Pick<ThreeState, "renderer" | "scene" | "camera" | "shapeLayer" | "shapeRecords" | "sectionPlane"> & {
  /** What the view turns around: how far off it lies is the zoom the hatching of flush faces goes by. */
  controls?: { target: THREE.Vector3 };
};

// The cut a hole makes in a body is drawn from depth textures rather than from a
// boolean. A hole fragment lies inside a body when it falls between the body's
// near and its far depth at that pixel, and a body fragment lies inside a hole
// the same way; four depth textures carry those bounds. Nothing runs on the CPU
// for it, so the preview keeps up with a shape while it is being dragged, and no
// result has to be cached or dropped when a gesture starts.
const CUT_PREVIEW_COLOR = 0x30363a;
const CUT_PREVIEW_OPACITY = 0.34;
// Window depth is not linear, so a bias in window units opens a gap where the cut
// meets the surface that grows as the view is pulled back. The band is widened by it
// rather than narrowed, so a hole flush with a face stays visible - the cutter pads
// by 0.05 the same way - and the bias only has to be big enough to break a tie.
const CUT_PREVIEW_DEPTH_BIAS = 1e-7;

type CutPreviewResources = {
  bodiesNear: THREE.WebGLRenderTarget;
  bodiesFar: THREE.WebGLRenderTarget;
  frontDepth: THREE.MeshBasicMaterial;
  backDepth: THREE.MeshBasicMaterial;
  // The hole shaded where it lies inside a body: what is going to be cut out,
  // drawn on the hole itself. Nothing has to know the shape of either body - only
  // whether a fragment sits between the near and the far depth of the other one.
  ink: THREE.ShaderMaterial;
  width: number;
  height: number;
};

// Each renderer has its own: the second view's window draws with a WebGL context of its own,
// and a size shared by both would make each frame throw the other's away.
const cutPreviewResourcesByRenderer = new WeakMap<THREE.WebGLRenderer, CutPreviewResources>();

function cutPreviewInkMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // Both sides, so the far wall of a hole that goes right through fills the cut.
    // The stencil keeps one layer per pixel, so the two walls cannot add up to a
    // darker ring.
    side: THREE.DoubleSide,
    stencilWrite: true,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilRef: 1,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.ReplaceStencilOp,
    uniforms: {
      nearDepth: { value: null },
      farDepth: { value: null },
      resolution: { value: new THREE.Vector2(1, 1) },
      // Written straight into the frame, so the tint keeps the values it was
      // given instead of being converted twice.
      tint: { value: new THREE.Color().setHex(CUT_PREVIEW_COLOR, THREE.LinearSRGBColorSpace) },
      opacity: { value: CUT_PREVIEW_OPACITY },
      bias: { value: CUT_PREVIEW_DEPTH_BIAS },
    },
    vertexShader: [
      "void main() {",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform sampler2D nearDepth;",
      "uniform sampler2D farDepth;",
      "uniform vec2 resolution;",
      "uniform vec3 tint;",
      "uniform float opacity;",
      "uniform float bias;",
      "void main() {",
      "  // Both sides are window-space depth, so they compare directly.",
      "  float depth = gl_FragCoord.z;",
      "  vec2 uv = gl_FragCoord.xy / resolution;",
      "  float near = texture2D(nearDepth, uv).r;",
      "  float far = texture2D(farDepth, uv).r;",
      "  if (depth < near - bias || depth > far + bias) {",
      "    discard;",
      "  }",
      "  gl_FragColor = vec4(tint, opacity);",
      "}",
    ].join("\n"),
  });
}

function cutPreviewDepthTarget(width: number, height: number) {
  const depthTexture = new THREE.DepthTexture(width, height);
  depthTexture.format = THREE.DepthFormat;
  depthTexture.type = THREE.UnsignedIntType;
  const target = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture,
  });
  target.texture.colorSpace = THREE.NoColorSpace;
  return target;
}

export function disposeCutPreviewResources(renderer: THREE.WebGLRenderer) {
  const resources = cutPreviewResourcesByRenderer.get(renderer);
  if (!resources) {
    return;
  }
  [resources.bodiesNear, resources.bodiesFar].forEach((target) =>
    target.dispose(),
  );
  [
    resources.frontDepth,
    resources.backDepth,
    resources.ink,
  ].forEach((material) => material.dispose());
  cutPreviewResourcesByRenderer.delete(renderer);
}

function cutPreviewResourcesFor(renderer: THREE.WebGLRenderer, width: number, height: number) {
  const cached = cutPreviewResourcesByRenderer.get(renderer);
  if (cached && cached.width === width && cached.height === height) {
    return cached;
  }
  disposeCutPreviewResources(renderer);
  const resources: CutPreviewResources = {
    bodiesNear: cutPreviewDepthTarget(width, height),
    bodiesFar: cutPreviewDepthTarget(width, height),
    frontDepth: new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      depthFunc: THREE.LessDepth,
      side: THREE.FrontSide,
    }),
    backDepth: new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      depthFunc: THREE.LessDepth,
      side: THREE.BackSide,
    }),
    ink: cutPreviewInkMaterial(),
    width,
    height,
  };
  cutPreviewResourcesByRenderer.set(renderer, resources);
  return resources;
}

type ScreenRect = { minX: number; minY: number; maxX: number; maxY: number };

const rectBox = new THREE.Box3();
const rectCorner = new THREE.Vector4();
const rectMatrix = new THREE.Matrix4();

/**
 * Where an object can cover pixels, as a rectangle in normalised device coordinates widened by `margin`:
 * the eight corners of its world box, projected. A box reaching to or behind the camera covers everything.
 */
function screenRectOf(object: THREE.Object3D, matrix: THREE.Matrix4, margin: number): ScreenRect | null {
  rectBox.setFromObject(object);
  if (rectBox.isEmpty()) return null;
  const rect: ScreenRect = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (let corner = 0; corner < 8; corner += 1) {
    rectCorner.set(
      corner & 1 ? rectBox.max.x : rectBox.min.x,
      corner & 2 ? rectBox.max.y : rectBox.min.y,
      corner & 4 ? rectBox.max.z : rectBox.min.z,
      1,
    ).applyMatrix4(matrix);
    if (!(rectCorner.w > 1e-6)) return { minX: -Infinity, minY: -Infinity, maxX: Infinity, maxY: Infinity };
    const x = rectCorner.x / rectCorner.w;
    const y = rectCorner.y / rectCorner.w;
    if (x < rect.minX) rect.minX = x;
    if (x > rect.maxX) rect.maxX = x;
    if (y < rect.minY) rect.minY = y;
    if (y > rect.maxY) rect.maxY = y;
  }
  rect.minX -= margin;
  rect.minY -= margin;
  rect.maxX += margin;
  rect.maxY += margin;
  return rect;
}

function rectsMeet(a: ScreenRect, b: ScreenRect) {
  return a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;
}

/**
 * The bodies whose depth can matter for the ink: only those covering a pixel some hole covers. The ink is
 * drawn on hole pixels alone and reads the bodies' nearest front and back depth there, so a body whose
 * projected box meets no hole's leaves every ink pixel as it was, wherever it lies in depth. Culling by
 * world boxes would not do: a body in front of a hole set in another body hides the ink there (it has no
 * depth test of its own) without touching the hole.
 */
export function cutPreviewBodiesNearHoles(bodies: THREE.Object3D[], holes: THREE.Object3D[], camera: THREE.Camera, size: THREE.Vector2) {
  camera.updateMatrixWorld();
  rectMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  // Two pixels of slack for rasterisation at the edge of a box.
  const margin = 4 / Math.max(1, Math.min(size.x, size.y));
  const holeRects = holes.map((hole) => screenRectOf(hole, rectMatrix, margin)).filter((rect): rect is ScreenRect => rect !== null);
  if (holeRects.length === 0) return [];
  return bodies.filter((body) => {
    const rect = screenRectOf(body, rectMatrix, margin);
    return rect !== null && holeRects.some((holeRect) => rectsMeet(rect, holeRect));
  });
}

function drawCutPreviews(state: FrameState) {
  const allBodies: THREE.Object3D[] = [];
  const holes: THREE.Object3D[] = [];
  state.shapeRecords.forEach((record) => {
    const object = record.object;
    if (!object || record.shape.hidden || !object.visible) {
      return;
    }
    if (record.shape.hole) {
      holes.push(object);
    } else {
      allBodies.push(object);
    }
  });
  if (allBodies.length === 0 || holes.length === 0) {
    return;
  }

  const renderer = state.renderer;
  const scene = state.scene;
  const camera = state.camera;
  const frameTarget = renderer.getRenderTarget();
  const size = frameTarget
    ? new THREE.Vector2(frameTarget.width, frameTarget.height)
    : renderer.getDrawingBufferSize(new THREE.Vector2());
  if (size.x <= 0 || size.y <= 0) {
    return;
  }
  // Without a body under any hole the cleared depth (1.0) discards every ink fragment: nothing to draw.
  const bodies = cutPreviewBodiesNearHoles(allBodies, holes, camera, size);
  if (bodies.length === 0) {
    return;
  }
  const resources = cutPreviewResourcesFor(renderer, size.x, size.y);

  // Every body is hidden in the passes, also those left out of the depth: only the chosen ones draw there.
  // Edge lines inside shape groups must also be hidden: WebGL CULL_FACE does not cull GL_LINES, so backDepth
  // would otherwise write front edge lines into bodiesFar and issue three extra passes of line draw calls.
  const shapes = [...allBodies, ...holes];
  const wasVisible = new Map(shapes.map((object) => [object, object.visible] as const));
  const hiddenLines: THREE.Object3D[] = [];
  shapes.forEach((shape) => {
    shape.traverse((child) => {
      if ((child as THREE.Line).isLine && child.visible) {
        child.visible = false;
        hiddenLines.push(child);
      }
    });
  });
  const previousAutoClear = renderer.autoClear;
  const previousOverride = scene.overrideMaterial;
  const previousBackground = scene.background;
  const previousMask = camera.layers.mask;

  const renderSet = (visible: THREE.Object3D[]) => {
    const wanted = new Set(visible);
    shapes.forEach((object) => {
      object.visible = wanted.has(object);
    });
  };

  try {
    renderer.autoClear = false;
    camera.layers.set(RENDER_LAYER_SHAPES);
    // A scene background is repainted by every render() call, and this renders
    // the scene four more times; left alone it would wipe the frame.
    scene.background = null;

    // The section plane clips per material, and these are the preview's own: without
    // it the depth textures keep the geometry that was cut away, and the ink lands in
    // the removed half. Where the plane is gone the depth reads 1.0, which discards
    // the ink there by itself.
    const sectionPlane = state.sectionPlane ?? null;
    for (const material of [resources.frontDepth, resources.backDepth]) {
      if ((material.clippingPlanes?.[0] ?? null) !== sectionPlane) {
        material.clippingPlanes = sectionPlane ? [sectionPlane] : null;
        material.needsUpdate = true;
      }
    }

    const depthPass = (
      visible: THREE.Object3D[],
      material: THREE.Material,
      target: THREE.WebGLRenderTarget,
    ) => {
      renderSet(visible);
      renderer.setRenderTarget(target);
      renderer.clear(true, true, false);
      scene.overrideMaterial = material;
      renderer.render(scene, camera);
    };

    depthPass(bodies, resources.frontDepth, resources.bodiesNear);
    depthPass(bodies, resources.backDepth, resources.bodiesFar);

    // The hole is drawn once, over the frame, and shaded where it lies inside a
    // body. The stencil decides which of its fragments gets a pixel: one layer, so
    // the shading stays even wherever the hole turns back on itself.
    resources.ink.uniforms.nearDepth.value = resources.bodiesNear.depthTexture;
    resources.ink.uniforms.farDepth.value = resources.bodiesFar.depthTexture;
    (resources.ink.uniforms.resolution.value as THREE.Vector2).set(
      resources.width,
      resources.height,
    );
    renderSet(holes);
    renderer.setRenderTarget(frameTarget);
    renderer.clear(false, false, true);
    scene.overrideMaterial = resources.ink;
    renderer.render(scene, camera);
  } finally {
    hiddenLines.forEach((line) => {
      line.visible = true;
    });
    shapes.forEach((object) => {
      object.visible = wasVisible.get(object) ?? true;
    });
    scene.overrideMaterial = previousOverride;
    scene.background = previousBackground;
    camera.layers.mask = previousMask;
    renderer.autoClear = previousAutoClear;
    renderer.setRenderTarget(frameTarget);
  }
}

const plateNormal = new THREE.Vector3();
const plateCenter = new THREE.Vector3();

/**
 * The plate is see-through and drawn before the see-through bodies, so a body above it is not laid over by
 * it (viewportScene.ts). Seen from below the plate is in front of them instead, and drawn first it hid them
 * completely (#894). The plate of the active workplane stays first and splits the see-through bodies instead
 * (splitSeeThroughAtPlate); the muted reference plate is drawn after them from its back side, so they show
 * through it, faded. Returns the active plate, if there is one.
 */
const cameraLooks = new THREE.Vector3();

/**
 * Which side of a plane (through `point`, along `normal`) the camera sees it from: 1 the side the normal points to,
 * -1 the other. A flat (orthographic) camera sees every point along the same direction, while its position only
 * sits on the orbit round the target: a plate away from that point (a raised workplane) could lie past it, and the
 * side by position came out wrong while the camera still looked at the plate from the front (Antigravity, round 31).
 */
export function cameraSideOfPlane(camera: THREE.Camera, point: THREE.Vector3, normal: THREE.Vector3): 1 | -1 {
  if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
    const facing = -camera.getWorldDirection(cameraLooks).dot(normal);
    if (facing !== 0) return facing > 0 ? 1 : -1;
  }
  return cameraLooks.copy(camera.position).sub(point).dot(normal) >= 0 ? 1 : -1;
}

const thinNormal = new THREE.Vector3();
const thinCentre = new THREE.Vector3();

/**
 * Thins the plate while it is looked at from below (Discussion #2962). `percent` is of the plate's usual opacity:
 * 100 leaves it as it is, 0 takes it away and leaves the grid. The plate stops writing depth then, so an unseen
 * plate hides nothing either. It decides anew for every camera that draws it and puts the material back after
 * the draw: what runs before a frame (the face marks) reads the plate as it usually is.
 */
export function thinPlateFromBelow(surface: THREE.Mesh<THREE.BufferGeometry, THREE.Material>, percent: number) {
  if (percent >= 100) return;
  let usual: { opacity: number; depthWrite: boolean } | null = null;
  surface.onBeforeRender = (_renderer, _scene, camera) => {
    thinNormal.set(0, 0, 1).transformDirection(surface.matrixWorld);
    if (cameraSideOfPlane(camera, thinCentre.setFromMatrixPosition(surface.matrixWorld), thinNormal) > 0) return;
    const { opacity, depthWrite } = surface.material;
    usual = { opacity, depthWrite };
    surface.material.opacity = (opacity * percent) / 100;
    surface.material.depthWrite = false;
  };
  surface.onAfterRender = () => {
    if (!usual) return;
    Object.assign(surface.material, usual);
    usual = null;
  };
}

function traverseVisibleExcluding(root: THREE.Object3D, exclude: THREE.Object3D | undefined, visit: (object: THREE.Object3D) => void) {
  if (!root.visible || root === exclude) return;
  visit(root);
  const children = root.children;
  for (let i = 0; i < children.length; i += 1) {
    traverseVisibleExcluding(children[i], exclude, visit);
  }
}

function findNamedLayer(root: THREE.Object3D, name: string, exclude?: THREE.Object3D): THREE.Object3D | undefined {
  if (root.name === name) return root;
  const children = root.children;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (child.name === name) return child;
  }
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (child === exclude) continue;
    const found = child.getObjectByName(name);
    if (found) return found;
  }
  return undefined;
}

function orderPlatesForView(scene: THREE.Scene, camera: THREE.Camera, skipLayer?: THREE.Object3D) {
  let activePlate: THREE.Object3D | null = null;
  // Only plates that are drawn: the view bar's switch hides them on their parent layer, and a hidden plate must not cut
  // see-through bodies in two (Antigravity, round 32).
  traverseVisibleExcluding(scene, skipLayer, (object) => {
    if (object.name === "WorkplaneBase") {
      activePlate = object;
      object.renderOrder = -10;
      return;
    }
    if (object.name !== "WorkplaneBaseReference") return;
    plateNormal.set(0, 0, 1).transformDirection(object.matrixWorld);
    object.getWorldPosition(plateCenter);
    const behind = cameraSideOfPlane(camera, plateCenter, plateNormal) < 0;
    object.renderOrder = behind ? 10 : -10;
  });
  return activePlate as THREE.Object3D | null;
}

const nearSide = new THREE.Plane();
const farSide = new THREE.Plane();
const bodyCenter = new THREE.Vector3();
// The far half of a see-through material: a clone that clips to the other side of the plate. One per material,
// dropped with it.
const farHalfMaterials = new WeakMap<THREE.Material, THREE.MeshStandardMaterial>();
const farHalves = new WeakMap<THREE.Mesh, THREE.Mesh>();
const EMPTY_SPLIT_GEOMETRY = new THREE.BufferGeometry();
const EMPTY_SPLIT_MATERIAL = new THREE.MeshBasicMaterial();
// A face lying on the plate - the floor of a body standing on it - belongs to the near half for sure.
const NEAR_HALF_TOLERANCE = 1e-3;

function farHalfMaterial(material: THREE.MeshStandardMaterial) {
  let half = farHalfMaterials.get(material);
  if (!half) {
    half = material.clone();
    // clone() leaves out the overhang stripes, which are put into the shader on compile.
    half.onBeforeCompile = material.onBeforeCompile;
    half.customProgramCacheKey = material.customProgramCacheKey;
    farHalfMaterials.set(material, half);
    // Its shader program goes when the material it was made from goes; the WeakMap alone only drops the object.
    const clone = half;
    material.addEventListener("dispose", () => clone.dispose());
  }
  half.color.copy(material.color);
  half.opacity = material.opacity;
  return half;
}

/**
 * The plate writes depth, so whatever see-through lies behind it from the camera - holes and see-through
 * bodies are drawn after it - failed the depth test and was gone: below the plate seen from above (#1077),
 * above it seen from below (#894). Solid bodies are drawn before every see-through thing and show through
 * the plate, faded. A see-through body is drawn in two halves now, cut at the plate: the far half goes before
 * the plate like a solid body, the near half after it as before, so the plate lays over neither more nor
 * less than it covers. Each half once, also beyond the edge of the plate. Returns what to undo after the frame.
 */
export function splitSeeThroughAtPlate(state: Pick<FrameState, "scene" | "camera" | "shapeLayer" | "sectionPlane">, plate: THREE.Object3D) {
  plateNormal.set(0, 0, 1).transformDirection(plate.matrixWorld);
  plate.getWorldPosition(plateCenter);
  const cameraSide = cameraSideOfPlane(state.camera, plateCenter, plateNormal);
  // three.js keeps what lies on the positive side of a clipping plane.
  nearSide.setFromNormalAndCoplanarPoint(plateNormal.clone().multiplyScalar(cameraSide), plateCenter);
  farSide.copy(nearSide).negate();
  farSide.constant -= NEAR_HALF_TOLERANCE;
  nearSide.constant += NEAR_HALF_TOLERANCE;
  const section = state.sectionPlane ?? null;
  const nearPlanes = section ? [nearSide, section] : [nearSide];
  const farPlanes = section ? [farSide, section] : [farSide];

  const halves: THREE.Mesh[] = [];
  const clipped = new Set<THREE.Material>();
  // A body with several materials (painted, a bin with letters in their own colour, a reference image) is split the
  // same way when it is see-through; it was skipped and gone behind the plate from some sides (Antigravity, round 31).
  const standard = (entry: THREE.Material): entry is THREE.MeshStandardMaterial => entry instanceof THREE.MeshStandardMaterial;
  // From the layer, not the records: the edge tool draws its bodies without records (#1982).
  state.shapeLayer.children.forEach((object) => {
    object.traverseVisible((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material;
      let materials: THREE.MeshStandardMaterial[];
      if (Array.isArray(material)) {
        if (material.length === 0 || !material.every(standard) || !material.some((entry) => entry.transparent)) return;
        materials = material;
      } else {
        if (!(material instanceof THREE.MeshStandardMaterial) || !material.transparent) return;
        materials = [material];
      }
      const geometry = mesh.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const sphere = geometry.boundingSphere;
      if (!sphere) return;
      bodyCenter.copy(sphere.center).applyMatrix4(mesh.matrixWorld);
      const radius = sphere.radius * mesh.matrixWorld.getMaxScaleOnAxis();
      // Wholly on the camera's side: nothing to split.
      if (nearSide.distanceToPoint(bodyCenter) >= radius) return;
      materials.forEach((entry) => {
        entry.clippingPlanes = nearPlanes;
        clipped.add(entry);
      });
      let half = farHalves.get(mesh);
      if (!half) {
        half = new THREE.Mesh();
        half.matrixAutoUpdate = false;
        half.matrixWorldAutoUpdate = false;
        farHalves.set(mesh, half);
      }
      half.geometry = geometry;
      const far = materials.map((entry) => {
        const halfMaterial = farHalfMaterial(entry);
        halfMaterial.clippingPlanes = farPlanes;
        return halfMaterial;
      });
      half.material = Array.isArray(material) ? far : far[0];
      half.matrixWorld.copy(mesh.matrixWorld);
      half.layers.mask = mesh.layers.mask;
      half.renderOrder = -20;
      halves.push(half);
      state.scene.add(half);
    });
  });
  return () => {
    halves.forEach((half) => {
      state.scene.remove(half);
      half.geometry = EMPTY_SPLIT_GEOMETRY;
      half.material = EMPTY_SPLIT_MATERIAL;
    });
    clipped.forEach((material) => {
      material.clippingPlanes = section ? [section] : null;
    });
  };
}

const PLATE_NAMES = new Set(["WorkplaneBase", "WorkplaneBaseReference"]);

// Far-side same-facing FlushHatch draws after far-side see-through bodies (-20) and before plates (-10),
// mirroring near-side same-facing FlushHatch (1) after near-side see-through bodies (0) and before selected edges (2).
// Far-side opposite-facing contact FlushHatch draws before far-side see-through bodies (-20),
// mirroring near-side contact FlushHatch (-1) so a hole in front blends over the contact face instead of occluding it.
const FLUSH_HATCH_FAR_SAME_FACING_RENDER_ORDER = -19;
const FLUSH_HATCH_FAR_CONTACT_RENDER_ORDER = -21;
const flushHatchFarMaterials = new WeakMap<THREE.Material, THREE.MeshBasicMaterial[]>();
const flushHatchFarHalves = new WeakMap<THREE.Mesh, THREE.Mesh[]>();
const hatchPlateNormal = new THREE.Vector3();
const hatchPlateCenter = new THREE.Vector3();
const hatchCorner = new THREE.Vector3();

type PlateSplitPlanes = { near: THREE.Plane; far: THREE.Plane };

function flushHatchFarMaterial(material: THREE.MeshBasicMaterial, index: number) {
  let list = flushHatchFarMaterials.get(material);
  if (!list) {
    list = [];
    flushHatchFarMaterials.set(material, list);
    const owned = list;
    material.addEventListener("dispose", () => {
      owned.forEach((clone) => clone.dispose());
    });
  }
  let half = list[index];
  if (!half) {
    half = material.clone();
    list[index] = half;
  }
  half.color.copy(material.color);
  half.opacity = material.opacity;
  half.map = material.map;
  return half;
}

function flushHatchFarHalf(mesh: THREE.Mesh, index: number) {
  let list = flushHatchFarHalves.get(mesh);
  if (!list) {
    list = [];
    flushHatchFarHalves.set(mesh, list);
  }
  let half = list[index];
  if (!half) {
    half = new THREE.Mesh();
    half.matrixAutoUpdate = false;
    half.matrixWorldAutoUpdate = false;
    half.raycast = () => undefined;
    list[index] = half;
  }
  return half;
}

function isObjectVisibleInHierarchy(object: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (!current.visible) return false;
    current = current.parent;
  }
  return true;
}

function collectFlushHatchPlatePlanes(scene: THREE.Object3D, camera: THREE.Camera, skipLayer?: THREE.Object3D): PlateSplitPlanes[] {
  const planes: PlateSplitPlanes[] = [];
  traverseVisibleExcluding(scene, skipLayer, (object) => {
    if (!PLATE_NAMES.has(object.name)) return;
    const material = (object as THREE.Mesh).material;
    if (!material || Array.isArray(material) || !material.depthWrite) return;
    object.updateWorldMatrix(true, false);
    hatchPlateNormal.set(0, 0, 1).transformDirection(object.matrixWorld);
    object.getWorldPosition(hatchPlateCenter);
    const cameraSide = cameraSideOfPlane(camera, hatchPlateCenter, hatchPlateNormal);
    // From its back side orderPlatesForView moves WorkplaneBaseReference to renderOrder 10 (after FlushHatch),
    // so it already fades FlushHatch without occluding it.
    if (object.name === "WorkplaneBaseReference" && cameraSide < 0) return;
    const near = new THREE.Plane().setFromNormalAndCoplanarPoint(
      hatchPlateNormal.clone().multiplyScalar(cameraSide),
      hatchPlateCenter,
    );
    const far = near.clone().negate();
    far.constant -= NEAR_HALF_TOLERANCE;
    near.constant += NEAR_HALF_TOLERANCE;
    // Extra build plates share the horizontal plane; split once per distinct plane.
    if (planes.some((entry) =>
      entry.near.normal.dot(near.normal) > 1 - 1e-5
      && Math.abs(entry.near.constant - near.constant) < NEAR_HALF_TOLERANCE,
    )) {
      return;
    }
    planes.push({ near, far });
  });
  return planes;
}

/**
 * FlushHatch stays out of showFaceMarksThroughPlates so plates keep writing depth (edge lines, helper lines,
 * and other marks behind a plate draw unchanged). Any part of FlushHatch on the far side of a depth-writing
 * plate is drawn before the plate (like splitSeeThroughAtPlate) so it shows through faded while still
 * depth-testing against solid bodies. Returns what to undo after the frame, or null when nothing changed.
 */
export function splitFlushHatchAtPlates(state: Pick<FrameState, "scene" | "camera" | "sectionPlane"> & { shapeLayer?: THREE.Object3D }) {
  const layer = findNamedLayer(state.scene, "FlushHatch", state.shapeLayer);
  if (!layer || !isObjectVisibleInHierarchy(layer)) return null;
  const meshes: THREE.Mesh[] = [];
  layer.traverseVisible((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const material = mesh.material;
    if (Array.isArray(material) || !(material instanceof THREE.MeshBasicMaterial) || !material.depthTest) return;
    meshes.push(mesh);
  });
  if (meshes.length === 0) return null;

  const platePlanes = collectFlushHatchPlatePlanes(state.scene, state.camera, state.shapeLayer);
  if (platePlanes.length === 0) return null;

  const section = state.sectionPlane ?? null;
  const reordered: Array<{ mesh: THREE.Mesh; renderOrder: number }> = [];
  const clipped: Array<{ material: THREE.MeshBasicMaterial; clippingPlanes: THREE.Plane[] | null }> = [];
  const halves: THREE.Mesh[] = [];

  for (const mesh of meshes) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (!box || box.isEmpty()) continue;
    mesh.updateWorldMatrix(true, false);

    let whollyBehind = false;
    const straddling: PlateSplitPlanes[] = [];
    for (const entry of platePlanes) {
      let minNear = Infinity;
      let maxNear = -Infinity;
      for (let corner = 0; corner < 8; corner += 1) {
        hatchCorner.set(
          corner & 1 ? box.max.x : box.min.x,
          corner & 2 ? box.max.y : box.min.y,
          corner & 4 ? box.max.z : box.min.z,
        ).applyMatrix4(mesh.matrixWorld);
        const dist = entry.near.distanceToPoint(hatchCorner);
        if (dist < minNear) minNear = dist;
        if (dist > maxNear) maxNear = dist;
      }
      if (minNear >= 0) continue;
      if (maxNear < 0) {
        whollyBehind = true;
        break;
      }
      straddling.push(entry);
    }

    const farRenderOrder = mesh.renderOrder < 0
      ? FLUSH_HATCH_FAR_CONTACT_RENDER_ORDER
      : FLUSH_HATCH_FAR_SAME_FACING_RENDER_ORDER;

    if (whollyBehind) {
      reordered.push({ mesh, renderOrder: mesh.renderOrder });
      mesh.renderOrder = farRenderOrder;
      continue;
    }
    if (straddling.length === 0) continue;

    const material = mesh.material as THREE.MeshBasicMaterial;
    const previousPlanes = material.clippingPlanes;
    const basePlanes = previousPlanes?.length ? [...previousPlanes] : [];
    if (section && !basePlanes.includes(section)) {
      basePlanes.push(section);
    }
    clipped.push({ material, clippingPlanes: previousPlanes });
    material.clippingPlanes = [...straddling.map((entry) => entry.near), ...basePlanes];

    straddling.forEach((entry, index) => {
      const farPlanes = [
        ...straddling.slice(0, index).map((prior) => prior.near),
        entry.far,
        ...basePlanes,
      ];
      const half = flushHatchFarHalf(mesh, index);
      half.geometry = mesh.geometry;
      const halfMaterial = flushHatchFarMaterial(material, index);
      halfMaterial.clippingPlanes = farPlanes;
      half.material = halfMaterial;
      half.matrixWorld.copy(mesh.matrixWorld);
      half.layers.mask = mesh.layers.mask;
      half.renderOrder = farRenderOrder;
      halves.push(half);
      state.scene.add(half);
    });
  }

  if (reordered.length === 0 && halves.length === 0) return null;
  return () => {
    reordered.forEach(({ mesh, renderOrder }) => {
      mesh.renderOrder = renderOrder;
    });
    halves.forEach((half) => {
      state.scene.remove(half);
      half.geometry = EMPTY_SPLIT_GEOMETRY;
      half.material = EMPTY_SPLIT_MATERIAL;
    });
    clipped.forEach(({ material, clippingPlanes }) => {
      material.clippingPlanes = clippingPlanes;
    });
  };
}

// The light-blue marks on the face a tool waits for: lay flat, align faces and the hole pattern
// (viewportTransformOverlays.ts), delete faces and the faces of a texture (viewportShapeObjects.ts).
// With "Only visible edges" the edge tool's lines test the depth too, and from below they were gone behind the plate (#1982).
const MARK_LAYERS = ["LayFlatHover", "CadFacePick", "EdgeModifier", "FaceMarks"];
const markBox = new THREE.Box3();
const markPart = new THREE.Box3();
const markCorner = new THREE.Vector3();
const markPlaneNormal = new THREE.Vector3();
const markPlaneCenter = new THREE.Vector3();
// A face lying on the plate - the floor of a body standing on it - is not behind it.
const MARK_BEHIND_TOLERANCE = 1e-3;

/**
 * The face marks are see-through and drawn after the plates, which write depth. A face behind a plate from
 * the camera - the underside of a part lifted off the plate, picked from below - failed that depth test, and
 * its mark never showed while the pointer moved over it (#1492). For this frame the plates between the camera
 * and a mark write no depth, so the mark is drawn over the plate at full strength; a solid body standing in
 * front of the face still hides it. The edges of the edge tool are such marks as well. Returns what to undo after the frame, or null when nothing changed.
 */
export function showFaceMarksThroughPlates(scene: THREE.Object3D, camera: THREE.Camera, skipLayer?: THREE.Object3D) {
  markBox.makeEmpty();
  for (let i = 0; i < MARK_LAYERS.length; i += 1) {
    const layer = findNamedLayer(scene, MARK_LAYERS[i], skipLayer);
    if (!layer?.visible) continue;
    layer.traverseVisible((child) => {
      const mesh = child as THREE.Mesh;
      if (!(mesh.isMesh || (child as THREE.Line).isLine) || !mesh.geometry) return;
      // Drawn over everything anyway.
      if (!Array.isArray(mesh.material) && mesh.material.depthTest === false) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox;
      if (!box || box.isEmpty()) return;
      mesh.updateWorldMatrix(true, false);
      markBox.union(markPart.copy(box).applyMatrix4(mesh.matrixWorld));
    });
  }
  if (markBox.isEmpty()) return null;

  const opened: THREE.Material[] = [];
  traverseVisibleExcluding(scene, skipLayer, (object) => {
    if (!PLATE_NAMES.has(object.name)) return;
    const material = (object as THREE.Mesh).material;
    if (!material || Array.isArray(material) || !material.depthWrite) return;
    object.updateWorldMatrix(true, false);
    markPlaneNormal.set(0, 0, 1).transformDirection(object.matrixWorld);
    object.getWorldPosition(markPlaneCenter);
    const cameraSide = cameraSideOfPlane(camera, markPlaneCenter, markPlaneNormal);
    // Behind the plate when any corner of the marks lies on the other side of it from the camera.
    let behind = false;
    for (let corner = 0; corner < 8 && !behind; corner += 1) {
      markCorner.set(
        corner & 1 ? markBox.max.x : markBox.min.x,
        corner & 2 ? markBox.max.y : markBox.min.y,
        corner & 4 ? markBox.max.z : markBox.min.z,
      );
      behind = markCorner.sub(markPlaneCenter).dot(markPlaneNormal) * cameraSide < -MARK_BEHIND_TOLERANCE;
    }
    if (!behind) return;
    material.depthWrite = false;
    opened.push(material);
  });
  if (opened.length === 0) return null;
  return () => {
    opened.forEach((material) => {
      material.depthWrite = true;
    });
  };
}

const renderViewportSize = new THREE.Vector2();
const hatchSpacings = new WeakMap<THREE.Camera, number>();

/**
 * The stripes of flush faces are as wide as the zoom of this view asks for (Discussion #2406). The distance to the pivot
 * stays the same while the view turns, so the stripes change only when it zooms. The views share one texture, so each
 * sets it before its own frame.
 */
export function scaleFlushHatchToView(state: Pick<FrameState, "renderer" | "scene" | "camera" | "controls"> & { shapeLayer?: THREE.Object3D }) {
  if (!state.controls) return;
  // A picture without the hatching (the card of a design) borrows the camera for its own zoom: the view keeps its step.
  const layer = findNamedLayer(state.scene, "FlushHatch", state.shapeLayer);
  if (!layer || !isObjectVisibleInHierarchy(layer)) return;
  const { camera } = state;
  const height = state.renderer.getSize(renderViewportSize).y;
  const mmPerPixel = camera instanceof THREE.PerspectiveCamera
    ? worldLengthForScreenPixels({ perspective: true, fovDegrees: camera.fov, zoom: camera.zoom }, camera.position.distanceTo(state.controls.target), height, 1, Number.NaN)
    : worldLengthForScreenPixels({ perspective: false, top: camera.top, bottom: camera.bottom, zoom: camera.zoom }, 0, height, 1, Number.NaN);
  const spacing = flushHatchSpacing(mmPerPixel, hatchSpacings.get(camera));
  hatchSpacings.set(camera, spacing);
  setFlushHatchSpacing(spacing);
}

export function renderFrame(state: FrameState) {
  const plate = orderPlatesForView(state.scene, state.camera, state.shapeLayer);
  // The halves are cut by planes of their own: with those off (the exploded view of a design that is cut open) each
  // would be drawn whole, and the bodies would lose the cut they keep meanwhile.
  const undoSplit = plate && state.renderer.localClippingEnabled !== false ? splitSeeThroughAtPlate(state, plate) : null;
  const splitLayer = findNamedLayer(state.scene, "SplitPlane", state.shapeLayer);
  if (splitLayer?.visible) {
    state.renderer.getSize(renderViewportSize);
    updateSplitPlaneArrowScale(splitLayer, state.camera, renderViewportSize.y);
  }
  let undoFlushHatch: (() => void) | null = null;
  let undoMarks: (() => void) | null = null;
  try {
    scaleFlushHatchToView(state);
    undoFlushHatch = splitFlushHatchAtPlates(state);
    undoMarks = showFaceMarksThroughPlates(state.scene, state.camera, state.shapeLayer);
    state.renderer.render(state.scene, state.camera);
  } finally {
    undoMarks?.();
    undoFlushHatch?.();
    undoSplit?.();
  }
  drawCutPreviews(state);
}
