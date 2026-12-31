import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { historyStepSizes } from "@/lib/historyStepSizes";
import { mcpShadePhotosReport, shadePhotosFromRequest, vasePhotoSizeAsked } from "@/lib/lithophane/mcp";
import { photoFromPixels, type LithophanePhoto } from "@/lib/lithophane/photo";
import { normalizeShadePhotos, SHADE_DEFAULTS, SHADE_LIMITS, SHADE_MAX_PHOTOS, shadeField, shadePhotosBlocker, shadePhotosFitted, shadePhotosKey, shadePlaces, type ShadeNumberKey, type ShadePhotos } from "@/lib/lithophane/shade";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { floorLayout, vaseChecks } from "@/lib/vase/vase-geometry.mjs";
import { buildVaseBody } from "@/lib/vaseBody";
import { vaseExactBlocker } from "@/lib/vaseExact";
import { normalizeVaseSettings, vaseSettingsEqual, vaseSettingsInFrame, type VaseSettings } from "@/lib/vaseSettings";
import { fittedVaseMesh, vaseShadeLight, vaseShapePatch } from "@/lib/vaseShape";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Photos in the wall of a lampshade (Discussion #2976): where they lie on every form of shade, how thick the wall gets
 * for them, that the body stays closed, and the way through saving, the history and the AI bridge.
 */

/** A grey picture drawn point by point: 0 black, 1 white, (u, v) from the top left. */
function drawn(width: number, height: number, look: (u: number, v: number) => number): LithophanePhoto {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) rgba.set([1, 1, 1].map(() => Math.round(255 * look((x + 0.5) / width, (y + 0.5) / height))).concat(255), (y * width + x) * 4);
  }
  return photoFromPixels(rgba, width, height)!;
}
const ramp = drawn(80, 60, (u) => u), white = drawn(20, 20, () => 1), black = drawn(20, 20, () => 0);
const plain = { autoLevels: false, sharpness: 0 };

const FORMS = ["schirmKegel", "schirmGlocke", "schirmKuppel", "schirmLaterne", "schirmTrommel", "zylinder"];
/** A lampshade in draft detail, so building many is quick. */
const shade = (photos: Record<string, unknown> | null, vase: Partial<VaseSettings> = {}) =>
  normalizeVaseSettings({ purpose: "lampe", body: "hohl", wall: 1.2, lamp: "stehend", lampSpokes: 3, diameter: 180, height: 160, profile: "schirmTrommel", quality: "entwurf", vaseV2: true, ...vase, photoWall: photos } as never);
const fieldOf = (vase: VaseSettings) => shadeField(floorLayout(vase))!;

/** Every edge once each way, no triangle twice at a point: a body a slicer takes. */
function check({ vertices, indices }: { vertices: Float64Array; indices: Uint32Array }) {
  const count = vertices.length / 3, edges = new Map<number, number>();
  let volume = 0, flat = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const corners = [indices[t], indices[t + 1], indices[t + 2]];
    if (new Set(corners).size < 3) flat += 1;
    corners.forEach((a, k) => {
      const b = corners[(k + 1) % 3], key = Math.min(a, b) * count + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
    });
    const [p, q, r] = corners.map((v) => [vertices[v * 3], vertices[v * 3 + 1], vertices[v * 3 + 2]]);
    volume += (p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }
  return { open: [...edges.values()].filter((n) => n !== 0).length, flat, volume };
}

