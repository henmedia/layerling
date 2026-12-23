import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { makeDimensionMark } from "@/components/workplane/viewportTransformOverlays";
import { DIMENSION_LABEL_MAX_SCREEN_OFFSET, worldOffsetForScreenDistance } from "@/components/workplane/transformOverlayTypes";

const WIDTH = 1400;
const HEIGHT = 900;

function view(azimuth: number, elevation: number, distance: number, target = new THREE.Vector3(0, 5, 0)) {
  const camera = new THREE.PerspectiveCamera(45, WIDTH / HEIGHT, 0.1, 6000);
  const a = THREE.MathUtils.degToRad(azimuth);
  const e = THREE.MathUtils.degToRad(elevation);
  camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(distance).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return projectorFor(camera);
}

function projectorFor(camera: THREE.PerspectiveCamera) {
  return (point: THREE.Vector3) => {
    const visible = point.clone().applyMatrix4(camera.matrixWorldInverse).z < -0.0001;
    const ndc = point.clone().project(camera);
    return { x: ((ndc.x + 1) / 2) * WIDTH, y: ((1 - ndc.y) / 2) * HEIGHT, visible };
  };
}

const angleOf = (x1: number, y1: number, x2: number, y2: number) => THREE.MathUtils.radToDeg(Math.atan2(y2 - y1, x2 - x1));
const between = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

const markFor = (project: ReturnType<typeof view>, from: THREE.Vector3, to: THREE.Vector3, outward: THREE.Vector3) =>
  makeDimensionMark("near-width", "near", "width", "40", from, to, outward, project);

