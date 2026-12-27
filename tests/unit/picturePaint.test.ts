import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { brickNaturalSize, brickSettings } from "@/lib/brick";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { PAINT_MAX_OUTLINE_POINTS } from "@/lib/paint";
import { clearPaintedMeshCache, meshIsClosed, paintedBodyMesh, paintedWorldMesh } from "@/lib/paintMesh";
import { joinedRings, normalizePicturePaint, picturePaintSteps, picturePaintTargets, picturePassesThrough, pictureAreas, preparePicturePaint, withPicturePaint, PICTURE_PAINT_MAX_COLORS, PICTURE_PAINT_MIN_COLORS, type PicturePaintSettings } from "@/lib/picturePaint";
import type { RasterPixels } from "@/lib/rasterTrace";
import { referenceImageShape } from "@/lib/referenceImage";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Paint a picture onto bodies (Discussion #3096): the picture in a few flat colours, each colour's area traced, and a
 * lasso stroke per colour on every body it reaches, so a wall of bricks stays single bricks with the logo across them.
 */

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});
beforeEach(() => clearPaintedMeshCache());

type Color = [number, number, number, number?];
const WHITE: Color = [255, 255, 255];
const RED: Color = [220, 20, 20];
const BLUE: Color = [20, 40, 220];
const CLEAR: Color = [0, 0, 0, 0];

function picture(width: number, height: number, at: (x: number, y: number) => Color): RasterPixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) data.set([...at(x, y).slice(0, 3) as [number, number, number], at(x, y)[3] ?? 255], (y * width + x) * 4);
  return { width, height, data };
}

function image(pixels: RasterPixels, width: number, patch: Partial<WorkplaneShape> = {}) {
  const shape = referenceImageShape({ dataUrl: "data:image/png;base64,", mimeType: "image/png", pixelWidth: pixels.width, pixelHeight: pixels.height }, "Logo", "logo", width);
  return { ...shape, ...patch } as WorkplaneShape & { imagePlate: NonNullable<WorkplaneShape["imagePlate"]> };
}

function box(id: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, hole: false, ...patch } as WorkplaneShape;
}

const settings = (patch: Partial<PicturePaintSettings> = {}) => normalizePicturePaint(patch);

function paint(pixels: RasterPixels, plate: ReturnType<typeof image>, shapes: WorkplaneShape[], options: Partial<PicturePaintSettings> = {}) {
  const prepared = preparePicturePaint(kernel, plate, pictureAreas(pixels, settings(options), (plate.width! * plate.depth!) / (pixels.width * pixels.height)));
  try {
    const { targets, leftOut } = picturePaintTargets(prepared, shapes);
    return { leftOut, painted: targets.map((shape) => withPicturePaint(kernel, prepared, shape)!) };
  } finally {
    prepared.release();
  }
}

/** The painted area of a colour in the world, and the box it fills. */
function patchOf(shape: WorkplaneShape, matches: (color: string) => boolean) {
  const world = paintedWorldMesh(shape);
  const bounds = new THREE.Box3();
  let area = 0;
  world?.mesh.faces.forEach((face, index) => {
    if (!matches(world.faceColors[index])) return;
    const [a, b, c] = face.map((corner) => new THREE.Vector3(...world.mesh.vertices[corner]));
    area += new THREE.Triangle(a, b, c).getArea();
    [a, b, c].forEach((point) => bounds.expandByPoint(point));
  });
  return { area, bounds };
}
const isRed = (color: string) => parseInt(color.slice(1, 3), 16) > 180 && parseInt(color.slice(3, 5), 16) < 80;
const isBlue = (color: string) => parseInt(color.slice(5, 7), 16) > 180 && parseInt(color.slice(1, 3), 16) < 80;
const isWhite = (color: string) => parseInt(color.slice(1, 3), 16) > 230 && parseInt(color.slice(3, 5), 16) > 230;

