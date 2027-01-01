import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { coloredGroupAsPaintedBody, meshExportFileInColors } from "@/components/workplane/groupColorsAsPaint";
import { coloredSolid, cutterInPartColors, partSolids, partsSharingGround } from "@/lib/colorsThroughCuts";
import { buildGroupedShapeFromSelection, colorSeparatedExportMeshes, groupedShape, restoreGroupedChildren, visibleExportShapes, widenedCutterMesh } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { MeshExportOptions } from "@/lib/meshExportFile";
import type { PaintStroke } from "@/lib/paint";
import { pictureAreas, normalizePicturePaint, preparePicturePaint, withPicturePaint } from "@/lib/picturePaint";
import { referenceImageShape } from "@/lib/referenceImage";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { compareColours, objSurface, solidity, threeMfSurface, viewSurface, type ColouredSurface } from "./helpers/fileColours";

/*
 * Bodies of several colours with a hole beside them that is not grouped (or a body of another colour reaching into them):
 * the export cuts them, and the kernel lays new triangles over the coloured faces. The file is read back and held against
 * the view point by point, all over the surface (helpers/fileColours.ts).
 */

const RED = "#d41721", BLUE = "#2563eb", GREEN = "#16a34a", WHITE = "#f8f9fa", GOLD = "#f2b705";

let kernel: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

const body = (id: string, color: string, x: number, over: Partial<WorkplaneShape> = {}): WorkplaneShape => {
  const [width, depth] = [over.width ?? 20, over.depth ?? 20];
  return canonicalizeShape({ id, name: id, kind: "box", color, x, z: 0, elevation: 0, height: 20, rotation: 0, ...over, width, depth, size: Math.max(width, depth) } as WorkplaneShape);
};
const hole = (x: number, over: Partial<WorkplaneShape> = {}) => body(`hole ${x}`, "#888888", x, { hole: true, height: 60, elevation: -20, ...over });
const drill = (x: number, z: number, across: number, over: Partial<WorkplaneShape> = {}) => hole(x, { kind: "cylinder", z, width: across, depth: across, ...over });

async function cutGroup(parts: WorkplaneShape[], over: Partial<WorkplaneShape> = {}) {
  const { group } = await buildGroupedShapeFromSelection(parts, 250_000);
  expect(group?.importedMesh).toBeTruthy();
  return canonicalizeShape({ ...group!, multicolor: true, ...over });
}
const uncutGroup = (parts: WorkplaneShape[], over: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...groupedShape(parts)!, multicolor: true, ...over });
const stroke = (over: object): PaintStroke => ({ size: [20, 20, 20], ...over }) as unknown as PaintStroke;
const painted = (paint: PaintStroke[], over: Partial<WorkplaneShape> = {}) => body("painted", RED, 0, { paint, ...over });
const circle = (over: object = {}) => stroke({ mode: "circle", color: BLUE, point: [2, 20, 2], normal: [0, 1, 0], diameter: 8, ...over });
const band = stroke({ mode: "height", color: BLUE, point: [0, 9, 0], normal: [0, 1, 0], band: 6 });

/** The front of a wooden house: boards 8 mm high in two colours, with a window grouped with them. */
const boards = () => Array.from({ length: 6 }, (_, at) => body(`board ${at}`, at % 2 ? WHITE : RED, 0, { width: 60, depth: 6, height: 8, elevation: at * 8 }));
const pane = (x: number, over: Partial<WorkplaneShape> = {}) => hole(x, { width: 14, depth: 20, height: 21, elevation: 13, ...over });
const house = (over: Partial<WorkplaneShape> = {}) => cutGroup([...boards(), pane(-15)], over);
const side = () => [body("red", RED, -10), body("blue", BLUE, 10), drill(10, 0, 6)];
/** A round label let in flush with the top of a plate; first in the list, it has the ground the two share. */
const label = () => body("label", BLUE, 0, { kind: "cylinder", width: 10, depth: 10, height: 4, elevation: 16 });
const plate = () => body("plate", RED, 0, { width: 40, depth: 40 });