describe("the settings of a lampshade's photos", () => {
  it("bring every number into its limits and take the default for what is none", () => {
    for (const key of Object.keys(SHADE_LIMITS) as ShadeNumberKey[]) {
      const [min, max] = SHADE_LIMITS[key];
      expect(normalizeShadePhotos({ thinnest: 0.4, [key]: -1e9 })![key], key).toBe(min);
      expect(normalizeShadePhotos({ [key]: 1e9 })![key], key).toBe(max);
      for (const none of [null, "", "wide", NaN, true, [3]]) expect(normalizeShadePhotos({ [key]: none })![key], `${key} ${String(none)}`).toBe(SHADE_DEFAULTS[key]);
    }
    for (const none of [null, undefined, "photos", 3, []]) expect(normalizeShadePhotos(none)).toBeNull();
    // The sample picture stands in for a photo that is not there yet, and no more photos are kept than there may be.
    expect(normalizeShadePhotos({})!.photos).toHaveLength(1);
    expect(normalizeShadePhotos({ photos: Array.from({ length: 20 }, () => ({ photo: ramp })) })!.photos).toHaveLength(SHADE_MAX_PHOTOS);
    expect(normalizeShadePhotos({ thinnest: 3, thickest: 1 })!.thickest).toBeCloseTo(3.2, 9);
  });

  it("are part of what makes a vase that vase, down to a point of a photo", () => {
    const vase = shade({ photos: [{ photo: ramp }] });
    expect(vaseSettingsEqual(vase, shade({ photos: [{ photo: { ...ramp } }] }))).toBe(true);
    expect(vaseSettingsEqual(vase, shade({ photos: [{ photo: drawn(80, 60, (u, v) => (u > 0.98 && v > 0.98 ? 0 : u)) }] }))).toBe(false);
    expect(vaseSettingsEqual(vase, shade({ photos: [{ photo: ramp, zoom: 120 }] }))).toBe(false);
    expect(vaseSettingsEqual(vase, shade(null))).toBe(false);
    expect(shadePhotosKey(vase.photoWall).length).toBeLessThan(400);
    // Lit or not is the view's: the body is the same one.
    expect(vaseSettingsEqual(vaseSettingsInFrame(vase, 180, 180, 160), vaseSettingsInFrame({ ...vase, photoWall: { ...vase.photoWall, glow: false } }, 180, 180, 160))).toBe(true);
  });
});