describe("the picture in flat colours", () => {
  it("keeps the settings inside what the tool offers", () => {
    expect(normalizePicturePaint({})).toEqual({ colors: 4, background: false });
    expect(normalizePicturePaint({ colors: 0, background: true })).toEqual({ colors: 1, background: true });
    expect(normalizePicturePaint({ colors: 99 }).colors).toBe(16);
    expect(normalizePicturePaint({ colors: Number.NaN }).colors).toBe(4);
  });

  it("leaves the background out, but not the same colour inside the logo", () => {
    // A red badge on white with a white window in it.
    const badge = picture(60, 60, (x, y) => (x >= 25 && x < 35 && y >= 25 && y < 35 ? WHITE : x >= 10 && x < 50 && y >= 10 && y < 50 ? RED : WHITE));
    const areas = pictureAreas(badge, settings());
    expect(areas.palette).toHaveLength(2);
    expect(isRed(areas.palette[0])).toBe(true);
    expect(isWhite(areas.palette[1])).toBe(true);
    expect(areas.labels[0]).toBe(-1);
    expect(areas.labels[30 * 60 + 30]).toBe(1);
    // Asked for, the background is a colour like any other, and the largest one comes first.
    const whole = pictureAreas(badge, settings({ background: true }));
    expect(isWhite(whole.palette[0])).toBe(true);
    expect(whole.labels.every((label) => label >= 0)).toBe(true);
  });

  it("makes no colour of its own of a soft edge between two", () => {
    const soft = picture(80, 40, (x) => {
      const share = Math.min(1, Math.max(0, (x - 38) / 4));
      return [220 - 200 * share, 20 + 20 * share, 20 + 200 * share];
    });
    const areas = pictureAreas(soft, settings({ colors: 8, background: true }));
    expect(areas.palette).toHaveLength(2);
  });

  it("finds nothing in a clear or a one-coloured picture, and paints that one with its background", () => {
    expect(pictureAreas(picture(20, 20, () => CLEAR), settings()).palette).toEqual([]);
    expect(pictureAreas(picture(20, 20, () => RED), settings()).palette).toEqual([]);
    expect(pictureAreas(picture(20, 20, () => RED), settings({ background: true })).palette).toHaveLength(1);
    expect(pictureAreas(picture(1, 1, () => RED), settings({ background: true })).palette).toHaveLength(1);
  });

  it("drops specks no nozzle prints", () => {
    const specks = picture(100, 100, (x, y) => (x === 50 && y === 50 ? BLUE : x < 10 || x >= 90 ? CLEAR : RED));
    const areas = pictureAreas(specks, settings({ colors: 8 }), 0.01);
    expect(areas.palette).toHaveLength(1);
    expect(areas.labels[50 * 100 + 50]).toBe(0);
  });
});

describe("rings as one line", () => {
  it("keeps every ring and encloses nothing on the bridges", () => {
    const outer: Array<[number, number]> = [[0, 0], [10, 0], [10, 10], [0, 10]];
    const hole: Array<[number, number]> = [[3, 3], [3, 6], [6, 6], [6, 3]];
    const island: Array<[number, number]> = [[20, 0], [24, 0], [24, 4], [20, 4]];
    const line = joinedRings([outer, hole, island]);
    expect(line).toHaveLength(12 + 4);
    const section = new kernel.CrossSection([line], "NonZero");
    expect(section.area()).toBeCloseTo(100 - 9 + 16, 6);
    section.delete();
    expect(joinedRings([])).toEqual([]);
  });
});