async function exported(shapes: WorkplaneShape[], options: MeshExportOptions = {}, format: "3mf" | "obj" = "3mf") {
  const visible = visibleExportShapes(shapes).visible;
  const file = await meshExportFileInColors(visible, format, "test", undefined, options);
  expect(file.failed).toBe(0);
  return format === "3mf" ? threeMfSurface(file.bytes) : objSurface(file.bytes);
}

/** The volume of the bodies as an STL has them: the colours change nothing of the shape. */
async function stlVolume(shapes: WorkplaneShape[], options: MeshExportOptions = {}) {
  const { bytes } = await meshExportFileInColors(visibleExportShapes(shapes).visible, "stl", "test", undefined, options);
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  const positions = Array.from({ length: view.getUint32(80, true) * 9 }, (_, at) => view.getFloat32(84 + Math.floor(at / 9) * 50 + 12 + (at % 9) * 4, true));
  return solidity({ positions, colours: positions.filter((_, at) => at % 9 === 0).map(() => ""), bodies: positions.map(() => 0) }).volume;
}

const areaIn = (surface: ColouredSurface, colour: string, where: (middle: THREE.Vector3, normal: THREE.Vector3) => boolean = () => true) => surface.colours.reduce((sum, own, face) => {
  if (own !== colour) return sum;
  const triangle = new THREE.Triangle(...[0, 1, 2].map((corner) => new THREE.Vector3().fromArray(surface.positions, face * 9 + corner * 3)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]);
  return where(triangle.getMidpoint(new THREE.Vector3()), triangle.getNormal(new THREE.Vector3())) ? sum + triangle.getArea() : sum;
}, 0);

/** The file's colours are those of the view, and on the walls those of the parts behind them; it is closed, and as large as without colours. */
async function expectShown(shapes: WorkplaneShape[], { options = {}, walls = true }: { options?: MeshExportOptions; walls?: boolean } = {}) {
  const surface = await exported(shapes, options);
  const found = compareColours(surface, shapes);
  // Where a round border and a hole's rim come near each other a strip under 0.02 mm may go either way (facePaintCut.ts).
  expect(found.wrong, JSON.stringify(found.examples)).toBeLessThan(0.7);
  expect(found.wrongWalls, JSON.stringify(found.examples)).toBeLessThan(0.1);
  if (walls) expect(found.walls).toBeGreaterThan(10);
  const { volume, openEdges } = solidity(surface);
  expect(openEdges).toBe(0);
  const plain = await stlVolume(shapes, options);
  expect(Math.abs(volume - plain)).toBeLessThan(plain * 2e-5);
  return { surface, found };
}

