// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MagnetPocketPanel, type MagnetPartnerState } from "@/components/workplane/MagnetPocketPanel";
import { faceReadPositions } from "@/lib/editorBooleans";
import { isRoundWallFace, readHolePatternFace } from "@/lib/holePatternShapes";
import { MAGNET_POCKET_DEFAULTS, normalizeMagnetPocketSpec, type MagnetPocketSpec } from "@/lib/magnetPocket";
import { checkMagnetPartner, findMagnetPartner, magnetInsertSpec, readMagnetFace } from "@/lib/magnetPocketGeometry";
import { placementPatchForNewShape } from "@/lib/placementWorkplane";
import { rayTriangleDistance } from "@/lib/rayTriangle";
import { threadInsertSpec } from "@/lib/threadInsert";
import { measureThreadInsert, threadInsertSurfaceCenter, type ThreadInsertFace } from "@/lib/threadInsertGeometry";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A cylinder standing exactly on a box, a magnet in the middle: the window said the cylinder had not enough material,
 * and the AI's command agreed or not by where exactly it was asked. Every spot measured on a seam of the cylinder's round
 * cap slipped through between two triangles. The window and the command look for the part that meets the spot, and measure
 * it, with the same code.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Vec = { x: number; y: number; z: number };
const body = (id: string, extra: Partial<WorkplaneShape>) =>
  canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 44, width: 44, depth: 44, height: 12, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape);
const base = (extra: Partial<WorkplaneShape> = {}) => body("base", extra);
const pin = (extra: Partial<WorkplaneShape> = {}) => body("pin", { kind: "cylinder", width: 28, depth: 28, size: 28, height: 20, elevation: 12, ...extra });
const up = { x: 0, y: 1, z: 0 };
const down = { x: 0, y: -1, z: 0 };
const magnet = (extra: Partial<MagnetPocketSpec> = {}) => magnetInsertSpec(normalizeMagnetPocketSpec({ diameter: 10, height: 3, ...extra }));

async function faceAt(shape: WorkplaneShape, point: Vec, normal: Vec) {
  const read = readHolePatternFace(await faceReadPositions(shape), point, normal);
  if (!read.ok) throw new Error(`no face: ${read.reason}`);
  return read.face;
}

/** The spot put on the middle of the face from where it was clicked, as the window's button does: the face stays as read, only the spot moves on it. */
async function clickedThenCentred(shape: WorkplaneShape, click: Vec, normal: Vec): Promise<ThreadInsertFace> {
  const face = await faceAt(shape, click, normal);
  const middle = threadInsertSurfaceCenter(face);
  if (!middle) throw new Error("no middle");
  if (isRoundWallFace(face)) throw new Error("not flat");
  const { workplane: w } = face;
  const moved = new THREE.Vector3(middle.point.x - w.origin.x, middle.point.y - w.origin.y, middle.point.z - w.origin.z);
  const [u, v] = [w.xAxis, w.zAxis].map((axis) => moved.dot(new THREE.Vector3(axis.x, axis.y, axis.z)));
  return { ...face, workplane: { ...w, origin: middle.point }, outline: { ...face.outline, loops: face.outline.loops.map((loop) => loop.map((p) => ({ ...p, u: p.u - u, v: p.v - v }))) } };
}

async function partnerAt(face: ThreadInsertFace, shapes: WorkplaneShape[], source: string, insert = magnet()) {
  const partner = await findMagnetPartner(shapes, source, face, faceReadPositions);
  if (partner?.state !== "found") return { state: partner?.state ?? null, id: partner && "shape" in partner ? partner.shape.id : null, allowed: false, locked: false, depth: 0 };
  const check = checkMagnetPartner(partner.shape, partner.face, insert);
  return { state: "found", id: partner.shape.id, allowed: check.allowed, locked: check.locked, depth: check.measured.materialDepth };
}