describe("where the photos lie on the shade", () => {
  /** The ways along the wall, left and right of the first photo's middle line, up to where the plain wall begins. */
  const reach = (vase: VaseSettings, z: number) => {
    const field = fieldOf(vase), { R } = floorLayout(vase).shape, step = 0.0005;
    const out = [-1, 1].map((side) => {
      let turn = 0;
      while (field.at(field.first + side * turn, z).wall > vase.wall + 1.8 - 0.05 && turn < 1.5) turn += step;
      return turn * R(z);
    });
    return out;
  };

  it("have the same width in millimetres at every height, on every form: nothing is squeezed", () => {
    for (const profile of FORMS) {
      // Black all over: the wall is at its thickest as far as the picture reaches.
      const vase = shade({ photos: [{ photo: black, ...plain }], count: 3, width: 60, height: 90, border: 0 }, { profile });
      const { low, high } = fieldOf(vase);
      // At 45 degrees from the wall up to the darkest spot: 1.8 mm on either side are the way there.
      for (const share of [0.15, 0.5, 0.85]) for (const side of reach(vase, low + (high - low) * share)) expect(side, `${profile} ${share}`).toBeCloseTo(30 - 1.8, 0);
      const { shape } = floorLayout(vase);
      let up = 0;
      for (let k = 0; k < 400; k += 1) {
        const z0 = low + ((high - low) * k) / 400, z1 = low + ((high - low) * (k + 1)) / 400;
        up += Math.hypot(z1 - z0, shape.R(z1) - shape.R(z0));
      }
      expect(up, profile).toBeCloseTo(90, 0);
    }
  });

  it("stand upright, and on their heads on a hanging shade, which is printed the other way up", () => {
    const sky = drawn(40, 40, (_, v) => (v < 0.5 ? 1 : 0));
    const at = (lamp: string, share: number) => {
      const field = fieldOf(shade({ photos: [{ photo: sky, ...plain }], border: 0 }, { lamp }));
      return field.at(field.first, field.low + (field.high - field.low) * share).wall;
    };
    expect(at("stehend", 0.75)).toBeCloseTo(0.8, 2);
    expect(at("stehend", 0.25)).toBeCloseTo(3, 2);
    expect(at("haengend", 0.75)).toBeCloseTo(3, 2);
    expect(at("haengend", 0.25)).toBeCloseTo(0.8, 2);
    // Seen from outside left stays left: the ramp gets brighter in the direction of growing angles, and turned over the other way.
    for (const [lamp, sign] of [["stehend", 1], ["haengend", -1]] as const) {
      const field = fieldOf(shade({ photos: [{ photo: ramp, ...plain }], border: 0, width: 80, height: 60 }, { lamp }));
      const z = (field.low + field.high) / 2;
      expect(field.at(field.first + 0.3 * sign, z).wall, lamp).toBeLessThan(field.at(field.first - 0.3 * sign, z).wall - 0.5);
    }
  });

  it("take turns in their places, the first one in front, or in the middle of a side of a shade with corners", () => {
    const field = fieldOf(shade({ photos: [{ photo: white, ...plain }, { photo: black, ...plain }], count: 4, border: 0 }));
    const z = (field.low + field.high) / 2;
    expect([0, 1, 2, 3].map((k) => Math.round(field.at(field.first + k * field.sector, z).wall))).toEqual([1, 3, 1, 3]);
    expect(field.first).toBeCloseTo(-Math.PI / 2, 9);
    const square = fieldOf(shade({ photos: [{ photo: white, ...plain }], count: 4 }, { section: "vieleck", polySides: 4 }));
    expect(Math.abs(Math.cos(2 * square.first))).toBeCloseTo(0, 6);
    expect(fieldOf(shade({ around: 40 })).first).toBeCloseTo(-Math.PI / 2 + (40 * Math.PI) / 180, 9);
  });

  it("share the whole way round with a plain strip between them and plain rims, cropped where the shade is narrow", () => {
    const vase = shade({ photos: [{ photo: black, ...plain }], layout: "around", count: 3, gap: 12, rim: 15, border: 0 }, { profile: "schirmKegel" });
    const field = fieldOf(vase), { R } = floorLayout(vase).shape;
    const z = (field.low + field.high) / 2;
    const [left, right] = reach(vase, z);
    expect(left).toBeCloseTo((2 * Math.PI * R(z)) / 6 - 6 - 1.8, 0);
    expect(right).toBeCloseTo(left, 1);
    expect(field.at(field.first + field.sector / 2, z).wall).toBeCloseTo(1.2, 6);
    for (const [height, wall] of [[4, 1.2], [156, 1.2]]) expect(field.at(field.first, height).wall, String(height)).toBeCloseTo(wall, 6);
  });

  it("get smaller where there is no room, in their proportions, and as large as fits when asked", () => {
    const vase = shade({ count: 8, width: 90, height: 110 });
    const places = shadePlaces(floorLayout(vase))!;
    expect(places.smaller).toBe(true);
    expect(places.width / places.height).toBeCloseTo(90 / 110, 6);
    expect(8 * places.width).toBeLessThan(Math.PI * 180);
    expect(shadePlaces(floorLayout(shade({ width: 40, height: 50 })))).toMatchObject({ smaller: false, width: 40, height: 50 });
    for (const profile of FORMS) {
      const layout = floorLayout(shade({ photos: [{ photo: ramp }] }, { profile }));
      const fitted = shadePhotosFitted(layout, normalizeShadePhotos({ photos: [{ photo: ramp }] })!, 1);
      const built = shadePlaces(floorLayout(shade({ ...fitted }, { profile })))!;
      expect(built.smaller, profile).toBe(false);
      expect(built.width / built.height, profile).toBeCloseTo(80 / 60, 1);
      // Nearly as large as it can be: half as large again would not fit.
      expect(shadePlaces(floorLayout(shade({ ...fitted, width: fitted.width * 1.2, height: fitted.height * 1.2 }, { profile })))!.smaller, profile).toBe(true);
    }
    // Nowhere to put them on a very small shade.
    expect(shadePlaces(floorLayout(shade({ rim: 100, layout: "around" }, { height: 60 })))).toBeNull();
  });

  it("move up and down the wall, staying off the socket's holder and the open edge", () => {
    const at = (position: number) => shadePlaces(floorLayout(shade({ width: 40, height: 50, position })))!;
    expect(at(-100).low).toBeLessThan(at(0).low - 30);
    expect(at(100).high).toBeGreaterThan(at(0).high + 30);
    const { foot, floor } = floorLayout(shade({}));
    expect(at(-100).low).toBeGreaterThanOrEqual(foot + floor + 2.9);
    expect(at(100).high).toBeLessThanOrEqual(160 - 2.9);
  });
});