describe("a hole that is not grouped, in a file with colours", () => {
  it("through a front of boards in two colours with a window already in it: every board keeps its colour, the walls have theirs", async () => {
    const shapes = [await house(), pane(15)];
    const { found } = await expectShown(shapes);
    // 21 mm of wall from 13 on: 3 white, 8 red, 8 white, 2 red on either side; the bottom is white, the top red.
    expect(found.wallColours[WHITE]).toBeCloseTo((2 * 11 + 14) * 6, 0);
    expect(found.wallColours[RED]).toBeCloseTo((2 * 10 + 14) * 6, 0);
    const obj = compareColours(await exported(shapes, {}, "obj"), shapes);
    expect(obj.wrong + obj.wrongWalls).toBeLessThan(0.7);
    // The filaments stay those of the design, in its order.
    expect((await meshExportFileInColors(shapes, "3mf", "test")).filamentColors).toEqual([RED.toUpperCase(), WHITE.toUpperCase()]);
  });

  it("with its top and bottom just where two colours meet", async () => {
    const { found } = await expectShown([await house(), pane(15, { height: 16, elevation: 16 })]);
    expect(found.wallColours[RED]).toBeCloseTo((2 * 8 + 14) * 6, 0);
    expect(found.wallColours[WHITE]).toBeCloseTo((2 * 8 + 14) * 6, 0);
  });

  it("through a label let in flush and the plate below it", async () => {
    const { found } = await expectShown([await cutGroup([label(), plate(), drill(14, 0, 6)]), drill(-2, 1, 5)]);
    // The label is 4 mm deep, the plate goes on for 16.
    expect(found.wallColours[RED] / found.wallColours[BLUE]).toBeCloseTo(4, 1);
  });

  it("along the border of two colours, two at once, and one that touches a face from outside", async () => {
    await expectShown([await cutGroup(side()), drill(0, -4, 7), hole(-15, { z: -5, width: 10, depth: 10, height: 10, elevation: 0 }), hole(0, { z: 15, width: 60, depth: 10, height: 6, elevation: 5 })]);
  });

  it("through two groups", async () => {
    const back = (await cutGroup(side().map((part) => ({ ...part, z: 25 }))));
    await expectShown([await cutGroup(side()), { ...back, id: "back" }, hole(0, { z: 10, width: 6, depth: 60, height: 6, elevation: 12 })]);
  });

  it.each([
    ["turned and mirrored", { rotation: 33, rotationX: 20, mirrorX: true }],
    ["stretched", { width: 71, depth: 13, height: 27, size: 71 }],
  ] as const)("through a group %s", async (_, over) => {
    await expectShown([await cutGroup(side(), over), drill(1, 2, 5)]);
  });

  it("through a group in a group and in a bundle, and with overlapping bodies kept as they are", async () => {
    const inner = await house();
    await expectShown([uncutGroup([inner, body("beside", GREEN, 45, { depth: 6 })]), pane(15)]);
    const bundle = canonicalizeShape({ ...groupedShape([inner, body("beside", GREEN, 45, { depth: 6 })])!, groupOperation: "bundle" } as WorkplaneShape);
    await expectShown([bundle, pane(15)]);
    await expectShown([inner, pane(15)], { options: { keepOverlaps: true } });
  });

  it("through a painted body: a side, a circle, a band round it", async () => {
    await expectShown([painted([stroke({ mode: "fill", color: BLUE, point: [0, 20, 0], normal: [0, 1, 0], angle: 30 }), circle({ color: GOLD })]), drill(3, 2, 5)]);
    const { found } = await expectShown([painted([band]), hole(-6, { width: 8, depth: 40, height: 5, elevation: 5 }), drill(5, 2, 5)]);
    // Its walls have the body's own colour, as inside it.
    expect(Object.keys(found.wallColours)).toEqual([RED]);
  });

  it("through a body with a picture painted on, and through a two-coloured group merged into one body", async () => {
    const data = new Uint8ClampedArray(40 * 40 * 4);
    for (let at = 0; at < 1600; at += 1) data.set((Math.floor(at / 40) + (at % 40)) % 20 < 10 ? [220, 20, 20, 255] : [20, 40, 220, 255], at * 4);
    const image = { ...referenceImageShape({ dataUrl: "data:image/png;base64,", mimeType: "image/png", pixelWidth: 40, pixelHeight: 40 }, "Logo", "logo", 16), elevation: 20 } as Parameters<typeof preparePicturePaint>[1];
    const prepared = preparePicturePaint(kernel, image, pictureAreas({ width: 40, height: 40, data }, normalizePicturePaint({ background: true }), 1 / 6));
    try {
      const picture = withPicturePaint(kernel, prepared, body("picture", WHITE, 0))!;
      expect(picture.paint!.length).toBeGreaterThan(1);
      await expectShown([picture, drill(3, 2, 5), hole(-8, { width: 6, depth: 6, height: 10, elevation: 14 })]);
    } finally {
      prepared.release();
    }
    const merged = coloredGroupAsPaintedBody(await house());
    expect(merged.groupedShapes).toBeUndefined();
    // The body knows no parts any more: its walls are in its own colour.
    const { found } = await expectShown([merged, pane(15)]);
    expect(Object.keys(found.wallColours)).toHaveLength(1);
  });

  it("that only touches a painted face leaves it its paint", async () => {
    // Its side lies in the painted one, and a hole is a thousandth of a millimetre wider than typed.
    const beside = hole(15, { width: 10, depth: 12, height: 12, elevation: 4 });
    const surface = await exported([painted([circle({ point: [10, 10, 0], normal: [1, 0, 0], diameter: 14 })]), beside]);
    const flat = (_: THREE.Vector3, normal: THREE.Vector3) => normal.x > 0.99;
    expect(areaIn(surface, BLUE, flat)).toBeGreaterThan(Math.PI * 49 * 0.98);
    expect(areaIn(surface, RED, flat)).toBeGreaterThan(400 - Math.PI * 49 - 1);
    expect(solidity(surface).openEdges).toBe(0);
  });

  it("grouped after all, the view shows what the file had", async () => {
    const surface = await exported([await house(), pane(15)]);
    // The front and the back: those are what the file had wrong.
    const flat = surface.colours.flatMap((_, face) => (new Set([2, 5, 8].map((at) => surface.positions[face * 9 + at])).size === 1 && Math.abs(surface.positions[face * 9 + 2]) > 2.9 ? [face] : []));
    const front = { positions: flat.flatMap((face) => surface.positions.slice(face * 9, face * 9 + 9)), colours: flat.map((face) => surface.colours[face]), bodies: flat.map((face) => surface.bodies[face]) };
    const found = compareColours(front, [await cutGroup([...boards(), pane(-15), pane(15)])]);
    expect(found.area).toBeGreaterThan(2 * 60 * 48 * 0.7);
    expect(found.walls).toBeLessThan(1);
    expect(found.wrong).toBeLessThan(0.7);
  });
});