describe("a ray that meets the seam of two triangles", () => {
  it("meets a round cap wherever it goes through it, on its seams too, in any position", async () => {
    const cap = await faceReadPositions(pin({ elevation: 0 }));
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let turn = 0; turn < 40; turn += 1) {
      const quaternion = turn === 0 ? new THREE.Quaternion() : new THREE.Quaternion(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5).normalize();
      const move = turn === 0 ? new THREE.Vector3() : new THREE.Vector3(random() * 80 - 40, random() * 80 - 40, random() * 80 - 40);
      const place = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(quaternion).add(move);
      const turned = new Float64Array(cap.length);
      for (let i = 0; i < cap.length; i += 3) turned.set(place(cap[i], cap[i + 1], cap[i + 2]).toArray(), i);
      const direction = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
      for (let k = 0; k <= 32; k += 1) {
        const angle = (k * Math.PI) / 16;
        const radius = k === 32 ? 0 : 5;
        const from = place(radius * Math.cos(angle), 1, radius * Math.sin(angle));
        const met = [];
        for (let i = 0; i < turned.length; i += 9) {
          const distance = rayTriangleDistance(turned, i, from.x, from.y, from.z, direction.x, direction.y, direction.z);
          if (distance > 0 && distance < Infinity) met.push(distance);
        }
        expect(met.length, `turn ${turn}, spot ${k}`).toBeGreaterThan(0);
        for (const distance of met) expect(distance).toBeCloseTo(19, 9);
      }
    }
  });

  it("still misses beside the triangle, a thousandth of a micrometre away", () => {
    const triangle = [0, 5, 0, 10, 5, 0, 0, 5, 10];
    const at = (x: number, y: number, z: number, way = 1) => rayTriangleDistance(triangle, 0, x, y, z, 0, way, 0);
    expect(at(2, 0, 2)).toBeCloseTo(5, 12);
    expect(at(-2e-15, 0, 3)).toBeCloseTo(5, 12);
    expect(at(-1e-6, 0, 3)).toBe(Infinity);
    expect(at(3, 0, -1e-6)).toBe(Infinity);
    expect(at(5.000001, 0, 5)).toBe(Infinity);
    // Behind its start, and seen edge on.
    expect(at(2, 6, 2)).toBeCloseTo(-1, 12);
    expect(at(2, 0, 2, -1)).toBeCloseTo(-5, 12);
    expect(rayTriangleDistance(triangle, 0, -1, 5, 2, 1, 0, 0)).toBe(Infinity);
  });
});