describe("the wall of a shade with photos", () => {
  it("is as thin and as thick as the photo asks, and never changes steeper than 45 degrees outside it", () => {
    const field = fieldOf(shade({ photos: [{ photo: white, ...plain }], border: 2 })), z = (field.low + field.high) / 2;
    expect(field.at(field.first, z).wall).toBeCloseTo(0.8, 3);
    let before = NaN, steepest = 0;
    for (let up = 5; up < 155; up += 0.1) {
      const { wall } = field.at(field.first, up);
      expect(wall).toBeGreaterThanOrEqual(0.8 - 1e-6);
      expect(wall).toBeLessThanOrEqual(3 + 1e-6);
      if (!Number.isNaN(before)) steepest = Math.max(steepest, Math.abs(wall - before) / 0.1);
      before = wall;
    }
    expect(steepest).toBeLessThan(1.05);
  });

  it("is one closed body on every form, cross-section and lamp, with the relief on either side", () => {
    const cases: [string, Record<string, unknown>, Partial<VaseSettings>][] = [
      ...FORMS.flatMap((profile) => (["inside", "outside"] as const).map((side): [string, Record<string, unknown>, Partial<VaseSettings>] => [`${profile} ${side}`, { side }, { profile }])),
      ["all round", { layout: "around", count: 1, gap: 0, border: 0 }, {}],
      ["hanging", {}, { lamp: "haengend", profile: "schirmKegel" }],
      ["over a puck with a slot for the cable", {}, { lamp: "puck", lampNotch: 8 }],
      ["on a base", { side: "outside" }, { lamp: "sockel", profile: "schirmGlocke" }],
      ["on the wall", { count: 1 }, { lamp: "wand" }],
      ["with sides", { count: 4 }, { section: "vieleck", polySides: 4, polyRound: 0.2 }],
      ["with sides, turned", { count: 4 }, { section: "vieleck", polySides: 5, twist: 60 }],
      ["with waves", {}, { section: "welle", sectionWaves: 12 }],
      ["from round to six sides", {}, { section2: "vieleck", section2Sides: 6 }],
      ["round inside", { count: 4 }, { section: "vieleck", polySides: 6, innerShape: "rund" }],
      ["beside grooves", { count: 2 }, { effect: "rillen", ribCount: 40, ribDepth: 1 }],
      ["beside grooves, outside", { count: 2, side: "outside" }, { effect: "rillen", ribCount: 40, ribDepth: 1 }],
      ["beside cells", { count: 2 }, { effect: "voronoi" }],
      ["beside a relief", { count: 2, side: "outside" }, { effect: "wellen" }],
      ["with a round rim", {}, { rimEdge: "rund", baseEdge: "fase" }],
      ["the thickest there is", { thickest: 8, border: 20, detail: 0.15, count: 12 }, {}],
      ["a small one", { width: 10, height: 10 }, { diameter: 60, height: 60, lampSpokes: 0, lampSocket: "e14" }],
    ];
    for (const [name, photos, vase] of cases) {
      const settings = shade({ photos: [{ photo: ramp }, { photo: null }], ...photos }, vase);
      const body = buildVaseBody(settings), { open, flat, volume } = check(body);
      expect({ open, flat }, name).toEqual({ open: 0, flat: 0 });
      expect(volume, name).toBeGreaterThan(0);
      expect(body.light?.values.length, name).toBe(body.light!.width * body.light!.height);
    }
  }, 60_000);

  it("leaves the outside as it was with the relief inside, and never goes past it with the relief outside", () => {
    const farthest = (vase: VaseSettings, z: number) => {
      const { vertices } = buildVaseBody(vase);
      let most = 0;
      for (let i = 0; i < vertices.length; i += 3) if (Math.abs(vertices[i + 2] - z) < 6) most = Math.max(most, Math.hypot(vertices[i], vertices[i + 1]));
      return most;
    };
    const bare = farthest(shade(null), 80);
    expect(farthest(shade({ photos: [{ photo: black }] }), 80)).toBeCloseTo(bare, 2);
    expect(farthest(shade({ photos: [{ photo: black }], side: "outside", border: 5 }), 80)).toBeLessThan(bare + 0.01);
  });

  it("takes the shade's pattern away from the photos and leaves it beside them", () => {
    const field = fieldOf(shade({ count: 2, width: 60 }, { effect: "rillen" })), z = (field.low + field.high) / 2;
    expect(field.at(field.first, z).cover).toBe(1);
    expect(field.at(field.first + field.sector / 2, z).cover).toBe(0);
  });

  it("shows no photos where the shade can carry none, and builds the shade as it is without", () => {
    const bare = buildVaseBody(shade(null)).triangleCount;
    for (const [vase, reason] of [[{ lamp: "keine" }, "lamp"], [{ body: "voll", lamp: "sockel" }, "body"], [{ effect: "lowpoly" }, "facets"], [{ cutout: "waben" }, "cutout"]] as const) {
      const settings = shade({}, vase as never);
      expect(shadePhotosBlocker(settings), reason).toBe(reason);
      expect(buildVaseBody(settings).light, reason).toBeUndefined();
    }
    expect(shadePhotosBlocker(shade({}))).toBeNull();
    expect(buildVaseBody(shade({})).triangleCount).toBeGreaterThan(bare);
    expect(vaseExactBlocker(shade({}))).not.toBeNull();
  });

  it("counts with the thicker wall when it says how near the bulb comes", () => {
    const near = (photos: Record<string, unknown> | null) => {
      const layout = floorLayout(shade(photos, { lampBulb: "eigen", lampBulbDiameter: 145, lampBulbLength: 100 } as never)) as unknown as { notes: string[] };
      return Number(/bis auf ([\d,]+) mm/.exec(layout.notes.join(" "))?.[1].replace(",", "."));
    };
    expect(near(null) - near({ thickest: 6 })).toBeCloseTo(4.8, 0);
    expect(vaseChecks(shade({}))).toEqual(vaseChecks(shade(null)));
  });

  it("keeps the shade as wide as it is set, and says how far apart its points really are", () => {
    const asked = { photos: [{ photo: ramp }], count: 3, width: 100, height: 120 };
    for (const side of ["inside", "outside"]) {
      const { width, depth } = vaseShapePatch({ width: 180, depth: 180, height: 160 }, shade({ ...asked, side }, { profile: "schirmKegel" }));
      expect([width, depth], side).toEqual([180, 180]);
    }
    const pitch = (quality: string, detail: number) => shadePlaces(floorLayout(shade({ ...asked, detail }, { quality } as never)))!.pitch;
    expect(pitch("fein", 1)).toBe(1);
    expect(pitch("standard", 0.4)).toBeGreaterThan(0.5);
    expect(pitch("standard", 0.4)).toBeLessThan(0.7);
    expect(pitch("fein", 0.4)).toBeLessThan(0.45);
  });

  it("stays quick at the largest size and the finest detail", () => {
    const vase = shade({ photos: [{ photo: ramp }], layout: "around", count: 1, detail: 0.15 }, { diameter: 400, height: 400, quality: "standard" });
    const started = performance.now();
    const { triangleCount } = buildVaseBody(vase);
    expect(triangleCount).toBeLessThan(1_500_000);
    // Seconds would be too long; a second here leaves room for a slow machine.
    expect(performance.now() - started).toBeLessThan(process.env.CI ? 8000 : 4000);
  }, 20_000);
});

