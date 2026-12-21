import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { RENDER_LAYER_HELPERS, setObjectRenderLayer, viewScreenSize, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { axisLockDirection, pointOnAxis, type AxisLock } from "@/lib/axisLock";
import { AXIS_ARROW_COLORS } from "@/lib/workplaneGrid";

/**
 * The line an axis lock holds the tape measure's point to, through where it started, in the axis arrow's colour and
 * over everything, so a body does not hide it. `reach` is how far it runs each way. Returns what takes it away again.
 * A wide line (LineSegments2): a plain line of one pixel was hard to see and some browsers drew none at all.
 */
export function showAxisLockLine(state: ThreeState, axis: AxisLock, origin: { x: number; y: number; z: number }, reach: number): () => void {
  const direction = axisLockDirection(axis);
  const ends = [pointOnAxis(origin, direction, -reach), pointOnAxis(origin, direction, reach)];
  const geometry = new LineSegmentsGeometry();
  geometry.setPositions(ends.flatMap((end) => [end.x, end.y, end.z]));
  const material = new LineMaterial({
    color: AXIS_ARROW_COLORS[axis],
    linewidth: 2,
    worldUnits: false,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
    depthWrite: false,
  });
  const size = viewScreenSize(state);
  material.resolution.set(Math.max(1, size.width), Math.max(1, size.height));
  const line = new LineSegments2(geometry, material);
  line.name = "axis-lock-line";
  line.renderOrder = 1000;
  line.frustumCulled = false;
  setObjectRenderLayer(line, RENDER_LAYER_HELPERS);
  state.scene.add(line);
  state.needsRender = true;
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    state.scene.remove(line);
    geometry.dispose();
    material.dispose();
    state.needsRender = true;
  };
}
