import * as THREE from "three";
import { fastEdgesGeometry } from "@/lib/fastEdgesGeometry";
import { RENDER_LAYER_HELPERS, disposeMaterialResource, disposeObject, releaseSharedShapeMaterials, setObjectRenderLayer, trimSharedShapeMaterialCache, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import type { LidPreviewPart } from "@/lib/lidTool";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * What the lid tool shows while its panel is open (Discussion #2130): the lid it would make with the settings as they
 * are, where Make lid puts it (beside the body, turned over as it prints), with the parts that print loose beside it
 * (clips, a hinge's pin and plugs, a tether), and the parts that would go onto the body (a hinge's knuckles, the latches'
 * cheeks, a thread, a bayonet's lugs, the magnets' posts) in place on it. Flat and quiet: one grey, a little see-through,
 * no shine, with thin edges where faces meet at an angle, so it reads as a sketch of what comes and not as a body of the
 * design. It takes no clicks and casts no shadow; picking and snapping look straight through it.
 *
 * What is cut out of the body (the click bumps' dimples, a finger notch: Discussion #2567) lies inside its wall, where
 * the body's own faces would hide it. It is drawn in a darker grey, the colour holes have, and through the body, so it
 * shows where the body is taken away from any side the body is looked at.
 */

export type { LidPreviewPart };

const FILL = { lid: 0.55, loose: 0.55, body: 0.4, cut: 0.5 } as const;
/** Faces meeting at more than this show an edge line. */
const EDGE_ANGLE = 30;

const groups = new WeakMap<ThreeState, THREE.Group>();

function colours(dark: boolean, cut: boolean) {
  if (cut) return dark ? { fill: "#3a434c", edge: "#cfd6dc" } : { fill: "#4b555f", edge: "#1f262c" };
  return dark ? { fill: "#aab4be", edge: "#e6ebef" } : { fill: "#8f9aa5", edge: "#3e4852" };
}

/** `cut`: a part cut out of the body, drawn darker and through it (no depth test), on top of the rest of the preview. */
function flatten(object: THREE.Object3D, opacity: number, dark: boolean, cut = false) {
  const { fill, edge } = colours(dark, cut);
  const meshes: THREE.Mesh[] = [];
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) meshes.push(child);
    else if (child instanceof THREE.LineSegments) child.visible = false;
  });
  for (const mesh of meshes) {
    mesh.raycast = () => {};
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    // The material drawn before goes as disposeObject lets it go: a shared one back to its cache, an own one (a painted
    // body's, an image plate's with its texture) freed, or every preview would leave it behind on the graphics card.
    const before = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    releaseSharedShapeMaterials(mesh);
    mesh.userData.sharedShapeMaterialKeys = [];
    before.forEach(disposeMaterialResource);
    // Pushed back a hair: where a part lies in a face of the body (a magnet's post in its corner, flush with the wall) the
    // body is drawn, not the two flickering through each other.
    mesh.material = new THREE.MeshLambertMaterial({ color: fill, transparent: true, opacity, depthWrite: false, depthTest: !cut, side: THREE.DoubleSide, flatShading: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
    mesh.renderOrder = cut ? 902 : 900;
    const lines = new THREE.LineSegments(fastEdgesGeometry(mesh.geometry, EDGE_ANGLE), new THREE.LineBasicMaterial({ color: edge, transparent: true, opacity: cut ? 0.8 : 0.55, depthWrite: false, depthTest: !cut }));
    lines.raycast = () => {};
    lines.renderOrder = cut ? 903 : 901;
    mesh.add(lines);
  }
  trimSharedShapeMaterialCache();
}

/** Draws the preview, replacing what was drawn before; null or no parts takes it away. */
export function syncLidPreviewOverlay(state: ThreeState, parts: readonly LidPreviewPart[] | null, dark = false) {
  const previous = groups.get(state);
  if (previous) {
    state.scene.remove(previous);
    disposeObject(previous);
    groups.delete(state);
  }
  if (parts?.length) {
    const group = new THREE.Group();
    group.name = "LidPreview";
    for (const part of parts) {
      const object = createShapeObject({ ...part.shape, hidden: false, hole: false }, false, () => {
        state.needsRender = true;
      }, false);
      flatten(object, FILL[part.role], dark, part.role === "cut");
      object.userData.lidPreviewRole = part.role;
      group.add(object);
    }
    group.traverse((child) => setObjectRenderLayer(child, RENDER_LAYER_HELPERS));
    state.scene.add(group);
    groups.set(state, group);
  }
  state.needsRender = true;
}

/*
 * Stretch's preview in the Split panel (Discussion #2235): the stretched parts as they would come out, drawn the same
 * quiet, see-through way over the parts as they are, so where the far end lands can be seen before Stretch is clicked.
 */
const stretchGroups = new WeakMap<ThreeState, THREE.Group>();
const STRETCH_FILL = 0.45;

/** Draws Stretch's preview, replacing what was drawn before; null or no parts takes it away. Holes are left out. */
export function syncStretchPreviewOverlay(state: ThreeState, parts: readonly WorkplaneShape[] | null, dark = false) {
  const previous = stretchGroups.get(state);
  if (previous) {
    state.scene.remove(previous);
    disposeObject(previous);
    stretchGroups.delete(state);
  }
  const solids = parts?.filter((part) => !part.hole && !part.hidden) ?? [];
  if (solids.length) {
    const group = new THREE.Group();
    group.name = "StretchPreview";
    for (const part of solids) {
      const object = createShapeObject({ ...part, hidden: false, hole: false }, false, () => {
        state.needsRender = true;
      }, false);
      flatten(object, STRETCH_FILL, dark);
      group.add(object);
    }
    group.traverse((child) => setObjectRenderLayer(child, RENDER_LAYER_HELPERS));
    state.scene.add(group);
    stretchGroups.set(state, group);
  }
  state.needsRender = true;
}

/** The box round what the preview shows, or null when it shows nothing. */
export function lidPreviewBounds(state: ThreeState): THREE.Box3 | null {
  const group = groups.get(state);
  if (!group) return null;
  const box = new THREE.Box3().setFromObject(group, true);
  return box.isEmpty() ? null : box;
}

/** The preview's group, for tests. */
export function lidPreviewGroup(state: ThreeState) {
  return groups.get(state) ?? null;
}
