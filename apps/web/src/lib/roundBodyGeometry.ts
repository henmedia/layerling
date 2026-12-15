import * as THREE from "three";

/*
 * Die Anzeigenetze der runden Katalogkoerper, die nicht aus einer
 * THREE-Grundform kommen: Rundbogendach, Halbkugel, Rohr und Ring. Sie stehen
 * hier und nicht im Editor, damit das Kantenwerkzeug seine exakten Koerper
 * (cadProfileExtrusion.ts) in den Tests gegen genau diese Netze pruefen kann.
 */

type Vec3 = [number, number, number];

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function createBooleanRoundRoofGeometry(width: number, height: number, depth: number, sides = 64) {
  const safeWidth = Math.max(0.001, Number.isFinite(width) ? width : 0.001);
  const safeHeight = Math.max(0.001, Number.isFinite(height) ? height : 0.001);
  const safeDepth = Math.max(0.001, Number.isFinite(depth) ? depth : 0.001);
  const radius = safeWidth / 2;
  const segments = Math.max(4, Math.round(Number.isFinite(sides) ? sides : 64));
  const shape = new THREE.Shape();
  shape.moveTo(-radius, 0);
  shape.absarc(0, 0, radius, Math.PI, 0, true);
  shape.lineTo(-radius, 0);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, { depth: safeDepth, bevelEnabled: false, steps: 1, curveSegments: segments });
  geometry.translate(0, 0, -safeDepth / 2);
  geometry.scale(1, safeHeight / Math.max(0.001, radius), 1);
  return geometry;
}