describe("the part that meets a magnet pocket's spot", () => {
  it("gets its pocket however far it stands within the reach, wherever the face was clicked first", async () => {
    for (const gap of [-0.01, 0, 0.01, 0.4, 0.99, 1]) {
      const shapes = [base(), pin({ elevation: 12 + gap })];
      for (const [x, z] of [[0, 0], [-17.3, 8.1], [3.3, -1.1], [20.9, 20.2], [-6.05, -19.7], [12.7, 0.004]]) {
        const face = await clickedThenCentred(shapes[0], { x, y: 12, z }, up);
        expect(measureThreadInsert(face, magnet()).allowed).toBe(true);
        expect(await partnerAt(face, shapes, "base"), `gap ${gap}, clicked ${x} ${z}`).toEqual({ state: "found", id: "pin", allowed: true, locked: false, depth: expect.closeTo(20, 6) });
      }
    }
  });

  it("is no part more than the reach away", async () => {
    const shapes = [base(), pin({ elevation: 13.001 })];
    expect((await partnerAt(await faceAt(shapes[0], { x: 0, y: 12, z: 0 }, up), shapes, "base")).state).toBe("missing");
  });

  it("is found from the cylinder's side as well, whose own middle has its material", async () => {
    for (const gap of [-0.01, 0, 0.01, 0.4]) {
      const shapes = [base(), pin({ elevation: 12 + gap })];
      for (const [x, z] of [[0, 0], [4.7, 2.2], [-9.1, 3.3]]) {
        const face = await clickedThenCentred(shapes[1], { x, y: 12 + gap, z }, down);
        const own = measureThreadInsert(face, magnet());
        expect([own.allowed, own.materialDepth]).toEqual([true, expect.closeTo(20, 6)]);
        expect(await partnerAt(face, shapes, "pin")).toEqual({ state: "found", id: "base", allowed: true, locked: false, depth: expect.closeTo(12, 6) });
      }
    }
  });

  it("gets every size and form that fits, on a turned body and on a side wall", async () => {
    const slopes: Partial<WorkplaneShape>[] = [{}, { rotation: 37 }, { rotationX: 30 }, { rotation: 20, rotationX: 41, rotationZ: -17, x: 13.7, z: -8.2, elevation: 21.3 }];
    for (const slope of slopes) {
      const lower = base(slope);
      const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(...[slope.rotationX ?? 0, slope.rotation ?? 0, slope.rotationZ ?? 0].map(THREE.MathUtils.degToRad) as [number, number, number], "XYZ"));
      const middle = new THREE.Vector3(slope.x ?? 0, (slope.elevation ?? 0) + 6, slope.z ?? 0);
      for (const [normal, reach] of [[new THREE.Vector3(0, 1, 0), 6], [new THREE.Vector3(1, 0, 0), 22]] as const) {
        const out = normal.clone().applyQuaternion(quaternion);
        const face = await faceAt(lower, middle.clone().addScaledVector(out, reach), out);
        const upper = pin();
        const shapes = [lower, canonicalizeShape({ ...upper, ...placementPatchForNewShape(upper, face.workplane) })];
        for (const shape of ["round", "hex"] as const) for (const [diameter, height] of [[3, 1], [6, 2], ...(reach === 6 ? [[10, 3], [12, 3]] : [])]) {
          const insert = magnet({ shape, diameter, height });
          expect(measureThreadInsert(face, insert).allowed).toBe(true);
          expect(await partnerAt(face, shapes, "base", insert), `${JSON.stringify(slope)} ${reach} ${shape} ${diameter}`).toMatchObject({ state: "found", allowed: true, depth: expect.closeTo(20, 4) });
        }
      }
    }
  });

  it("has its material when it was placed on a base turned any way, though a design keeps turns to a hundredth of a degree", async () => {
    let seed = 5;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 25; i += 1) {
      const turn = { rotation: Math.round(random() * 90), rotationX: Math.round(random() * 90 - 45), rotationZ: Math.round(random() * 90 - 45) };
      const lower = base({ ...turn, x: 13.7, z: -8.2, elevation: 21.3 });
      const out = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(...[turn.rotationX, turn.rotation, turn.rotationZ].map(THREE.MathUtils.degToRad) as [number, number, number], "XYZ"));
      const face = await faceAt(lower, new THREE.Vector3(13.7, 27.3, -8.2).addScaledVector(out, 6), out);
      const upper = canonicalizeShape({ ...pin(), ...placementPatchForNewShape(pin(), face.workplane) });
      for (const diameter of [3, 10, 20]) expect(await partnerAt(face, [lower, upper], "base", magnet({ diameter })), JSON.stringify([turn, diameter])).toMatchObject({ allowed: true, depth: expect.closeTo(20, 6) });
      // An AI gives the direction with four decimals.
      const given = Object.fromEntries((["x", "y", "z"] as const).map((axis) => [axis, Number(out[axis].toFixed(4))])) as Vec;
      const asked = readMagnetFace(await faceReadPositions(lower), new THREE.Vector3(13.7, 27.3, -8.2).addScaledVector(out, 6), given);
      expect(asked.ok && measureThreadInsert(asked.face, magnet()), JSON.stringify(turn)).toMatchObject({ allowed: true, materialDepth: expect.closeTo(12, 6) });
      expect((await partnerAt(face, [lower, { ...upper, height: 3, elevation: upper.elevation! + 8.5 }], "base")).allowed).toBe(false);
    }
  });

  it("gets none where its face slopes away from the spot", async () => {
    const lower = base();
    const face = await faceAt(lower, { x: 0, y: 12, z: 0 }, up);
    for (const rotationX of [0.06, 1, 5]) expect((await partnerAt(face, [lower, pin({ rotationX, elevation: 12.3 })], "base")).allowed).toBe(false);
  });

  it("is still refused where it is too thin, hollow behind the spot, too narrow or locked", async () => {
    const lower = base();
    const face = await faceAt(lower, { x: 0, y: 12, z: 0 }, up);
    // The pocket is 3.2 mm deep.
    expect(await partnerAt(face, [lower, pin({ height: 3.19 })], "base")).toMatchObject({ state: "found", allowed: false, locked: false, depth: expect.closeTo(3.19, 6) });
    expect(await partnerAt(face, [lower, pin({ height: 3.2 })], "base")).toMatchObject({ state: "found", allowed: true });
    // 10.2 mm of pocket and a wall of 1 mm all round.
    expect(await partnerAt(face, [lower, pin({ width: 12, depth: 12, size: 12 })], "base")).toMatchObject({ state: "found", allowed: false });
    expect(await partnerAt(face, [lower, pin({ width: 12.4, depth: 12.4, size: 12.4 })], "base")).toMatchObject({ state: "found", allowed: true });
    expect(await partnerAt(face, [lower, pin({ locked: true })], "base")).toMatchObject({ state: "found", allowed: false, locked: true });
    expect(await partnerAt(face, [lower, pin({ shapeLocked: true })], "base")).toMatchObject({ state: "found", allowed: false, locked: true });
    // A room behind a floor of 2 mm, and one of 4 mm.
    const hollow = async (floor: number) => {
      const outer = await faceReadPositions(pin());
      const room = await faceReadPositions(pin({ width: 20, depth: 20, size: 20, height: 20 - floor - 2, elevation: 12 + floor }));
      const inward = Array.from({ length: room.length / 9 }, (_, i) => [0, 6, 3].flatMap((at) => Array.from(room.slice(i * 9 + at, i * 9 + at + 3)))).flat();
      const triangles = [...outer, ...inward];
      const partner = await findMagnetPartner([lower, pin()], "base", face, async () => triangles);
      if (partner?.state !== "found") throw new Error("no partner");
      return checkMagnetPartner(partner.shape, partner.face, magnet());
    };
    expect(await hollow(2)).toMatchObject({ allowed: false, measured: { materialDepth: expect.closeTo(2, 6) } });
    expect(await hollow(4)).toMatchObject({ allowed: true, measured: { materialDepth: expect.closeTo(4, 6) } });
  });

  it("is the nearest solid part, hidden or not, and never a hole or the part itself", async () => {
    const lower = base();
    const face = await faceAt(lower, { x: 0, y: 12, z: 0 }, up);
    const near = pin({ id: "near", elevation: 12, hidden: true });
    const far = pin({ id: "far", elevation: 12.5 });
    expect((await partnerAt(face, [far, lower, near], "base")).id).toBe("near");
    expect((await partnerAt(face, [near, lower, far], "base"))).toMatchObject({ id: "near", allowed: true });
    expect((await partnerAt(face, [pin({ id: "cut", hole: true }), lower, far], "base")).id).toBe("far");
    expect((await partnerAt(face, [lower], "base")).state).toBe("missing");
    const ball = body("ball", { kind: "sphere", width: 30, depth: 30, size: 30, height: 30, elevation: 12 });
    expect(await partnerAt(face, [lower, ball], "base")).toMatchObject({ state: "unreadable", id: "ball" });
    // Called off while a part is read.
    expect(await findMagnetPartner([lower, near], "base", face, async () => null)).toBeNull();
  });

  it("the thread insert's check finds the material in the middle of a cylinder too", async () => {
    const face = await faceAt(pin(), { x: 0, y: 32, z: 0 }, up);
    const insert = threadInsertSpec("M3", 4, 5);
    if (!insert) throw new Error("no insert");
    expect(measureThreadInsert(face, insert)).toMatchObject({ allowed: true, materialDepth: expect.closeTo(20, 6) });
  });
});