describe("a picture on bodies", () => {
  // Left half red, right half blue.
  const halves = picture(160, 80, (x) => (x < 80 ? RED : BLUE));

  it("spreads over the bodies under it, each with its share, right way round", () => {
    const shapes = [box("left", { x: -10 }), box("right", { x: 10 })];
    const { painted } = paint(halves, image(halves, 40, { elevation: 30 }), shapes, { background: true });
    expect(painted.map((shape) => shape.id)).toEqual(["left", "right"]);
    const [left, right] = painted;
    expect(Math.abs(patchOf(left, isRed).area - 400)).toBeLessThan(2);
    expect(patchOf(left, isBlue).area).toBeLessThan(2);
    expect(Math.abs(patchOf(right, isBlue).area - 400)).toBeLessThan(2);
    // Only the top, seen from the picture's side.
    expect(patchOf(left, isRed).bounds.min.y).toBeCloseTo(20, 4);
    painted.forEach((shape) => {
      const mesh = paintedBodyMesh(shape)!;
      expect(mesh.cut).toBe(true);
      expect(mesh.skipped).toBe(0);
      expect(meshIsClosed(mesh.faces.flat())).toBe(true);
    });
  });

  it("paints the front of a wall from a standing picture, top up", () => {
    // Red above, blue below; the picture stands in front of the wall, its face towards +z.
    const stacked = picture(120, 120, (_, y) => (y < 60 ? RED : BLUE));
    const wall = box("wall");
    const { painted } = paint(stacked, image(stacked, 20, { rotationX: 90, z: 15, elevation: 10 }), [wall], { background: true });
    const red = patchOf(painted[0], isRed);
    expect(Math.abs(red.area - 200)).toBeLessThan(2);
    expect(red.bounds.min.y).toBeCloseTo(10, 0);
    expect(red.bounds.max.y).toBeCloseTo(20, 4);
    expect(red.bounds.min.z).toBeCloseTo(10, 4);
  });

  it("follows a mirrored and a turned picture, and lands right on a turned and mirrored body", () => {
    const body = box("body", { rotation: 30, mirrorX: true, width: 60, depth: 60 });
    const plain = patchOf(paint(halves, image(halves, 40, { elevation: 30 }), [body], { background: true }).painted[0], isRed);
    expect(Math.abs(plain.area - 400)).toBeLessThan(2);
    expect(plain.bounds.max.x).toBeCloseTo(0, 0);
    const mirrored = patchOf(paint(halves, image(halves, 40, { elevation: 30, mirrorX: true }), [body], { background: true }).painted[0], isRed);
    expect(mirrored.bounds.min.x).toBeCloseTo(0, 0);
    const turned = patchOf(paint(halves, image(halves, 40, { elevation: 30, rotation: 90 }), [body], { background: true }).painted[0], isRed);
    expect(turned.bounds.min.z).toBeCloseTo(0, 0);
    expect(turned.bounds.max.z).toBeCloseTo(20, 0);
  });

  it("leaves the bodies alone that stand behind others, beside the picture, or are locked", () => {
    const shapes = [
      box("top", { elevation: 20 }), box("below"), box("beside", { x: 100 }), box("hole", { hole: true, elevation: 45 }),
      box("hidden", { hidden: true, elevation: 45 }), box("locked", { x: 21, width: 10, locked: true }),
    ];
    const { painted, leftOut } = paint(halves, image(halves, 60, { elevation: 1 }), shapes, { background: true });
    expect(painted.map((shape) => shape.id)).toEqual(["top"]);
    expect(leftOut.map((shape) => shape.id)).toEqual(["locked"]);
  });

  it("stops before each colour, so the page can breathe on a large mesh, and ends as in one go", () => {
    const pixels = picture(40, 40, (x) => (x < 20 ? RED : BLUE));
    const prepared = preparePicturePaint(kernel, image(pixels, 30, { elevation: 40 }), pictureAreas(pixels, settings({ background: true })));
    try {
      const steps = picturePaintSteps(kernel, prepared, box("a"));
      let stops = 0;
      let step = steps.next();
      while (!step.done) {
        stops += 1;
        step = steps.next();
      }
      expect(stops).toBe(2);
      expect(step.value?.paint).toEqual(withPicturePaint(kernel, prepared, box("a"))?.paint);
    } finally {
      prepared.release();
    }
  });

  it("names what the picture passes through", () => {
    expect([box("a"), box("b", { hole: true }), box("c", { hidden: true }), box("d", { locked: true })].map(picturePassesThrough)).toEqual([false, true, true, false]);
  });

  it("keeps a hole in the logo open and leaves no gap between two colours", () => {
    const ring = picture(200, 200, (x, y) => {
      const reach = Math.hypot(x - 99.5, y - 99.5);
      return reach < 30 || reach > 90 ? CLEAR : x < 100 ? RED : BLUE;
    });
    const { painted } = paint(ring, image(ring, 20, { elevation: 30 }), [box("body")]);
    const all = patchOf(painted[0], (color) => color !== "#888888").area;
    expect(all).toBeCloseTo(Math.PI * (81 - 9), -1);
    expect(Math.abs(all - Math.PI * 72)).toBeLessThan(2);
    expect(Math.abs(patchOf(painted[0], isRed).area - Math.PI * 36)).toBeLessThan(2);
  });

  it("halves a colour whose outline has too many points for one stroke, and loses nothing", () => {
    // 12 x 12 dots: far more points than one lasso holds.
    const dots = picture(240, 240, (x, y) => (Math.hypot((x % 20) - 9.5, (y % 20) - 9.5) < 7 ? RED : CLEAR));
    const plate = box("plate", { width: 100, depth: 100, height: 3 });
    const { painted } = paint(dots, image(dots, 60, { elevation: 5 }), [plate]);
    const strokes = painted[0].paint!;
    expect(strokes.length).toBeGreaterThan(1);
    strokes.forEach((stroke) => expect(stroke.outline!.length).toBeLessThanOrEqual(PAINT_MAX_OUTLINE_POINTS));
    const expected = pictureAreas(dots, settings()).labels.filter((label) => label >= 0).length / 16;
    expect(Math.abs(patchOf(painted[0], isRed).area / expected - 1)).toBeLessThan(0.08);
  });

  it("goes across a wall of clamping bricks, each brick a closed body with its share", () => {
    const natural = brickNaturalSize({});
    const bricks = [0, 1, 2, 3].map((index) => ({
      ...box(`brick-${index}`), kind: "brick", ...brickSettings({}), width: natural.width, depth: natural.depth, height: natural.height, size: natural.width,
      x: (index % 2 ? 0.5 : -0.5) * natural.width, elevation: Math.floor(index / 2) * 9.6, color: "#c9302c",
    }) as WorkplaneShape);
    const logo = picture(200, 100, (x, y) => (Math.hypot(x - 100, (y - 50) * 1.4) < 48 ? BLUE : WHITE));
    const { painted } = paint(logo, image(logo, natural.width * 1.6, { rotationX: 90, z: 30, elevation: 9.6 }), bricks);
    expect(painted).toHaveLength(4);
    painted.forEach((brick) => {
      expect(patchOf(brick, isBlue).area).toBeGreaterThan(10);
      expect(patchOf(brick, isWhite).area).toBe(0);
      const mesh = paintedBodyMesh(brick)!;
      expect(mesh.cut).toBe(true);
      expect(meshIsClosed(mesh.faces.flat())).toBe(true);
    });
  });
});

describe("the AI interface", () => {
  it("offers the settings within the range the editor takes", async () => {
    // @ts-expect-error plain JS module of the MCP server
    const { tools } = await import("../../scripts/layerling-mcp-tools.mjs");
    const tool = (tools as Array<{ name: string; inputSchema: { properties: Record<string, { anyOf: Array<{ properties?: Record<string, Record<string, unknown>> }> }> } }>).find((entry) => entry.name === "layerling_reference_image")!;
    const { colors, background, ids } = tool.inputSchema.properties.paint.anyOf[0].properties!;
    expect(colors).toMatchObject({ type: "integer", minimum: PICTURE_PAINT_MIN_COLORS, maximum: PICTURE_PAINT_MAX_COLORS });
    expect(background).toMatchObject({ type: "boolean" });
    expect(ids).toMatchObject({ type: "array" });
  });
});
