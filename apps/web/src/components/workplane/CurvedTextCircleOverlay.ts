import * as THREE from "three";
import { RENDER_LAYER_HELPERS, quaternionForShape, setObjectRenderLayer, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { curvedRadius } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The circle a selected curved text is laid on (Discussion #2585): a thin ring of the baseline's radius round the centre of
 * the text, with a small cross in the middle, drawn over the letters in the plane of the text's top face. It helps to put the
 * text on a round body and to find the radius that fits. Only a picture for the eye: nothing of it is kept, exported or printed.
 */

const groups = new WeakMap<ThreeState, THREE.Group>();
const SEGMENTS = 128;

/** Whether the shape is a curved text laid on a circle (a column of letters follows the circle at its side, not on it). */
export function showsCurvedTextCircle(shape: WorkplaneShape | null | undefined): shape is WorkplaneShape {
  return Boolean(shape && shape.kind === "text" && shape.textCurved && !shape.textVertical && !shape.hidden);
}

/** Draws the circle of the shape, replacing the one drawn before; null takes it away. */
export function syncCurvedTextCircleOverlay(state: ThreeState, shape: WorkplaneShape | null) {
  const previous = groups.get(state);
  if (previous) {
    state.scene.remove(previous);
    previous.traverse((child) => {
      const object = child as THREE.Line;
      object.geometry?.dispose();
      (object.material as THREE.Material | undefined)?.dispose?.();
    });
    groups.delete(state);
  }
  if (showsCurvedTextCircle(shape)) {
    const radius = curvedRadius(shape);
    const group = new THREE.Group();
    group.name = "CurvedTextCircle";
    const material = () => new THREE.LineBasicMaterial({ color: "#1a8fd6", depthTest: false, transparent: true, opacity: 0.9 });
    const ring: number[] = [];
    for (let step = 0; step < SEGMENTS; step += 1) {
      const angle = (step / SEGMENTS) * Math.PI * 2;
      ring.push(radius * Math.sin(angle), 0, radius * Math.cos(angle));
    }
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(ring, 3)), material());
    line.renderOrder = 1003;
    group.add(line);
    const arm = Math.min(radius * 0.08, 3);
    const cross = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-arm, 0, 0, arm, 0, 0, 0, 0, -arm, 0, 0, arm], 3)),
      material(),
    );
    cross.renderOrder = 1003;
    group.add(cross);
    // Frame of the text: its middle height is the shape's position, the circle lies in its top face.
    group.position.set(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
    // Turned and tilted with the text about its middle, the ring in the top face.
    line.position.y = shape.height / 2;
    cross.position.y = shape.height / 2;
    group.quaternion.copy(quaternionForShape(shape));
    group.traverse((child) => setObjectRenderLayer(child, RENDER_LAYER_HELPERS));
    state.scene.add(group);
    groups.set(state, group);
  }
  state.needsRender = true;
}