describe("other cuts and joins of an export, in a file with colours", () => {
  it("a body of another colour in a group or a painted body leaves it its colours, and the pocket those of the parts", async () => {
    const peg = body("peg", GREEN, 15, { width: 14, depth: 20, height: 21, elevation: 13 });
    await expectShown([await house(), peg]);
    // Flush with the borders of the boards.
    await expectShown([await house(), { ...peg, elevation: 16, height: 16 }]);
    await expectShown([uncutGroup(boards()), peg]);
    await expectShown([painted([band]), { ...peg, x: 8, width: 6, depth: 6, elevation: 4 }]);
  });

  it("a group without a hole keeps a label let in flush with the plate, with one in it too", async () => {
    const group = uncutGroup([label(), plate()]);
    const { surface } = await expectShown([group], { walls: false });
    expect(areaIn(surface, BLUE)).toBeGreaterThan(Math.PI * 25 * 0.98);
    await expectShown([group, drill(-2, 1, 5)]);
    // Further down in the list the label has nothing of the top, as in the view.
    expect(areaIn(await exported([uncutGroup([plate(), label()])]), BLUE)).toBe(0);
  });

  it("and many of them, some touching each other along an edge", async () => {
    const inlays = Array.from({ length: 24 }, (_, at) => body(`inlay ${at}`, at % 2 ? BLUE : GOLD, -27.5 + (at % 6) * 11, { z: -16.5 + Math.floor(at / 6) * 11, kind: at % 3 ? "box" : "cylinder", width: 8, depth: 8, height: 2, elevation: 4 }));
    const corners = [0, 1].map((at) => body(`corner ${at}`, GREEN, 36 + at * 4, { z: at * 4, width: 4, depth: 4, height: 2, elevation: 4 }));
    const surface = await exported([uncutGroup([...inlays, ...corners, body("sign", RED, 4, { width: 84, depth: 50, height: 6 })])]);
    const top = (_: THREE.Vector3, normal: THREE.Vector3) => normal.y > 0.99;
    const [round, square] = [4 * 0.98 * Math.PI * 16, 8 * 64];
    expect(areaIn(surface, BLUE, top)).toBeGreaterThan(round + square);
    expect(areaIn(surface, GOLD, top)).toBeGreaterThan(round + square);
    expect(areaIn(surface, GREEN, top)).toBeCloseTo(32, 1);
    const { volume, openEdges } = solidity(surface);
    expect(openEdges).toBe(0);
    expect(volume).toBeCloseTo(84 * 50 * 6, 0);
  });

  it("a painted label let in flush keeps its paint, in a plate of another colour or of its own", async () => {
    const dotted = (color: string) => uncutGroup([body("label", color, 0, { width: 10, depth: 10, height: 4, elevation: 16, paint: [stroke({ mode: "circle", color: BLUE, point: [0, 4, 0], normal: [0, 1, 0], diameter: 5, size: [10, 4, 10] })] }), plate()]);
    for (const color of [GREEN, RED]) {
      const { surface } = await expectShown([dotted(color)], { walls: false });
      expect(areaIn(surface, BLUE)).toBeCloseTo(Math.PI * 6.25, 0);
      if (color === GREEN) expect(areaIn(surface, GREEN)).toBeCloseTo(100 - Math.PI * 6.25, 0);
    }
  });

  it("a part that is a plain group of crossing bodies is one body, shown and as large as it is", async () => {
    const cross = (over: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...groupedShape([body("along", RED, 0, { width: 30, depth: 8, height: 10 }), body("across", RED, 0, { width: 8, depth: 30, height: 10 })])!, color: RED, multicolor: false, ...over });
    const arm = body("arm", BLUE, 25, { width: 20, depth: 8, height: 10 });
    await expectShown([uncutGroup([cross(), arm]), drill(28, 0, 4)]);
    await expectShown([uncutGroup([cross(), arm]), drill(0, 0, 4)]);
    // Where the two cross, a ray leaves the group twice: it is inside all the same.
    const block = body("block", BLUE, 0, { width: 40, depth: 40, height: 10 });
    await expectShown([uncutGroup([cross(), block])], { walls: false });
    await expectShown([uncutGroup([cross(), block]), body("peg", GREEN, 0, { width: 4, depth: 4, elevation: -2 })]);
    const { found } = await expectShown([await cutGroup([cross(), block, drill(16, 16, 2)]), drill(0, 0, 4)]);
    expect(Object.keys(found.wallColours)).toEqual([RED]);
    await expectShown([uncutGroup([body("label", BLUE, 0, { width: 6, depth: 6, height: 3, elevation: 7 }), cross()])], { walls: false });
  });

  it("a group with a cut group of one colour in it", async () => {
    const cut = await cutGroup([body("one", RED, -10, { z: 4, elevation: 2, width: 24, depth: 14, height: 6 }), body("two", RED, -8, { z: -6, elevation: 4, width: 18, depth: 8, height: 16 }), drill(-14, 6, 4)]);
    const flush = [body("white", WHITE, 12, { z: -10, width: 6, depth: 18, height: 8 }), body("blue", BLUE, 10, { z: -10, width: 18, depth: 12, height: 10 })];
    await expectShown([uncutGroup([cut, ...flush])], { walls: false });
    await expectShown([uncutGroup([cut, ...flush]), drill(12, -12, 4)]);
  });

  it("a painted part that lies in others costs the group nothing of its volume, with the bodies kept as they are and with a hole", async () => {
    const group = uncutGroup([
      body("low", RED, 1.58, { z: 9.35, elevation: 0, width: 16.39, depth: 21.35, height: 12.15 }),
      body("high", BLUE, 7.58, { z: -7.69, elevation: 5.18, width: 14.02, depth: 24.68, height: 21.66 }),
      body("cone", RED, 2.64, { kind: "cone", z: -1.23, elevation: 1.69, width: 23.29, depth: 7.1, height: 12.95, paint: [stroke({ mode: "height", color: GOLD, point: [0, 8, 0], normal: [0, 1, 0], band: 4 })] }),
    ]);
    for (const [shapes, options] of [[[group], { keepOverlaps: true }], [[group, drill(2, -6, 5)], {}]] as [WorkplaneShape[], MeshExportOptions][]) {
      const { volume, openEdges } = solidity(await exported(shapes, options));
      expect(openEdges).toBe(0);
      expect(volume).toBeCloseTo(await stlVolume(shapes, options), 0);
    }
  });

  it("a tilted group whose parts touch loses nothing of itself to a drill", async () => {
    // Turned like this, the corners of two parts that touch lie a rounding apart.
    const drilled: [WorkplaneShape[], Partial<WorkplaneShape>, number][] = [
      [[body("red", RED, -10, { height: 10 }), body("blue", BLUE, 10, { depth: 10, height: 6 })], { rotation: 93, rotationX: 20 }, 3],
      [[body("gold", GOLD, -7, { z: -5, elevation: 7, width: 16, depth: 24, height: 5 }), body("blue", BLUE, 9, { z: 8, elevation: 5, width: 22, depth: 8, height: 4 }), body("red", RED, 1, { z: -2, elevation: 5, width: 12, depth: 12, height: 10 })], { rotation: 50 }, 2],
    ];
    for (const [parts, over, across] of drilled) await expectShown([uncutGroup(parts, over), drill(1, 1, across)]);
  });

  it("a tilted group cut by a hole and then by a body of another colour has its colours after both", async () => {
    const parts = [
      body("red", RED, 5, { z: 3, elevation: 2, width: 10, depth: 24, height: 6 }),
      body("blue", BLUE, -1, { z: -11, elevation: 2, width: 30, depth: 22, height: 20 }),
      body("white", WHITE, 11, { z: -5, elevation: 8, width: 24, depth: 24, height: 12 }),
    ];
    const block = body("block", GREEN, 2, { z: 6, elevation: 8, width: 10, depth: 10, height: 6 });
    await expectShown([uncutGroup(parts, { rotation: 262, rotationX: 359 }), drill(8, -14, 6), block]);
  });

  it("parts of a plain group with paint, crossing each other", async () => {
    const parts = [
      body("one", GREEN, -4, { height: 12, paint: [band] }),
      body("two", GOLD, 4, { z: 3, height: 16 }),
      body("three", RED, 0, { kind: "cylinder", width: 14, depth: 14, height: 24 }),
    ];
    await expectShown([uncutGroup(parts), hole(2, { width: 30, depth: 5, height: 5, elevation: 5 })]);
  });
});