export function createBooleanHalfSphereGeometry(width: number, height: number, depth: number, steps = 32) {
  const safeWidth = Math.max(0.001, Number.isFinite(width) ? width : 0.001);
  const safeHeight = Math.max(0.001, Number.isFinite(height) ? height : 0.001);
  const safeDepth = Math.max(0.001, Number.isFinite(depth) ? depth : 0.001);
  const safeSteps = Number.isFinite(steps) ? steps : 32;
  const lon = Math.max(8, Math.round(safeSteps) * 2);
  const lat = Math.max(4, Math.round(safeSteps / 2));
  const rx = safeWidth / 2;
  const rz = safeDepth / 2;
  const positions: number[] = [];
  const point = (latIndex: number, lonIndex: number): Vec3 => {
    const theta = (latIndex / lat) * (Math.PI / 2);
    const phi = ((lonIndex % lon) / lon) * Math.PI * 2;
    const ring = Math.sin(theta);
    return [Math.cos(phi) * rx * ring, Math.cos(theta) * safeHeight, Math.sin(phi) * rz * ring];
  };
  const addTri = (a: Vec3, b: Vec3, c: Vec3) => positions.push(...a, ...b, ...c);

  const top: Vec3 = [0, safeHeight, 0];
  for (let xStep = 0; xStep < lon; xStep += 1) {
    addTri(top, point(1, xStep + 1), point(1, xStep));
  }

  for (let yStep = 1; yStep < lat; yStep += 1) {
    for (let xStep = 0; xStep < lon; xStep += 1) {
      const next = xStep + 1;
      const a = point(yStep, xStep);
      const b = point(yStep, next);
      const c = point(yStep + 1, next);
      const d = point(yStep + 1, xStep);
      addTri(a, c, d);
      addTri(a, b, c);
    }
  }

  const bottomCenter: Vec3 = [0, 0, 0];
  const capPoint = (lonIndex: number): Vec3 => {
    const phi = ((lonIndex % lon) / lon) * Math.PI * 2;
    return [Math.cos(phi) * rx, 0, Math.sin(phi) * rz];
  };
  for (let xStep = 0; xStep < lon; xStep += 1) {
    addTri(bottomCenter, capPoint(xStep), capPoint(xStep + 1));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The paraboloid (#922): a dome whose height falls with the square of the
 * distance from the axis, y = height * (1 - (r / R)^2), so it comes to a rounded
 * tip, stretched to the depth when the footprint is oval. Rings are spaced even
 * along the radius; `steps` sets the corners round (twice as many) and the rings.
 * The normals are the surface's own, so the dome shades smooth.
 */
export function createParaboloidGeometry(width: number, height: number, depth: number, steps = 32) {
  const safeSteps = Number.isFinite(steps) ? steps : 32;
  const lon = Math.max(8, Math.round(safeSteps) * 2);
  const lat = Math.max(6, Math.round(safeSteps));
  const rx = Math.max(0.001, (Number.isFinite(width) ? width : 0.002) / 2);
  const rz = Math.max(0.001, (Number.isFinite(depth) ? depth : 0.002) / 2);
  const safeHeight = Math.max(0.001, Number.isFinite(height) ? height : 0.001);
  const positions: number[] = [];
  const normals: number[] = [];
  const point = (latIndex: number, lonIndex: number): Vec3 => {
    const rho = latIndex / lat;
    const phi = ((lonIndex % lon) / lon) * Math.PI * 2;
    return [Math.cos(phi) * rx * rho, safeHeight * (1 - rho * rho), Math.sin(phi) * rz * rho];
  };
  const normal = ([x, , z]: Vec3): Vec3 => {
    const vector = new THREE.Vector3((2 * x) / (rx * rx), 1 / safeHeight, (2 * z) / (rz * rz)).normalize();
    return [vector.x, vector.y, vector.z];
  };
  const addTri = (a: Vec3, b: Vec3, c: Vec3) => {
    positions.push(...a, ...b, ...c);
    normals.push(...normal(a), ...normal(b), ...normal(c));
  };

  const top: Vec3 = [0, safeHeight, 0];
  for (let xStep = 0; xStep < lon; xStep += 1) {
    addTri(top, point(1, xStep + 1), point(1, xStep));
  }
  for (let yStep = 1; yStep < lat; yStep += 1) {
    for (let xStep = 0; xStep < lon; xStep += 1) {
      const next = xStep + 1;
      const a = point(yStep, xStep);
      const b = point(yStep, next);
      const c = point(yStep + 1, next);
      const d = point(yStep + 1, xStep);
      addTri(a, c, d);
      addTri(a, b, c);
    }
  }

  const bottomCenter: Vec3 = [0, 0, 0];
  const capPoint = (lonIndex: number): Vec3 => {
    const phi = ((lonIndex % lon) / lon) * Math.PI * 2;
    return [Math.cos(phi) * rx, 0, Math.sin(phi) * rz];
  };
  for (let xStep = 0; xStep < lon; xStep += 1) {
    const a = bottomCenter;
    const b = capPoint(xStep);
    const c = capPoint(xStep + 1);
    positions.push(...a, ...b, ...c);
    normals.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

export function createBooleanHollowCylinderGeometry(width: number, height: number, depth: number, thickness: number, segments = 96) {
  const safeHeight = Math.max(0.001, Number.isFinite(height) ? height : 0.001);
  const outerX = Math.max(0.02, (Number.isFinite(width) ? width : 0.04) / 2);
  const outerZ = Math.max(0.02, (Number.isFinite(depth) ? depth : 0.04) / 2);
  const minOuter = Math.min(outerX, outerZ);
  const minWall = Math.min(0.1, minOuter * 0.5);
  const minInner = Math.min(0.1, minOuter * 0.5);
  const safeThickness = clampNumber(Number.isFinite(thickness) ? thickness : minWall, minWall, Math.max(minWall, minOuter - minInner));
  const innerX = Math.max(minInner, outerX - safeThickness);
  const innerZ = Math.max(minInner, outerZ - safeThickness);
  const count = Math.max(12, Math.round(Number.isFinite(segments) ? segments : 96));
  const positions: number[] = [];
  const point = (rx: number, rz: number, y: number, index: number): Vec3 => {
    const angle = (index / count) * Math.PI * 2;
    return [Math.cos(angle) * rx, y, Math.sin(angle) * rz];
  };
  const addTri = (a: Vec3, b: Vec3, c: Vec3) => positions.push(...a, ...b, ...c);
  const addQuad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => {
    addTri(a, b, c);
    addTri(a, c, d);
  };

  for (let index = 0; index < count; index += 1) {
    const next = index + 1;
    const ob0 = point(outerX, outerZ, 0, index);
    const ob1 = point(outerX, outerZ, 0, next);
    const ot0 = point(outerX, outerZ, safeHeight, index);
    const ot1 = point(outerX, outerZ, safeHeight, next);
    const ib0 = point(innerX, innerZ, 0, index);
    const ib1 = point(innerX, innerZ, 0, next);
    const it0 = point(innerX, innerZ, safeHeight, index);
    const it1 = point(innerX, innerZ, safeHeight, next);

    addQuad(ob0, ot0, ot1, ob1);
    addQuad(ib1, it1, it0, ib0);
    addQuad(ot0, it0, it1, ot1);
    addQuad(ob0, ob1, ib1, ib0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}