describe("a shade with photos in the editor", () => {
  const lamp = (photos: Record<string, unknown> | null, fields: Partial<WorkplaneShape> = {}) => {
    const vase = shade(photos);
    return canonicalizeShape({ id: "lamp", kind: "vase", name: "Lamp", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, size: 180, width: 180, depth: 180, height: 160, ...vaseShapePatch({ width: 180, depth: 180, height: 160 }, vase), ...fields } as WorkplaneShape);
  };
  const frame = (shape: WorkplaneShape) => ({ id: shape.id, width: shape.width!, depth: shape.depth!, height: shape.height, vase: shape.vase });

  it("is lit in the view by the picture of its light, and not when that is switched off", () => {
    const shape = lamp({ photos: [{ photo: white, ...plain }] });
    const lit = vaseShadeLight(frame(shape))!;
    // In front, half way up: as bright as the thinnest spot is.
    const { width, height, values } = lit.light;
    expect(values[Math.round(height / 2) * width + Math.round(width * 0.75)]).toBeGreaterThan(250);
    // The holder of the socket lets hardly any light through.
    expect(values[0]).toBeLessThan(60);
    expect(vaseShadeLight(frame(lamp({ glow: false })))).toBeNull();
    expect(vaseShadeLight(frame(lamp(null)))).toBeNull();
    expect(fittedVaseMesh(frame(lamp({ count: 12, width: 200, height: 200 }))).photosSmaller).toBe(true);
  });

  it("comes back from a saved design with its photos, each stored once", async () => {
    const photos = [0, 1].map((k) => ({ photo: drawn(120, 90, (u, v) => (Math.sin(u * 37 + v * (91 + k)) + 1) / 2), brightness: 10 * k }));
    const steps = Array.from({ length: 6 }, (_, x) => [lamp({ photos, count: 4, side: "outside" }, { x })]);
    const bytes = await exportLylProject({
      projectId: "design-1", projectName: "Lamp", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: steps[5], history: steps.map((state) => editorHistoryEntry(state, [])), historyIndex: 5,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const files = unzipSync(bytes);
    expect(Object.keys(files).filter((path) => path.endsWith(".lylpicture"))).toHaveLength(2);
    expect(strFromU8(files["project.json"])).not.toContain(photos[0].photo.data.slice(0, 200));
    const { shapes } = await importLylProject(bytes);
    expect(vaseSettingsEqual(normalizeVaseSettings(shapes[0].vase), normalizeVaseSettings(steps[5][0].vase))).toBe(true);
    const { own } = historyStepSizes(steps.map((state) => editorHistoryEntry(state, [])));
    expect(Math.max(...own)).toBeLessThan(photos[0].photo.data.length);
  });

  it("takes photos from an assistant, says what is wrong and reports them by their size", async () => {
    const read = async () => ramp;
    const asked = await shadePhotosFromRequest({ photos: [{ photo: { file: btoa("a picture") }, turn: 90 }, { photo: null }], count: 4 }, null, read);
    expect(asked).toMatchObject({ count: 4, photos: [{ photo: ramp, turn: 90 }, { photo: null }] });
    // Only what is given changes; a photo named by its size stays the one it was.
    const later = await shadePhotosFromRequest({ photos: [{ photo: { width: 80, height: 60 }, brightness: 20 }] }, asked, read);
    expect(later).toMatchObject({ count: 4, photos: [{ photo: ramp, brightness: 20, turn: 0 }] });
    await expect(shadePhotosFromRequest(null, asked, read)).resolves.toBeNull();
    const wrong: [unknown, RegExp][] = [
      ["photos", /must be an object/],
      [{ photo: ramp }, /photo is not a setting/],
      [{ layout: "tiles" }, /layout must be one of frames, around/],
      [{ count: 13 }, /count must be a number from 1 to 12/],
      [{ count: 2.5 }, /whole number/],
      [{ thinnest: 2, thickest: 1.5 }, /thickest must be more than thinnest/],
      [{ photos: [] }, /1 to 8 photos/],
      [{ photos: [{ form: "lamp" }] }, /form is not a setting/],
      [{ photos: [{ zoom: 50 }] }, /zoom must be a number from 100 to 600/],
      [{ photos: [{ photo: { width: 9, height: 9 } }] }, /photo must be/],
    ];
    for (const [value, message] of wrong) await expect(shadePhotosFromRequest(value, null, read), JSON.stringify(value)).rejects.toThrow(message);
    expect([vasePhotoSizeAsked({ width: 40 }), vasePhotoSizeAsked('{"height":40}'), vasePhotoSizeAsked({ count: 2 }), vasePhotoSizeAsked(null)]).toEqual([true, true, false, false]);

    const summary = mcpShapeSummary(lamp({ photos: [{ photo: ramp }], width: 60, height: 50 })) as { settings: Record<string, string | number> };
    expect(summary.settings).toMatchObject({ vasePhotoWidth: 60, vasePhotoHeight: 50 });
    expect(String(summary.settings.vase)).toContain('"photo":{"width":80,"height":60}');
    expect(String(summary.settings.vase)).not.toContain(ramp.data);
    const back = await shadePhotosFromRequest(JSON.parse(String(summary.settings.vase)).photoWall, shade({ photos: [{ photo: ramp }], width: 60, height: 50 }).photoWall, read);
    expect(shadePhotosKey(back)).toBe(shadePhotosKey({ photos: [{ photo: ramp }], width: 60, height: 50 } as unknown as ShadePhotos));
    expect(mcpShadePhotosReport(shade({}, { cutout: "waben" }))).toEqual({ vasePhotosHidden: "cutout" });
  });
});