describe("colours through the kernel (colorsThroughCuts.ts)", () => {
  const soup = (positions: number[]) => ({ name: "soup", vertices: Array.from({ length: positions.length / 3 }, (_, at): [number, number, number] => [positions[at * 3], positions[at * 3 + 1], positions[at * 3 + 2]]), faces: Array.from({ length: positions.length / 9 }, (_, at): [number, number, number] => [at * 3, at * 3 + 1, at * 3 + 2]) });
  const free = (list: { delete(): void }[]) => new Set(list).forEach((entry) => entry.delete());
  const partOf = (shape: WorkplaneShape) => {
    const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(viewSurface([shape]).positions), 3));
    geometry.computeBoundingBox();
    return { probe: new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), box: geometry.boundingBox!, color: shape.color };
  };

  it("a group stays joined when its colours cannot be told", async () => {
    const group = uncutGroup([label(), plate()]);
    const pile = meshForShape(group);
    const joined = await colorSeparatedExportMeshes([group], [pile], [false], { painted: true });
    const fault = await colorSeparatedExportMeshes([group], [pile], [false], { painted: true, partsOf: () => { throw new Error("no colours"); } });
    expect(joined.gescheitert).toBe(0);
    expect(fault.gescheitert).toBe(0);
    expect(joined.meshes[0].faces.length).not.toBe(pile.faces.length);
    expect(fault.meshes[0].faces.length).toBe(joined.meshes[0].faces.length);
  });

  it("two bodies that touch along an edge are read whole, each colour a run", () => {
    const two = [body("a", RED, 0), body("b", BLUE, 20, { z: 20 })].map((shape) => viewSurface([shape]).positions);
    const mesh = soup(two.flat());
    const created: { delete(): void }[] = [];
    const runs = new Map<number, string>();
    const solid = coloredSolid(kernel, { mesh, colors: mesh.faces.map((_, face) => (face < 12 ? RED : BLUE)) }, runs, created as never)!;
    expect(solid.volume()).toBeCloseTo(16000, 1);
    expect([...runs.values()].sort()).toEqual([BLUE, RED]);
    // Not the same number of colours as faces: nothing to go by.
    expect(coloredSolid(kernel, { mesh, colors: [RED] }, runs, created as never)).toBeNull();
    // Not a closed body.
    expect(coloredSolid(kernel, { mesh: { ...mesh, faces: mesh.faces.slice(1) }, colors: mesh.faces.slice(1).map(() => RED) }, runs, created as never)).toBeNull();
    free(created);
  });

  it("a hole's walls are divided only where parts of two colours are round it", () => {
    const created: { delete(): void }[] = [];
    const cutter = kernel.Manifold.cube([5, 60, 5], true);
    const parts = [body("low", RED, 0, { height: 10 }), body("high", BLUE, 0, { height: 10, elevation: 10 }), body("far", GREEN, 60)].map(partOf);
    const runs = new Map<number, string>();
    const divide = (round: typeof parts) => cutterInPartColors(kernel, cutter, [cutter.boundingBox()], round, partSolids(kernel, widenedCutterMesh, created as never), runs, created as never);
    expect(divide([parts[0], parts[2]])).toBeNull();
    const divided = divide(parts)!;
    expect(divided.volume()).toBeCloseTo(1500, 3);
    expect([...runs.values()].sort()).toEqual([BLUE, RED]);
    free([...created, cutter]);
  });

  it("parts share ground where faces of two colours lie on each other, not beside each other or back to back", () => {
    const sharing = (...shapes: WorkplaneShape[]) => partsSharingGround(shapes.map(partOf));
    expect(sharing(label(), plate())).toEqual([[], [0]]);
    expect(sharing(plate(), label())).toEqual([[], [0]]);
    // One colour, in capitals or not.
    expect(sharing({ ...label(), color: RED.toUpperCase() }, plate())).toEqual([[], []]);
    // On top of each other, and apart.
    expect(sharing(body("low", RED, 0, { width: 10, depth: 10 }), body("high", BLUE, 0, { elevation: 20 }))).toEqual([[], []]);
    expect(sharing(body("one", RED, 0), body("two", BLUE, 40))).toEqual([[], []]);
    // Beside each other their tops meet along an edge only.
    expect(sharing(body("one", RED, 0), body("two", BLUE, 20))).toEqual([[], []]);
    // Turned so that the way the faces look is just halfway between two steps, a small label's is rounded to the other one.
    const turned = uncutGroup([body("label", BLUE, 5, { z: 0, elevation: 4, width: 2, depth: 2, height: 2 }), body("plate", RED, 0, { width: 40, depth: 40, height: 6 })], { x: 100, z: 100, rotation: 126, rotationX: 87, rotationZ: 23 });
    expect(sharing(...restoreGroupedChildren(turned))).toEqual([[], [0]]);
  });
});