describe("a size mark close up keeps the perspective of the body (PR #2758)", () => {
  const from = new THREE.Vector3(-20, 0, 20);
  const to = new THREE.Vector3(20, 0, 20);
  const outward = new THREE.Vector3(0, 0, 1);

  it.each([[30, 25, 80], [45, 35, 80], [10, 60, 80], [30, 25, 65], [-40, 30, 70]])("azimuth %d, elevation %d, distance %d", (azimuth, elevation, distance) => {
    const project = view(azimuth, elevation, distance);
    const edge = project(from.clone().lerp(to, 0.5));
    const farLabel = project(new THREE.Vector3(0, 0, 29));
    // Only a view whose plain world offset lands too far out is laid out anew.
    expect(Math.hypot(farLabel.x - edge.x, farLabel.y - edge.y)).toBeGreaterThan(DIMENSION_LABEL_MAX_SCREEN_OFFSET);
    const mark = markFor(project, from, to, outward);
    expect(Math.hypot(mark.labelX - edge.x, mark.labelY - edge.y)).toBeCloseTo(DIMENSION_LABEL_MAX_SCREEN_OFFSET, 3);
    // The extension lines run on along the body's own edges, each in its own direction on the screen.
    for (const [end, line] of [[from, [mark.e1x1, mark.e1y1, mark.e1x2, mark.e1y2]], [to, [mark.e2x1, mark.e2y1, mark.e2x2, mark.e2y2]]] as const) {
      const start = project(end);
      const ahead = project(end.clone().addScaledVector(outward, 1));
      expect(between(angleOf(line[0], line[1], line[2], line[3]), angleOf(start.x, start.y, ahead.x, ahead.y))).toBeLessThan(0.01);
    }
  });

  it("does not jump where the layout changes over", () => {
    const labelDistance = (distance: number) => {
      const project = view(30, 25, distance);
      const edge = project(new THREE.Vector3(0, 0, 20));
      const label = project(new THREE.Vector3(0, 0, 29));
      return Math.hypot(label.x - edge.x, label.y - edge.y);
    };
    let near = 60;
    let far = 200;
    for (let i = 0; i < 60; i += 1) {
      const middle = (near + far) / 2;
      if (labelDistance(middle) > DIMENSION_LABEL_MAX_SCREEN_OFFSET) near = middle;
      else far = middle;
    }
    const inside = markFor(view(30, 25, near - 0.001), from, to, outward);
    const outside = markFor(view(30, 25, far + 0.001), from, to, outward);
    for (const key of ["x1", "y1", "x2", "y2", "e1x2", "e1y2", "e2x2", "e2y2", "labelX", "labelY"] as const) {
      expect(Math.abs(inside[key] - outside[key])).toBeLessThan(0.1);
    }
  });

  it("keeps a mark on a tiny part near it, also with its world offset behind the camera (#989)", () => {
    const tinyFrom = new THREE.Vector3(-0.25, 0, 0.25);
    const tinyTo = new THREE.Vector3(0.25, 0, 0.25);
    const project = view(20, 20, 2, new THREE.Vector3());
    expect(project(new THREE.Vector3(0, 0, 9.25)).visible).toBe(false);
    const mark = markFor(project, tinyFrom, tinyTo, outward);
    const edge = project(new THREE.Vector3(0, 0, 0.25));
    expect(Math.hypot(mark.labelX - edge.x, mark.labelY - edge.y)).toBeCloseTo(DIMENSION_LABEL_MAX_SCREEN_OFFSET, 3);
    expect(mark.labelY).toBeGreaterThan(edge.y);
  });

  // Antigravity, round 1: views from right in front of, or beside, a long edge.
  it("keeps the label on the outward side of a long edge right in front of the camera", () => {
    for (const [size, distance] of [[500, 3], [2000, 15], [5000, 25]]) {
      const camera = new THREE.PerspectiveCamera(45, WIDTH / HEIGHT, 0.1, 6000);
      camera.position.set(0, distance * 0.3, distance);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const project = projectorFor(camera);
      const mark = markFor(project, new THREE.Vector3(-size / 2, 0, 0), new THREE.Vector3(size / 2, 0, 0), outward);
      const edge = project(new THREE.Vector3());
      expect(Math.hypot(mark.labelX - edge.x, mark.labelY - edge.y)).toBeCloseTo(DIMENSION_LABEL_MAX_SCREEN_OFFSET, 0);
      expect(mark.labelY).toBeGreaterThan(edge.y);
    }
  });

  it("never lets an extension line run across the view", () => {
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let closeUp = 0;
    for (let i = 0; i < 4000; i += 1) {
      const size = 10 ** (-1 + random() * 4.4);
      const project = view(random() * 360, 5 + random() * 80, size * (0.3 + random() * 3), new THREE.Vector3());
      const a = new THREE.Vector3(-size / 2, 0, size / 2);
      const b = new THREE.Vector3(size / 2, 0, size / 2);
      const edge = project(a.clone().lerp(b, 0.5));
      if (!edge.visible) continue;
      const mark = markFor(project, a, b, outward);
      const label = Math.hypot(mark.labelX - edge.x, mark.labelY - edge.y);
      if (Math.abs(label - DIMENSION_LABEL_MAX_SCREEN_OFFSET) > 1) continue;
      closeUp += 1;
      expect(Math.hypot(mark.e1x2 - mark.e1x1, mark.e1y2 - mark.e1y1)).toBeLessThanOrEqual(2 * DIMENSION_LABEL_MAX_SCREEN_OFFSET + 0.001);
      expect(Math.hypot(mark.e2x2 - mark.e2x1, mark.e2y2 - mark.e2y1)).toBeLessThanOrEqual(2 * DIMENSION_LABEL_MAX_SCREEN_OFFSET + 0.001);
    }
    expect(closeUp).toBeGreaterThan(500);
  });

  it("falls back to the pixel layout when the outward direction runs almost straight at the camera", () => {
    const camera = new THREE.PerspectiveCamera(45, WIDTH / HEIGHT, 0.1, 6000);
    for (const degrees of [0.001, 0.01, 1]) {
      const angle = THREE.MathUtils.degToRad(degrees);
      camera.position.set(0, Math.sin(angle) * 2, Math.cos(angle) * 2);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const project = projectorFor(camera);
      const mark = markFor(project, new THREE.Vector3(-0.05, 0, 0), new THREE.Vector3(0.05, 0, 0), outward);
      const edge = project(new THREE.Vector3());
      expect(Math.hypot(mark.labelX - edge.x, mark.labelY - edge.y)).toBeCloseTo(DIMENSION_LABEL_MAX_SCREEN_OFFSET, 0);
    }
  });

  it("finds the offset in space for a distance on the screen, with and without perspective", () => {
    const screen = (a: number, b: number) => (offset: number) => (a * offset) / (1 + b * offset);
    for (const b of [0, 0.02, -0.02]) {
      const at = screen(30, b);
      const offset = worldOffsetForScreenDistance(0.2, at(0.2), 0.4, at(0.4), 120);
      expect(at(offset ?? Number.NaN)).toBeCloseTo(120, 6);
    }
    // Running away from the camera it closes in on 100 pixels and never gets to 120.
    const vanishing = screen(30, 0.3);
    expect(worldOffsetForScreenDistance(0.2, vanishing(0.2), 0.4, vanishing(0.4), 120)).toBeNull();
  });
});
