import * as THREE from "three";
import { RENDER_LAYER_HELPERS, setObjectRenderLayer, type ThreeState } from "@/components/workplane/ViewportOverlays";

/*
 * What the "Wrap around a cylinder" card shows while it is open (Discussion #2580): the cylinder the body would be wrapped
 * around, as a see-through wall with a rim at both ends, standing where the wrapped body will stand. Only a picture for the
 * eye, nothing of it is kept, exported or printed.
 */

export type CylinderWrapPreview = {
  /** The axis in the scene: x and z on the plate, `bottom` the height of the lower rim. */
  x: number;
  z: number;
  bottom: number;
  height: number;
  radius: number;
};

const groups = new WeakMap<ThreeState, THREE.Group>();

/** Draws the cylinder, replacing the one drawn before; null takes it away. */
export function syncCylinderWrapPreviewOverlay(state: ThreeState, preview: CylinderWrapPreview | null) {
  const valid = Boolean(
    preview && preview.radius > 0 && preview.height > 0
    && [preview.x, preview.z, preview.bottom, preview.height, preview.radius].every(Number.isFinite),
  );
  const key = valid && preview ? `${preview.x}:${preview.z}:${preview.bottom}:${preview.height}:${preview.radius}` : null;
  const previous = groups.get(state);
  if (key === null && !previous) return;
  if (key !== null && previous && previous.parent === state.scene && previous.userData.key === key) return;
  if (previous) {
    state.scene.remove(previous);
    previous.traverse((child) => {
      const object = child as THREE.Mesh;
      object.geometry?.dispose();
      (object.material as THREE.Material | undefined)?.dispose?.();
    });
    groups.delete(state);
  }
  if (valid && preview) {
    const group = new THREE.Group();
    group.name = "CylinderWrapPreview";
    group.userData.key = key;
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(preview.radius, preview.radius, preview.height, 96, 1, true),
      new THREE.MeshBasicMaterial({ color: "#2e9fd6", transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    wall.renderOrder = 1001;
    group.add(wall);
    for (const y of [-preview.height / 2, preview.height / 2]) {
      const points: number[] = [];
      for (let step = 0; step < 96; step += 1) {
        const angle = (step / 96) * Math.PI * 2;
        points.push(preview.radius * Math.sin(angle), y, preview.radius * Math.cos(angle));
      }
      const rim = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3)), new THREE.LineBasicMaterial({ color: "#1a6fa0" }));
      rim.renderOrder = 1002;
      group.add(rim);
    }
    group.position.set(preview.x, preview.bottom + preview.height / 2, preview.z);
    group.traverse((child) => setObjectRenderLayer(child, RENDER_LAYER_HELPERS));
    state.scene.add(group);
    groups.set(state, group);
  }
  state.needsRender = true;
}
