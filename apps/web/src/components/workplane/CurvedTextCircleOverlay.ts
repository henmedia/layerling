import * as THREE from "three";
import { RENDER_LAYER_HELPERS, quaternionForShape, setObjectRenderLayer, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { curvedTextCircleInFrame, textPathAsDrawn, textPathMiddle } from "@/lib/textGeometry";
import { textPathRun } from "@/lib/textPath";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The circle a selected curved text is laid on (Discussion #2585): a thin ring of the baseline's radius round the centre of
 * the text, with a small cross in the middle, drawn over the letters in the plane of the text's top face. It helps to put the
 * text on a round body and to find the radius that fits. A text on a curve of its own (Discussion #1853) shows that curve. Only a picture for the eye: nothing of it is kept, exported or printed.
 */

const groups = new WeakMap<ThreeState, THREE.Group>();
const MIN_SEGMENTS = 128;
const MAX_SEGMENTS = 2048;
const MAX_CIRCLE_SAGITTA_MM = 0.1;

/** Enough segments to keep the helper circle within 0.1 mm of the true circle, even at large radii. */
export function curvedTextCircleSegments(radius: number): number {
  if (!Number.isFinite(radius) || radius <= MAX_CIRCLE_SAGITTA_MM) return MIN_SEGMENTS;
  const needed = Math.ceil(Math.PI / Math.acos(1 - MAX_CIRCLE_SAGITTA_MM / radius));
  return Math.min(MAX_SEGMENTS, Math.max(MIN_SEGMENTS, needed));
}

/** Whether the shape is a curved text laid on a circle (a column of letters follows the circle at its side, not on it). */
export function showsCurvedTextCircle(shape: WorkplaneShape | null | undefined): shape is WorkplaneShape {
  return Boolean(shape && shape.kind === "text" && shape.textCurved && (shape.textPath || !shape.textVertical) && !shape.hidden);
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
    const own = textPathAsDrawn(shape);
    const circle = own ? { x: 0, z: 0, radius: 0 } : curvedTextCircleInFrame(shape);
    const radius = circle.radius;
    const group = new THREE.Group();
    group.name = "CurvedTextCircle";
    const material = () => new THREE.LineBasicMaterial({ color: "#1a8fd6", depthTest: false, transparent: true, opacity: 0.9 });
    const ring: number[] = [];
    if (own) {
      const middle = textPathMiddle(shape);
      textPathRun(own.path, false).line.forEach((point) => ring.push((point.x - middle.x) * (shape.mirrorX ? -1 : 1), 0, (point.z - middle.z) * (shape.mirrorZ ? -1 : 1)));
    } else {
      const segments = curvedTextCircleSegments(radius);
      for (let step = 0; step < segments; step += 1) {
        const angle = (step / segments) * Math.PI * 2;
        ring.push(radius * Math.sin(angle), 0, radius * Math.cos(angle));
      }
    }
    const line = new (own ? THREE.Line : THREE.LineLoop)(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(ring, 3)), material());
    line.renderOrder = 1003;
    group.add(line);
    const arm = Math.min(radius * 0.08, 3);
    const cross = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-arm, 0, 0, arm, 0, 0, 0, 0, -arm, 0, 0, arm], 3)),
      material(),
    );
    cross.renderOrder = 1003;
    cross.visible = !own;
    group.add(cross);
    // Frame of the text: its middle height is the shape's position, the circle lies in its top face (a bevel raises it
    // by its thickness at the top), its centre where the letters' circle has it, which is not always the box's middle.
    const bevel = shape.mirrorY ? 0 : 2 * Math.min(8, Math.max(0, shape.bevel ?? 0)) * 0.22;
    const top = shape.height / 2 + bevel;
    line.position.set(circle.x, top, circle.z);
    cross.position.set(circle.x, top, circle.z);
    group.position.set(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
    group.userData.shapeId = shape.id;
    group.userData.base = group.position.clone();
    group.quaternion.copy(quaternionForShape(shape));
    group.traverse((child) => setObjectRenderLayer(child, RENDER_LAYER_HELPERS));
    state.scene.add(group);
    groups.set(state, group);
  }
  state.needsRender = true;
}

/** Moves the drawn circle with its text while the text is dragged, by the way the drag has gone (the circle is redrawn when it ends). */
export function followCurvedTextCircleOverlay(state: ThreeState, shapeId: string, move: { x: number; y: number; z: number }) {
  const group = groups.get(state);
  const base = group?.userData.base as THREE.Vector3 | undefined;
  if (!group || !base || group.userData.shapeId !== shapeId) return;
  group.position.set(base.x + move.x, base.y + move.y, base.z + move.z);
}

/** The same for a text carried onto a face: the circle takes the place and the turn of the text's object. */
export function followCurvedTextCircleObject(state: ThreeState, shapeId: string, object: THREE.Object3D) {
  const group = groups.get(state);
  if (!group || group.userData.shapeId !== shapeId) return;
  group.position.copy(object.position);
  group.quaternion.copy(object.quaternion);
}