describe("the magnet pocket window and the AI's command", () => {
  it("look for the part and check it with the same code", () => {
    const source = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const command = source.slice(source.indexOf('if (command.action === "magnet_pocket")'), source.indexOf('if (command.action === "paint_object")'));
    const tool = source.slice(source.indexOf("const magnetPartnerKey ="), source.indexOf("const applyThreadInsert ="));
    for (const part of [command, tool]) {
      expect(part).toContain("await findMagnetPartner(");
      expect(part).toContain("checkMagnetPartner(");
    }
    expect(source).not.toContain("findMagnetPartnerSpot");
    expect(command).toContain("readMagnetFace(triangles, point, normal)");
    expect(command).not.toContain("readHolePatternFace(");
  });

  it("the window says so when the part that meets the spot is locked", () => {
    const partner = { state: "found", shape: pin(), name: "Pin", face: {}, fingerprint: "" } as unknown as MagnetPartnerState;
    const line = (partnerResult: { allowed: boolean; locked?: boolean }) => {
      const host = document.createElement("div");
      const root = createRoot(host);
      const noop = () => {};
      act(() => root.render(createElement(MagnetPocketPanel, {
        targetName: "Base", spec: MAGNET_POCKET_DEFAULTS, both: true, partner, partnerResult, result: null, ready: true, busy: false, made: 0, coordinates: null, corner: "bottomLeft",
        allCorners: false, cornersProblem: null, centerAvailable: true, onSpec: noop, onBoth: noop, onCoordinates: noop, onCorner: noop, onAllCorners: noop, onCenter: noop, onRepick: noop, onApply: noop, onCancel: noop,
      })));
      const text = Array.from(host.querySelectorAll("[role=status]"), (entry) => entry.textContent).join("|");
      act(() => root.unmount());
      return text;
    };
    expect(line({ allowed: true, locked: false })).toContain("Pin gets the same pocket facing it.");
    expect(line({ allowed: false, locked: false })).toContain("Pin has not enough material there: it gets no pocket.");
    expect(line({ allowed: false, locked: true })).toContain('"Pin" locked');
  });
});
