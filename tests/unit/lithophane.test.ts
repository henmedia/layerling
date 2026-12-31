import manifoldModule from "manifold-3d";
import { strFromU8, unzipSync } from "fflate";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { patchWithResizeAnchor, resizeAnchorPointForFrame, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { groupedShape, groupOpensAsDrawn } from "@/lib/editorBooleans";
import { meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { lithophaneCompanion, lithophaneFitsFrame, lithophaneFrameFor, lithophaneSettingsPatch, lithophaneSizePatch, lithophaneStandFor, lithophaneStandSettingsPatch, lithophaneUpdatePatch, lithophaneWholePhotoPatch } from "@/lib/lithophane/edit";
import { createLithophaneGeometry, LITHOPHANE_GLOW_ATTRIBUTE } from "@/lib/lithophane/geometry";
import { lithophaneFromRequest, lithophaneStandFromRequest, mcpLithophaneReport } from "@/lib/lithophane/mcp";
import { lithophaneBody, lithophaneMesh, lithophaneTriangles } from "@/lib/lithophane/mesh";
import { base64Bytes, bytesToBase64, lithophanePhotoBytes, lithophanePhotoFit, lithophanePhotoKey, LITHOPHANE_PHOTO_SIZE, lithophaneSamplePhoto, normalizeLithophanePhoto, photoFromPixels, type LithophanePhoto } from "@/lib/lithophane/photo";
import {
  LITHOPHANE_DEFAULTS,
  LITHOPHANE_FORMS,
  LITHOPHANE_LIMITS,
  LITHOPHANE_MAX_CELLS,
  LITHOPHANE_MIN_RANGE,
  LITHOPHANE_NUMBER_KEYS,
  lithophaneBox,
  lithophaneLayout,
  lithophaneMirrored,
  lithophaneSettingsEqual,
  lithophaneShowsWholePhoto,
  lithophaneSlant,
  lithophaneStartCount,
  lithophaneStartSize,
  lithophaneTurned,
  normalizeLithophaneSettings,
  type LithophaneSettings,
} from "@/lib/lithophane/settings";
import { LITHOPHANE_STAND_BUILD, LITHOPHANE_STAND_FORMS, LITHOPHANE_STAND_LIGHTS, LITHOPHANE_STAND_LIMITS, lithophaneStandBox, lithophaneStandPlan, normalizeLithophaneStandSettings, type LithophaneStandNumberKey, type LithophaneStandSettings } from "@/lib/lithophane/stand";
import { lithophaneStandMesh } from "@/lib/lithophane/standMesh";
import { lithophaneCrop, lithophaneLight, lithophaneThickness, lithophaneThicknessFor, seen } from "@/lib/lithophane/thickness";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { historyStepSizes } from "@/lib/historyStepSizes";
import { localizedError } from "@/lib/userErrors";
import { MESSAGES_EN } from "@/lib/messages.en";
import { clipboardShape, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** A grey picture drawn point by point: 0 black, 1 white, (u, v) from the top left. */
function drawn(width: number, height: number, look: (u: number, v: number) => number): LithophanePhoto {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) rgba.set([1, 1, 1].map(() => Math.round(255 * look((x + 0.5) / width, (y + 0.5) / height))).concat(255), (y * width + x) * 4);
  }
  return photoFromPixels(rgba, width, height)!;
}
/** Black on the left, white on the right. */
const ramp = drawn(80, 60, (u) => u);
const tall = drawn(60, 90, (_, v) => v);
/** Settings that leave a photo's greys as they are. */
const plain = { autoLevels: false, sharpness: 0 } as const satisfies LithophaneSettings;

const lithophane = (settings: LithophaneSettings = {}, fields: Partial<WorkplaneShape> = {}) => {
  const box = fields.width || fields.height ? lithophaneBox({ width: fields.width, height: fields.height, lithophane: settings }) : lithophaneStartSize(settings);
  return canonicalizeShape({ id: "photo", kind: "lithophane", name: "Lithophane", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, size: Math.max(box.width, box.depth), ...box, lithophane: settings, ...fields } as WorkplaneShape);
};
const stand = (settings: LithophaneStandSettings = {}, fields: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ id: "stand", kind: "lithophaneStand", name: "Stand", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, size: 90, ...lithophaneStandBox({ width: 90, depth: 40, height: 18, lithophaneStand: settings }), lithophaneStand: settings, ...fields } as WorkplaneShape);

type Mesh = { positions: ArrayLike<number>; indices: ArrayLike<number> };
/** Every edge has to be there once each way, no triangle without an area, and the inside inside: that is a body a slicer takes. */
function check({ positions, indices }: Mesh) {
  const points = new Map<string, number>();
  const name = Int32Array.from({ length: positions.length / 3 }, (_, i) => {
    const key = `${Math.round(positions[i * 3] * 1e4)},${Math.round(positions[i * 3 + 1] * 1e4)},${Math.round(positions[i * 3 + 2] * 1e4)}`;
    if (!points.has(key)) points.set(key, points.size);
    return points.get(key)!;
  });
  const edges = new Map<number, number>();
  let volume = 0, flat = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 1) {
    min[i % 3] = Math.min(min[i % 3], positions[i]);
    max[i % 3] = Math.max(max[i % 3], positions[i]);
  }
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
    if (name[a] === name[b] || name[b] === name[c] || name[a] === name[c]) flat += 1;
    for (const [p, q] of [[name[a], name[b]], [name[b], name[c]], [name[c], name[a]]]) {
      const key = Math.min(p, q) * 4e6 + Math.max(p, q);
      edges.set(key, (edges.get(key) ?? 0) + (p < q ? 1 : -1));
    }
    const at = (i: number) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
    const [p, q, r] = [at(a), at(b), at(c)];
    volume += (p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }
  return { open: [...edges.values()].filter((n) => n !== 0).length, flat, volume, size: max.map((value, i) => value - min[i]), min, max };
}
const closed = { open: 0, flat: 0 };

describe("the photo of a lithophane", () => {
  it("keeps the grey values as text and gives them back", () => {
    const bytes = Uint8Array.from({ length: 12 }, (_, i) => i * 20);
    for (const count of [1, 2, 3, 12]) expect(base64Bytes(bytesToBase64(bytes.slice(0, count)), count)).toEqual(bytes.slice(0, count));
    const photo = photoFromPixels(Uint8ClampedArray.from([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 10, 10, 10, 0]), 2, 2)!;
    // Red, green and blue as bright as the eye sees them; see-through is the white of the page.
    expect([...lithophanePhotoBytes(photo)!]).toEqual([76, 150, 29, 255]);
    expect(normalizeLithophanePhoto({ ...photo })).toEqual(photo);
  });

  it("takes only a photo that is whole", () => {
    const { data } = ramp;
    for (const wrong of [null, "photo", {}, { width: 80, height: 60 }, { width: 80, height: 61, data }, { width: 80.5, height: 60, data }, { width: 1, height: 4800, data }, { width: 80, height: 60, data: data.slice(4) }, { width: 80, height: 60, data: `!${data.slice(1)}` }]) {
      expect(normalizeLithophanePhoto(wrong), JSON.stringify(wrong)?.slice(0, 60)).toBeNull();
    }
    expect(photoFromPixels(new Uint8Array(16), LITHOPHANE_PHOTO_SIZE + 1, 2)).toBeNull();
    expect(photoFromPixels(new Uint8Array(12), 2, 2)).toBeNull();
  });

  it("is made smaller to 1024 points with its proportions, never larger", () => {
    expect(lithophanePhotoFit(4000, 3000)).toEqual({ width: 1024, height: 768 });
    expect(lithophanePhotoFit(640, 480)).toEqual({ width: 640, height: 480 });
    expect(lithophanePhotoFit(9000, 3)).toEqual({ width: 1024, height: 2 });
  });

  it("is read once from a design that holds it as it was saved, also when there are many", () => {
    const saved = Array.from({ length: 12 }, (_, k) => ({ ...drawn(40, 30, (u) => (u + k / 12) % 1) }));
    const first = saved.map((photo) => normalizeLithophanePhoto(photo));
    // The very same objects come out again, not new ones made out of the text each time.
    saved.forEach((photo, k) => expect(normalizeLithophanePhoto(photo)).toBe(first[k]));
  });

  it("has a name that changes with a single point", () => {
    const other = drawn(80, 60, (u, v) => (u < 0.0125 && v < 0.017 ? 1 : u));
    expect(lithophanePhotoKey(other)).not.toBe(lithophanePhotoKey(ramp));
    expect(lithophanePhotoKey({ ...ramp })).toBe(lithophanePhotoKey(ramp));
    expect(lithophaneSettingsEqual({ photo: ramp }, { photo: { ...ramp } })).toBe(true);
    expect(lithophaneSettingsEqual({ photo: ramp }, { photo: other })).toBe(false);
  });

  it("has a sample picture with the whole range of greys", () => {
    const { width, height, bytes } = lithophaneSamplePhoto();
    expect(bytes).toHaveLength(width * height);
    const greys = new Set(bytes);
    expect(Math.min(...greys)).toBeLessThan(25);
    expect(Math.max(...greys)).toBe(255);
    expect(greys.size).toBeGreaterThan(200);
  });
});

describe("the settings of a lithophane", () => {
  it("brings every number into its limits and takes the default for what is none", () => {
    for (const key of LITHOPHANE_NUMBER_KEYS) {
      const [min, max] = LITHOPHANE_LIMITS[key];
      // The thickest spot and the border give way to the thinnest one, which stays small here.
      expect(normalizeLithophaneSettings({ thinnest: 0.4, [key]: -1e9 })[key], key).toBe(min);
      expect(normalizeLithophaneSettings({ [key]: 1e9 })[key], key).toBe(max);
      for (const none of [null, "", " ", "wide", NaN, true, [3], {}]) expect(normalizeLithophaneSettings({ [key]: none } as never)[key], `${key} ${String(none)}`).toBe(LITHOPHANE_DEFAULTS[key]);
    }
    expect(normalizeLithophaneSettings({ form: "ball", fit: 3, tone: "", relief: null, glow: "yes" } as never)).toEqual(LITHOPHANE_DEFAULTS);
    expect(normalizeLithophaneSettings(undefined)).toEqual(LITHOPHANE_DEFAULTS);
    expect(normalizeLithophaneSettings({ count: 2.6 }).count).toBe(3);
  });

  it("takes any turn to a quarter turn", () => {
    expect([-90, 0, 44, 46, 180, 360, 450].map((turn) => normalizeLithophaneSettings({ turn }).turn)).toEqual([270, 0, 0, 90, 180, 0, 90]);
  });

  it("keeps the thickest spot above the thinnest, and no border below it", () => {
    const settings = normalizeLithophaneSettings({ thinnest: 3, thickest: 1, borderThickness: 1 });
    expect(settings.thickest).toBeCloseTo(3 + LITHOPHANE_MIN_RANGE, 9);
    expect(settings.borderThickness).toBe(3);
  });

  it("follows from front to back what the form and the thickness ask, whatever box it is given", () => {
    expect(lithophane({}, { width: 100, height: 60, depth: 44 })).toMatchObject({ width: 100, height: 60, depth: 3 });
    expect(lithophane({ borderThickness: 6 }, { width: 100, height: 60 })).toMatchObject({ depth: 6 });
    expect(lithophane({ borderThickness: 6, border: 0 }, { width: 100, height: 60 })).toMatchObject({ depth: 3 });
    expect(lithophane({ form: "lamp" }, { width: 90, height: 60, depth: 3 })).toMatchObject({ width: 90, depth: 90 });
    // Half a circle of 100 mm: as deep as its radius. Bent further, the box is the whole circle's width.
    expect(lithophane({ form: "curved", angle: 180 }, { width: 100, height: 60 }).depth).toBeCloseTo(50, 6);
    expect(lithophaneLayout({ width: 100, height: 60, lithophane: { form: "curved", angle: 300 } }).radius).toBeCloseTo(50, 9);
  });

  it("stays a body at the smallest and the largest size", () => {
    for (const form of LITHOPHANE_FORMS) {
      for (const size of [0, 1, 10, 1000, 5000]) {
        const { width, height, depth, pictureWidth, pictureHeight, columns, rows, panels } = lithophaneLayout({ width: size, height: size, lithophane: { form, border: 40, seam: 40, count: 8 } });
        for (const measure of [width, height, depth, pictureWidth, pictureHeight]) expect(measure, `${form} ${size}`).toBeGreaterThan(0);
        expect(Math.max(width, height), `${form} ${size}`).toBeLessThanOrEqual(1000);
        expect(columns * panels * rows, `${form} ${size}`).toBeLessThan(LITHOPHANE_MAX_CELLS * 1.05);
      }
    }
    // A picture of one metre at the finest detail would be 44 million points: they stand further apart, and it says so.
    expect(lithophaneLayout({ width: 1000, height: 1000, lithophane: { detail: 0.15 } })).toMatchObject({ coarser: true });
    expect(lithophaneLayout({ width: 120, height: 90 }).coarser).toBe(false);
  });
});

describe("from grey to thickness", () => {
  const settings = normalizeLithophaneSettings({});

  it("makes white the thinnest spot and black the thickest, and a negative the other way round", () => {
    const { values, across } = lithophaneThickness(lithophane({ photo: ramp, border: 0, ...plain }));
    const row = values.slice(across * 10, across * 11);
    expect(row[0]).toBeCloseTo(3, 1);
    expect(row[across - 1]).toBeCloseTo(0.8, 1);
    for (let i = 1; i < across; i += 1) expect(row[i]).toBeLessThanOrEqual(row[i - 1] + 1e-6);
    const negative = lithophaneThickness(lithophane({ photo: ramp, border: 0, invert: true, ...plain })).values;
    expect(negative[across * 10]).toBeCloseTo(0.8, 1);
    expect(negative[across * 11 - 1]).toBeCloseTo(3, 1);
  });

  it("chooses the thickness so that the lit middle grey looks half as bright, which evenly spaced ones do not", () => {
    const look = (thickness: number) => seen(lithophaneLight(thickness, settings));
    const bright = look(settings.thinnest), dark = look(settings.thickest);
    expect(bright).toBeCloseTo(1, 6);
    for (const tone of [0, 0.25, 0.5, 0.75, 1]) {
      expect(look(lithophaneThicknessFor(tone, settings)), String(tone)).toBeCloseTo(dark + (bright - dark) * tone, 3);
    }
    const even = lithophaneThicknessFor(0.5, { ...settings, tone: "even" });
    expect(even).toBeCloseTo(1.9, 9);
    expect(look(even)).toBeLessThan(dark + (bright - dark) * 0.45);
  });

  it("uses the whole range for a pale photo, unless that is switched off", () => {
    const pale = drawn(80, 60, (u) => 0.3 + 0.35 * u);
    const span = (change: LithophaneSettings) => {
      const { values } = lithophaneThickness(lithophane({ photo: pale, border: 0, sharpness: 0, ...change }));
      return values.reduce((a, b) => Math.max(a, b)) - values.reduce((a, b) => Math.min(a, b));
    };
    expect(span({})).toBeGreaterThan(2.1);
    expect(span({ autoLevels: false })).toBeLessThan(1.1);
  });

  it("gets thinner with more brightness and spreads with more contrast", () => {
    const middle = (change: LithophaneSettings, share: number) => {
      const { values, across } = lithophaneThickness(lithophane({ photo: ramp, border: 0, ...plain, ...change }));
      return values[across * 10 + Math.round(across * share)];
    };
    expect(middle({ brightness: 40 }, 0.5)).toBeLessThan(middle({}, 0.5) - 0.1);
    expect(middle({ brightness: -40 }, 0.5)).toBeGreaterThan(middle({}, 0.5) + 0.1);
    expect(middle({ contrast: 60 }, 0.25)).toBeGreaterThan(middle({}, 0.25) + 0.1);
    expect(middle({ contrast: 60 }, 0.75)).toBeLessThan(middle({}, 0.75) - 0.05);
  });

  it("never leaves the range between the thinnest and the thickest spot, sharpened neither", () => {
    const edge = drawn(80, 60, (u) => (u < 0.5 ? 0 : 1));
    const { values } = lithophaneThickness(lithophane({ photo: edge, border: 0, sharpness: 100, contrast: 100, brightness: 20 }));
    expect(values.reduce((a, b) => Math.min(a, b))).toBeGreaterThanOrEqual(0.8 - 1e-6);
    expect(values.reduce((a, b) => Math.max(a, b))).toBeLessThanOrEqual(3 + 1e-6);
  });

  it("shows the part of the photo asked for", () => {
    const layout = (change: LithophaneSettings, width = 100, height = 100) => lithophaneLayout({ width, height, lithophane: { photo: ramp, border: 0, ...change } });
    // A square out of 80 x 60 points: 60 x 60 of them, from the middle or from either side.
    expect(lithophaneCrop(layout({}), ramp)).toMatchObject({ width: 60, height: 60 });
    const left = lithophaneThickness(lithophane({ photo: ramp, border: 0, ...plain, shiftX: -100 }, { width: 100, height: 100 }));
    const right = lithophaneThickness(lithophane({ photo: ramp, border: 0, ...plain, shiftX: 100 }, { width: 100, height: 100 }));
    expect(left.values[0]).toBeGreaterThan(right.values[0] + 0.3);
    expect(lithophaneCrop(layout({ zoom: 200 }), ramp).width).toBeCloseTo(30, 6);
    // Shown whole, the photo keeps its proportions inside the area.
    const whole = lithophaneCrop(layout({ fit: "whole" }), ramp);
    expect(whole).toMatchObject({ width: 80, height: 60 });
    expect(whole.shownHeight / whole.shownWidth).toBeCloseTo(0.75, 9);
  });

  it("turns and mirrors what is seen, the part of the photo with it", () => {
    const corners = (change: LithophaneSettings) => {
      const { values, across, up } = lithophaneThickness(lithophane({ photo: drawn(60, 60, (u, v) => (u < 0.5 ? (v < 0.5 ? 0 : 0.35) : v < 0.5 ? 0.65 : 1)), border: 0, ...plain, ...change }, { width: 60, height: 60 }));
      const at = (x: number, y: number) => values[Math.round((up - 1) * (1 - y)) * across + Math.round((across - 1) * x)];
      const tones = [at(0.1, 0.1), at(0.9, 0.1), at(0.9, 0.9), at(0.1, 0.9)];
      return tones.map((t) => [...tones].sort((a, b) => b - a).indexOf(t)).join("");
    };
    // From the top left clockwise, 0 the darkest.
    expect(corners({})).toBe("0231");
    expect(corners({ turn: 90 })).toBe("1023");
    expect(corners({ mirror: true })).toBe("2013");
    // A turn of the mirrored picture is a quarter clockwise as it is seen, too.
    expect(corners({ mirror: true, ...lithophaneTurned(normalizeLithophaneSettings({ mirror: true })) })).toBe("3201");
    expect(lithophaneTurned(normalizeLithophaneSettings({ shiftX: 30, shiftY: -10 }))).toEqual({ turn: 90, shiftX: 10, shiftY: 30 });
    expect(lithophaneMirrored(normalizeLithophaneSettings({ shiftX: 30, shiftY: -10 }))).toEqual({ mirror: true, shiftX: -30 });
  });
});

describe("the body of a lithophane", () => {
  const variants: LithophaneSettings[] = [
    { form: "flat" },
    { form: "flat", border: 0 },
    { form: "flat", relief: "back", borderThickness: 6 },
    { form: "flat", borderThickness: 0.8 },
    { form: "curved" },
    { form: "curved", angle: 320, relief: "back" },
    { form: "lamp" },
    { form: "lamp", border: 0, seam: 0, count: 1 },
    { form: "lamp", taper: 60, relief: "back" },
    { form: "lantern", count: 4, taper: 140 },
    { form: "lantern", corner: 100, border: 0 },
  ];

  it("is closed in every form and fills its box", () => {
    for (const settings of variants) {
      const shape = lithophane({ photo: ramp, detail: 1, ...settings });
      const { open, flat, volume, size, min } = check(lithophaneMesh(shape));
      const name = JSON.stringify(settings);
      expect({ open, flat }, name).toEqual(closed);
      expect(lithophaneTriangles(lithophaneLayout(shape)), name).toBe(lithophaneMesh(shape).indices.length / 3);
      expect(volume, name).toBeGreaterThan(0);
      // Without a border it is as wide as its thickest spot makes it, in a box for black all over.
      if (shape.lithophane!.border! > 0) expect(size[0], name).toBeCloseTo(shape.width!, 1);
      expect(size[0], name).toBeLessThan(shape.width! + 0.01);
      expect(size[0], name).toBeGreaterThan(shape.width! - 2 * 2.2);
      expect(size[1], name).toBeCloseTo(shape.height, 3);
      expect(min[1], name).toBeCloseTo(0, 6);
      expect(size[2], name).toBeLessThanOrEqual(shape.depth! + 0.01);
      expect(size[2], name).toBeGreaterThan(shape.depth! * 0.93);
    }
  });

  it("is closed at the smallest size with the widest borders, and with rows of its own for smooth slopes", () => {
    for (const form of LITHOPHANE_FORMS) {
      const shape = lithophane({ photo: ramp, form, border: 40, seam: 40, count: 8, borderThickness: 15 }, { width: 10, height: 10 });
      const { open, flat, volume } = check(lithophaneMesh(shape));
      expect({ open, flat }, form).toEqual(closed);
      expect(volume, form).toBeGreaterThan(0);
      const smooth = check(lithophaneBody(lithophaneThickness(lithophane({ photo: ramp, form, detail: 1 })), 2));
      expect({ open: smooth.open, flat: smooth.flat }, form).toEqual(closed);
    }
  });

  it("weighs what its thicknesses say, whichever side the relief is on", () => {
    const front = check(lithophaneMesh(lithophane({ photo: ramp, border: 0, detail: 0.5, ...plain }))), back = check(lithophaneMesh(lithophane({ photo: ramp, border: 0, detail: 0.5, relief: "back", ...plain })));
    const { values } = lithophaneThickness(lithophane({ photo: ramp, border: 0, detail: 0.5, ...plain }));
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    expect(front.volume / (120 * 90)).toBeCloseTo(mean, 1);
    expect(back.volume).toBeCloseTo(front.volume, 0);
  });

  it("lets the two ends of a round lamp meet without a step", () => {
    const shape = lithophane({ form: "lamp", photo: ramp, count: 1, seam: 0, border: 0, ...plain });
    const { positions } = lithophaneMesh(shape);
    // The way round at one height: no two neighbours in angle differ by more than the photo's own slope asks.
    const { values, across } = lithophaneThickness(shape);
    const row = values.slice(across * 5, across * 6);
    expect(Math.abs(row[0] - row[across - 1])).toBeLessThan(0.3);
    expect(positions.length).toBeGreaterThan(0);
  });

  it("has a photo's middle in front, whatever their number: on a lantern with four each has a side of its own", () => {
    // Black in the middle, white beside it: with the relief in front the black middle stands out furthest.
    const stripe = drawn(90, 90, (u) => (Math.abs(u - 0.5) < 0.05 ? 0 : 1));
    for (const [form, count] of [["lantern", 4], ["lamp", 1], ["lamp", 2], ["lamp", 3], ["lamp", 4]] as const) {
      const { positions } = lithophaneMesh(lithophane({ form, count, photo: stripe, detail: 0.5, border: 0, seam: 0, ...plain }, { width: 80, height: 40 }));
      let front = 0, beside = 0;
      for (let i = 0; i < positions.length; i += 3) {
        if (Math.abs(positions[i]) < 1) front = Math.max(front, positions[i + 2]);
        // As far to the side as a quarter of a picture, up to where a lantern's corners begin.
        const aside = Math.min(20, 80 / count);
        if (Math.abs(positions[i] - aside) < 0.6) beside = Math.max(beside, Math.hypot(form === "lamp" ? positions[i] : 0, positions[i + 2]));
      }
      expect(front, `${form} ${count}`).toBeCloseTo(40, 1);
      expect(beside, `${form} ${count}`).toBeLessThan(38.5);
    }
  });

  it("stays in its box when the photo is shown whole without a border", () => {
    for (const form of LITHOPHANE_FORMS) {
      const shape = lithophane({ form, photo: ramp, fit: "whole", border: 0, seam: 0, borderThickness: 8, detail: 1 }, { width: 80, height: 120 });
      const { size } = check(lithophaneMesh(shape));
      expect(size[0], form).toBeLessThan(shape.width! + 0.01);
      expect(size[2], form).toBeLessThan(shape.depth! + 0.01);
    }
  });

  it("never rises steeper than 45 degrees from the photo to its border, however narrow and thick that is", () => {
    const white = drawn(60, 60, (u, v) => (u < 0.02 && v < 0.02 ? 0 : 1));
    for (const [border, borderThickness] of [[3, 3], [1, 3], [3, 8], [3, 15], [0.5, 15]]) {
      const { values, across, up, layout } = lithophaneThickness(lithophane({ photo: white, border, borderThickness, detail: 0.25, ...plain }, { width: 80, height: 80 }));
      const step = layout.height / layout.rows, column = Math.round(across / 2);
      let steepest = 0;
      for (let j = 1; j < up; j += 1) steepest = Math.max(steepest, Math.abs(values[j * across + column] - values[(j - 1) * across + column]) / step);
      expect(steepest, `${border} ${borderThickness}`).toBeLessThan(1.02);
      expect(values[column], `${border} ${borderThickness}`).toBeCloseTo(borderThickness, 3);
      expect(values[across * Math.round(up / 2) + column]).toBeCloseTo(0.8, 2);
    }
  });

  it("lets the photos of a lamp run into each other without a step, shown whole as well", () => {
    for (const fit of ["fill", "whole"] as const) {
      // As wide as its share of the way round, so nothing but its two edges meet.
      const { values, across, up } = lithophaneThickness(lithophane({ form: "lamp", photo: ramp, fit, count: 2, seam: 0, border: 0, ...plain }, { width: 80, height: 130 }));
      const row = values.slice(across * Math.round(up / 2), across * (Math.round(up / 2) + 1));
      expect(Math.abs(row[0] - row[across - 2]), fit).toBeLessThan(0.15);
    }
  });

  it("carries the light of each spot for the view, brighter where it is thin", () => {
    const geometry = createLithophaneGeometry(lithophane({ photo: ramp, border: 0, detail: 1, ...plain }));
    const glow = geometry.getAttribute(LITHOPHANE_GLOW_ATTRIBUTE), position = geometry.getAttribute("position");
    let left = 0, right = 0;
    for (let i = 0; i < position.count; i += 1) {
      if (position.getX(i) < -50) left = Math.max(left, glow.getX(i));
      if (position.getX(i) > 50) right = Math.max(right, glow.getX(i));
    }
    expect(right).toBeGreaterThan(0.9);
    expect(left).toBeLessThan(0.35);
  });

  it("is what the export and the booleans get, turned and mirrored too", () => {
    const shape = lithophane({ photo: ramp, detail: 1 }, { rotationY: 90, mirrorX: true, x: 30, elevation: 5 });
    const mesh = meshForShape(shape);
    const { open, volume, min } = check({ positions: mesh.vertices.flat(), indices: mesh.faces.flat() });
    expect(open).toBe(0);
    expect(volume).toBeGreaterThan(0);
    expect(min[1]).toBeCloseTo(5, 4);
  });
});

describe("a change to a lithophane", () => {
  it("gives another photo the plate it needs, the longer side as long as before", () => {
    const shape = lithophane({ photo: ramp });
    expect(lithophaneShowsWholePhoto(shape)).toBe(true);
    const patch = lithophaneSettingsPatch(shape, { photo: tall });
    expect(patch.height).toBeCloseTo(120, 6);
    expect(patch.width).toBeCloseTo(114 * (2 / 3) + 6, 6);
    const turned = lithophaneSettingsPatch(shape, { turn: 90 });
    expect(turned.width).toBeCloseTo(shape.height, 6);
    expect(turned.height).toBeCloseTo(shape.width!, 6);
  });

  it("keeps the whole photo while either side is pulled, and leaves a cropped one its size", () => {
    const shape = lithophane({ photo: ramp });
    const wider = { ...shape, ...lithophaneSizePatch(shape, { width: 200 }) } as WorkplaneShape;
    expect(wider.height).toBeCloseTo((194 * 60) / 80 + 6, 6);
    expect(lithophaneShowsWholePhoto(wider)).toBe(true);
    const cropped = lithophane({ photo: ramp }, { width: 100, height: 100 });
    expect(lithophaneSizePatch(cropped, { width: 150 })).toMatchObject({ width: 150, height: 100 });
    expect(lithophaneWholePhotoPatch(cropped)).toMatchObject({ width: 100, height: (94 * 60) / 80 + 6 });
    expect(lithophaneUpdatePatch(cropped, { zoom: 200 }, { height: 80 })).toMatchObject({ width: 100, height: 80, lithophane: expect.objectContaining({ zoom: 200 }) });
  });

  it("keeps its middle on the plate where it stands, also turned", () => {
    const shape = lithophane({ photo: ramp }, { x: 40, z: -20, elevation: 7, rotationY: 90 });
    const next = { ...shape, ...lithophaneSettingsPatch(shape, { form: "curved" }) } as WorkplaneShape;
    const box = meshAabb(next);
    expect((box.minZ + box.maxZ) / 2).toBeCloseTo(-20, 0);
    expect(box.minY).toBeCloseTo(7, 4);
  });

  it("becomes a lamp with room for a light, with a photo on each side of a lantern, and a plate again", () => {
    const plate = lithophane({ photo: ramp });
    const lamp = { ...plate, ...lithophaneSettingsPatch(plate, { form: "lamp" }) } as WorkplaneShape;
    expect(lamp).toMatchObject({ width: 80, depth: 80, lithophane: expect.objectContaining({ count: 2 }) });
    expect(lithophaneShowsWholePhoto(lamp)).toBe(true);
    expect(lithophaneSettingsPatch(lamp, { form: "lantern" }).lithophane).toMatchObject({ count: 4 });
    expect(lithophaneSettingsPatch(lamp, { form: "lantern", count: 2 }).lithophane).toMatchObject({ count: 2 });
    const back = lithophaneSettingsPatch(lamp, { form: "flat" });
    expect(back.width).toBeCloseTo(120, 6);
    expect(back.height).toBeCloseTo(plate.height, 6);
  });

  it("keeps the whole photo where that asks for more height than there can be: the lamp gets narrower", () => {
    const narrow = drawn(30, 100, (_, v) => v);
    const lamp = lithophane({ form: "lamp", count: 1, photo: narrow });
    const patch = lithophaneSizePatch(lamp, { width: 120 });
    const sized = { ...lamp, ...patch } as WorkplaneShape;
    expect(sized.height).toBe(1000);
    expect(sized.width).toBeLessThan(120);
    expect(lithophaneShowsWholePhoto(sized)).toBe(true);
    // Made that size by hand the photo is cut, and the panel says so.
    expect(lithophaneShowsWholePhoto(lithophane({ form: "lamp", count: 1, photo: narrow }, { width: 120, height: 1000 }))).toBe(false);
  });

  it("stays on the plate when it lies on it and gets thicker or wider", () => {
    const onPlate = (shape: WorkplaneShape) => ({ ...shape, elevation: (shape.elevation ?? 0) - meshAabb(shape).minY });
    const lying = onPlate(lithophane({ photo: ramp, detail: 1 }, { rotationX: -90 }));
    const thicker = { ...lying, ...lithophaneSettingsPatch(lying, { borderThickness: 6 }) } as WorkplaneShape;
    expect(thicker.depth).toBe(6);
    expect(meshAabb(thicker).minY).toBeCloseTo(0, 3);
    const lamp = onPlate(lithophane({ photo: ramp, form: "lamp", detail: 1 }, { rotationX: -90 }));
    expect(meshAabb({ ...lamp, ...lithophaneSizePatch(lamp, { width: 120 }) } as WorkplaneShape).minY).toBeCloseTo(0, 1);
  });

  it("does not slide away when its depth is pulled or typed, which its settings decide; a lamp gets wider", () => {
    const pull = (shape: WorkplaneShape, handle: string, by: number) => {
      const frame = selectionFrameForShapes([shape], [shape.id])!, signs = resizeSignsForHandle(handle);
      const from = frame.center.clone().addScaledVector(frame.zAxis, (signs.z * frame.depth) / 2).addScaledVector(frame.xAxis, (signs.x * frame.width) / 2);
      const transform = { startShape: shape, items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }], selectionFrame: frame, scaleStartPoint: from, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs) };
      const to = from.clone().addScaledVector(frame.zAxis, signs.z * by).addScaledVector(frame.xAxis, signs.x * by);
      return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform as never, to, handle, false, false, 0, 1000) } as WorkplaneShape);
    };
    const plates = [lithophane({ photo: ramp, detail: 1 }), lithophane({ photo: ramp, form: "curved", detail: 1 })];
    for (const plate of plates) {
      const name = plate.lithophane!.form!;
      const { width, depth, height } = plate;
      expect(pull(plate, "near-mid", 30), name).toMatchObject({ x: 0, z: 0, width, depth, height });
      const typed = canonicalizeShape({ ...plate, ...patchWithResizeAnchor(plate, { depth: 40 }, "depth", { shapeId: plate.id, handleKey: "near-mid", signs: { x: 0, z: 1 }, pressedY: null }) } as WorkplaneShape);
      expect(typed.z, name).toBeCloseTo(0, 3);
      expect(typed.depth, name).toBe(depth);
      expect(pull(plate, "right-mid", 30).width, name).toBeCloseTo(width! + 30, 3);
    }
    for (const round of [lithophane({ photo: ramp, form: "lamp", detail: 1 }), lithophane({ photo: ramp, form: "lantern", detail: 1 }), stand({ form: "round" }), stand({ form: "square" })]) {
      const pulled = pull(round, "near-mid", 30), name = `${round.kind} ${round.lithophane?.form ?? round.lithophaneStand?.form}`;
      expect(pulled.width, name).toBeCloseTo(round.width! + 30, 3);
      expect(pulled.depth, name).toBeCloseTo(round.width! + 30, 3);
      // The far side stays where it was.
      expect(pulled.z - pulled.depth! / 2, name).toBeCloseTo(-round.width! / 2, 3);
    }
    // Lying on its back the height handle pulls its thickness.
    const lying = lithophane({ photo: ramp, detail: 1 }, { rotationX: -90 });
    const frame = selectionFrameForShapes([lying], [lying.id], horizontalPlacementWorkplane())!;
    expect(resizeShapeAlongFrameNormal(lying, frame, 40, false)).toEqual({});
  });

  it("opens as it was, not as it was drawn, when its group was stretched", () => {
    const box = { id: "box", kind: "box", name: "Box", color: "#fff", x: 90, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20 } as WorkplaneShape;
    for (const part of [lithophane({ photo: ramp, detail: 1 }), stand()]) {
      const group = groupedShape([part, box])!;
      expect(groupOpensAsDrawn(group), part.kind).toBe(true);
      expect(groupOpensAsDrawn(canonicalizeShape({ ...group, height: group.height * 1.5 })), part.kind).toBe(false);
    }
  });

  it("is seen as a change by the history, down to a single point of the photo", () => {
    const shape = lithophane({ photo: ramp });
    expect(workplaneShapesEqual(shape, lithophane({ photo: { ...ramp } }))).toBe(true);
    expect(workplaneShapesEqual(shape, lithophane({ photo: drawn(80, 60, (u, v) => (u > 0.98 && v > 0.98 ? 0 : u)) }))).toBe(false);
    expect(workplaneShapesEqual(shape, lithophane({ photo: ramp, glow: false }))).toBe(false);
    expect(workplaneShapesEqual(stand({ grip: 6 }), stand({ grip: 7 }))).toBe(false);
  });
});

describe("what a lithophane is given beside it", () => {
  it("has a slot for the plate, or a groove for the lamp", () => {
    const bar = lithophaneStandFor(lithophane({ photo: ramp, borderThickness: 4 }))!;
    expect(bar.lithophaneStand).toMatchObject({ form: "bar", wall: 4 });
    expect(bar.width).toBe(90);
    for (const [form, base] of [["lamp", "round"], ["lantern", "square"]] as const) {
      const shape = lithophane({ photo: ramp, form });
      const made = lithophaneStandFor(shape)!;
      expect(made.lithophaneStand, form).toMatchObject({ form: base, wall: 3, light: "tealight" });
      const plan = lithophaneStandPlan(made as WorkplaneShape);
      if (plan.kind !== "base") throw new Error("a lamp needs a base");
      expect(plan.lamp, form).toBeCloseTo(shape.width!, 6);
      // The wall goes in with play on both sides.
      expect(plan.grooveOuter - plan.grooveInner, form).toBeCloseTo(3 + 2 * 0.3, 6);
      expect(plan.opening, form).toBe(40);
    }
    // One that is bent stands by itself.
    expect(lithophaneStandFor(lithophane({ photo: ramp, form: "curved" }))).toBeNull();
  });

  it("goes into the base's groove, a leaning wall and very round corners as well", () => {
    for (const settings of [{ form: "lamp" }, { form: "lamp", taper: 60 }, { form: "lamp", taper: 160 }, { form: "lantern", taper: 70 }, { form: "lantern", corner: 36 }, { form: "lantern", corner: 100 }, { form: "lantern", taper: 150, corner: 6 }] as const) {
      const lamp = lithophane({ photo: ramp, detail: 1, borderThickness: 3, ...settings }, { width: 80, height: 70 });
      const plan = lithophaneStandPlan(lithophaneStandFor(lamp)! as WorkplaneShape);
      if (plan.kind !== "base") throw new Error("a lamp needs a base");
      const { positions } = lithophaneMesh(lamp), grip = plan.height - plan.grooveFloor;
      /** How far outside an upright wall of the base a point lies. */
      const past = (half: number, x: number, z: number) => {
        if (!plan.square) return Math.hypot(x, z) - half;
        const corner = Math.max(0.2, plan.corner - (plan.outer - half)), dx = Math.max(0, Math.abs(x) - half + corner), dz = Math.max(0, Math.abs(z) - half + corner);
        return dx > 0 && dz > 0 ? Math.hypot(dx, dz) - corner : Math.max(Math.abs(x), Math.abs(z)) - half;
      };
      let outside = -Infinity, inside = Infinity;
      for (let i = 0; i < positions.length; i += 3) {
        if (positions[i + 1] > grip) continue;
        outside = Math.max(outside, past(plan.grooveOuter, positions[i], positions[i + 2]));
        inside = Math.min(inside, past(plan.grooveInner, positions[i], positions[i + 2]));
      }
      const name = JSON.stringify(settings);
      expect(outside, name).toBeLessThan(0);
      expect(inside, name).toBeGreaterThan(0);
    }
  });

  it("shares no room with its base, from the narrowest and thickest lamp to a steep one, or gets none", async () => {
    const kernel = await manifoldModule();
    kernel.setup();
    const solid = ({ positions, indices }: Mesh, up = 0) => {
      const mesh = new kernel.Mesh({ numProp: 3, vertProperties: Float32Array.from(positions), triVerts: Uint32Array.from(indices) });
      mesh.merge();
      return kernel.Manifold.ofMesh(mesh).translate([0, up, 0]);
    };
    let without = 0;
    for (const form of ["lamp", "lantern"] as const) {
      for (const [width, height, taper, borderThickness, corner] of [[10, 40, 100, 0.8, 6], [10, 90, 160, 15, 20], [25, 90, 40, 8, 100], [45, 40, 130, 15, 60], [80, 90, 130, 15, 20], [200, 90, 40, 15, 100], [200, 40, 160, 3, 6], [200, 10, 160, 15, 100], [25, 10, 160, 3, 6]]) {
        const lamp = lithophane({ photo: ramp, form, detail: 1.5, taper, borderThickness, corner }, { width, height });
        const name = `${form} ${width} x ${height}, taper ${taper}, border ${borderThickness}, corner ${corner}`;
        const made = lithophaneStandFor(lamp) as WorkplaneShape | null;
        if (!made) {
          expect(height, name).toBe(10);
          without += 1;
          continue;
        }
        const plan = lithophaneStandPlan(made);
        if (plan.kind !== "base") throw new Error("a lamp needs a base");
        const base = lithophaneStandMesh(made);
        const { open, flat } = check(base);
        expect({ open, flat }, name).toEqual(closed);
        expect(solid(lithophaneMesh(lamp), plan.grooveFloor + 0.01).intersect(solid(base)).volume(), name).toBeLessThan(0.05);
      }
    }
    expect(without).toBeGreaterThan(0);
  });

  it("gets a base without a pocket where a tea light finds no room", () => {
    const made = lithophaneStandFor(lithophane({ photo: ramp, form: "lamp" }, { width: 40, height: 60 }))!;
    expect(made.lithophaneStand).toMatchObject({ light: "none" });
  });

  it("fits the opening of the picture frame to the plate, without glass and backing in the light's way", () => {
    const shape = lithophane({ photo: ramp, border: 5, borderThickness: 7 });
    const frame = lithophaneFrameFor(shape)!;
    expect(frame.pictureFrame).toMatchObject({ artWidth: shape.width, artHeight: shape.height, overlap: 5, glass: "none", mat: false, turnButtons: "one" });
    const { artThickness, backerThickness } = frame.pictureFrame as { artThickness: number; backerThickness: number };
    expect(artThickness + backerThickness).toBeCloseTo(7, 6);
    expect(frame).toMatchObject(pictureFrameNaturalSize(frame.pictureFrame!));
    expect(lithophaneFitsFrame(lithophane({ photo: ramp, form: "lamp" }))).toBe(false);
    expect(lithophaneFitsFrame(lithophane({ photo: ramp }, { width: 12, height: 12 }))).toBe(false);
    // Thicker than a frame has room for behind its lip, and a border so wide that nothing would be left to see.
    expect(lithophaneFitsFrame(lithophane({ photo: ramp, borderThickness: 10 }))).toBe(true);
    expect(lithophaneFitsFrame(lithophane({ photo: ramp, borderThickness: 12 }))).toBe(false);
    expect(lithophaneFitsFrame(lithophane({ photo: ramp, border: 13 }, { width: 30, height: 30 }))).toBe(false);
  });

  it("is laid beside it where nothing else stands", () => {
    const shape = lithophane({ photo: ramp }, { x: 20, z: 5 });
    const frame = lithophaneCompanion(shape, "frame", [shape])!;
    expect(frame.x - frame.width! / 2).toBeCloseTo(20 + 60 + 10, 3);
    expect(frame.z).toBe(5);
    const placed = { ...frame, id: "frame", name: "Frame" } as WorkplaneShape;
    const bar = lithophaneCompanion(shape, "stand", [shape, placed])!;
    expect(bar.x - bar.width! / 2).toBeCloseTo(frame.x + frame.width! / 2 + 10, 1);
    // What stands behind or in front of it is in nobody's way.
    expect(lithophaneCompanion(shape, "stand", [shape, { ...placed, z: 400 }])!.x - bar.width! / 2).toBeCloseTo(90, 3);
  });
});

describe("the stand of a lithophane", () => {
  it("brings every number into its limits", () => {
    for (const key of Object.keys(LITHOPHANE_STAND_LIMITS) as LithophaneStandNumberKey[]) {
      const [min, max] = LITHOPHANE_STAND_LIMITS[key];
      expect(normalizeLithophaneStandSettings({ [key]: -1e9 })[key], key).toBe(min);
      expect(normalizeLithophaneStandSettings({ [key]: 1e9 })[key], key).toBe(max);
      expect(normalizeLithophaneStandSettings({ [key]: "" } as never)[key], key).toBe(normalizeLithophaneStandSettings()[key]);
    }
  });

  it("is a closed body in every form, with every light, at the edges of its settings", () => {
    const sizes = [{}, { width: 200, depth: 60, height: 60 }, { width: 1, depth: 1, height: 1 }];
    for (const form of LITHOPHANE_STAND_FORMS) {
      for (const light of form === "bar" ? (["none"] as const) : LITHOPHANE_STAND_LIGHTS) {
        for (const extra of [{}, { lean: 0, play: 0, wall: 0.8, grip: 2, corner: 6 }, { lean: 25, play: 2, wall: 15, grip: 30, corner: 100 }]) {
          for (const size of sizes) {
            const shape = stand({ form, light, ...extra }, lithophaneStandBox({ width: 90, depth: 40, height: 18, ...size, lithophaneStand: { form, light, ...extra } }));
            const { open, flat, volume, size: measured } = check(lithophaneStandMesh(shape));
            const name = `${form} ${light} ${JSON.stringify(extra)} ${JSON.stringify(size)}`;
            expect({ open, flat }, name).toEqual(closed);
            expect(volume, name).toBeGreaterThan(0);
            [shape.width!, shape.height, shape.depth!].forEach((value, axis) => expect(measured[axis], name).toBeCloseTo(value, 1));
          }
        }
      }
    }
  });

  it("leans the plate back without cutting through its floor or its back", () => {
    for (const lean of [0, 8, 25]) {
      const plan = lithophaneStandPlan(stand({ lean, wall: 6, grip: 12 }, { height: 5, depth: 5 }));
      if (plan.kind !== "bar") throw new Error("a bar");
      const lowest = Math.min(...plan.section.filter(([, y]) => y > 0.01).map(([, y]) => y));
      expect(lowest, String(lean)).toBeGreaterThanOrEqual(LITHOPHANE_STAND_BUILD.floor - 0.01);
      const slot = plan.section.filter(([z]) => Math.abs(z) < plan.depth / 2 - 0.5);
      expect(slot.length, String(lean)).toBeGreaterThanOrEqual(4);
    }
  });

  it("keeps the lamp it fits when it gets more play, and grows for a socket", () => {
    const base = stand({ form: "round" }, { width: 85.4, depth: 85.4, height: 18 });
    const lampOf = (shape: WorkplaneShape) => (lithophaneStandPlan(shape) as { lamp: number }).lamp;
    const looser = { ...base, ...lithophaneStandSettingsPatch(base, { play: 0.5 }) } as WorkplaneShape;
    expect(lampOf(looser)).toBeCloseTo(lampOf(base), 6);
    const socket = { ...base, ...lithophaneStandSettingsPatch(base, { light: "e27" }) } as WorkplaneShape;
    expect(socket.height).toBe(36);
    expect(lithophaneStandPlan(socket)).toMatchObject({ opening: 41, openingFloor: 0, noRoom: false });
    expect(lithophaneStandPlan(stand({ form: "round", light: "e27" }, { width: 50, depth: 50 }))).toMatchObject({ opening: 0, noRoom: true });
  });
});

describe("a lithophane for an AI assistant", () => {
  const never = async () => {
    throw new Error("no file expected");
  };

  it("takes the settings by name and says what is wrong", async () => {
    await expect(lithophaneFromRequest({ form: "lamp", count: 3 }, undefined, never)).resolves.toEqual({ form: "lamp", count: 3 });
    await expect(lithophaneFromRequest(JSON.stringify({ photo: ramp }), undefined, never)).resolves.toEqual({ photo: ramp });
    // The number of photos the tool names for a new lantern; asked for, it is what is asked.
    expect([lithophaneStartCount("lantern"), lithophaneStartCount("lamp"), lithophaneStartCount(undefined)]).toEqual([4, 2, 2]);
    const wrong: [unknown, RegExp][] = [
      ["lamp", /must be an object/],
      [{ shape: "lamp" }, /shape is not a setting/],
      [{ form: "dome" }, /form must be one of flat, curved, lamp, lantern/],
      [{ thickest: 90 }, /thickest must be a number from 1 to 8/],
      [{ thinnest: 2, thickest: 1.5 }, /thickest must be more than thinnest/],
      [{ count: 1.5 }, /whole number/],
      [{ glow: 1 }, /true or false/],
      [{ turn: 45 }, /turn must be one of/],
      [{ photo: "cat.jpg" }, /photo/],
      [{ photo: { width: 80, height: 60 } }, /photo/],
      [{ photo: { file: "?" } }, /photo/],
    ];
    for (const [value, message] of wrong) await expect(lithophaneFromRequest(value, undefined, never), JSON.stringify(value)).rejects.toThrow(message);
  });

  it("gives a picture file to the reader and says so when it is none", async () => {
    const sent: File[] = [];
    const read = async (file: File) => (sent.push(file), ramp);
    await expect(lithophaneFromRequest({ photo: { file: `data:image/png;base64,${btoa("a picture")}` } }, undefined, read)).resolves.toEqual({ photo: ramp });
    expect(await sent[0].text()).toBe("a picture");
    await expect(lithophaneFromRequest({ photo: { file: btoa("text") } }, undefined, never)).rejects.toThrow(/could not be read/);
  });

  it("takes back what it reported and keeps the photo", async () => {
    const shape = lithophane({ photo: ramp, form: "lamp" });
    const report = mcpLithophaneReport(shape);
    expect(String(report.lithophane)).not.toContain(ramp.data);
    const back = await lithophaneFromRequest(report.lithophane, shape.lithophane, never);
    expect(lithophaneSettingsEqual({ ...shape.lithophane, ...back }, shape.lithophane)).toBe(true);
    expect(lithophaneStandFromRequest(mcpLithophaneReport(stand({ form: "round", light: "e14" })).lithophaneStand)).toMatchObject({ form: "round", light: "e14" });
    expect(() => lithophaneStandFromRequest({ light: "candle" })).toThrow(/light must be one of/);
  });
});

describe("a lithophane in a saved design", () => {
  // Uneven enough to be a photo's size as text, and unlike any other.
  const photo = drawn(120, 90, (u, v) => (Math.sin(u * 37 + v * 91) * Math.cos(v * 53 - u * 17) + 1) / 2);
  const save = (history: WorkplaneShape[][]) =>
    exportLylProject({
      projectId: "design-1", projectName: "Lamp", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: history[history.length - 1], history: history.map((state) => editorHistoryEntry(state, [])), historyIndex: history.length - 1,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });

  it("comes back with its photo and settings, the photo stored once for every step", async () => {
    const steps = Array.from({ length: 12 }, (_, x) => [lithophane({ photo, form: "lamp", count: 3, thinnest: 0.6 }, { x }), stand({ form: "round", light: "e14" }, { x: 90, width: 85.4, depth: 85.4, height: 36 })]);
    const bytes = await save(steps);
    const files = unzipSync(bytes);
    expect(Object.keys(files).filter((path) => path.endsWith(".lylpicture"))).toHaveLength(1);
    expect(strFromU8(files["project.json"])).not.toContain(photo.data.slice(0, 200));
    const { history } = await importLylProject(bytes);
    expect(history).toHaveLength(12);
    history.forEach((entry, step) => entry.shapes.forEach((shape, i) => expect(workplaneShapesEqual(canonicalizeShape(shape), steps[step][i]), `${step} ${i}`).toBe(true)));
  });

  it("opens with a damaged setting put right", async () => {
    const bytes = await save([[{ ...lithophane(), lithophane: { form: "ball", thinnest: -4, photo: { width: 9, height: 9, data: "" } } } as unknown as WorkplaneShape]]);
    const { shapes } = await importLylProject(bytes);
    const settings = normalizeLithophaneSettings(shapes[0].lithophane);
    expect(settings).toMatchObject({ form: "flat", thinnest: 0.4, photo: null });
  });

  it("takes room in the history for its photo once, not at every step", () => {
    const at = (x: number) => editorHistoryEntry([lithophane({ photo }, { x })], []);
    const { own, total } = historyStepSizes([at(0), at(1), at(2)]);
    expect(Math.max(...own)).toBeLessThan(photo.data.length);
    expect(total).toBeGreaterThan(photo.data.length * 2);
    expect(total).toBeLessThan(photo.data.length * 4);
  });
});

describe("the lithophane in the editor", () => {
  it("stands in the library with its stand and starts with the sample picture, ready to print", () => {
    const made = makeShapeFromAsset(toolbarShapeAssets.find(({ kind }) => kind === "lithophane")!);
    expect(made).toMatchObject({ kind: "lithophane", width: 120, depth: 3 });
    expect(lithophaneShowsWholePhoto(made)).toBe(true);
    expect(makeShapeFromAsset(toolbarShapeAssets.find(({ kind }) => kind === "lithophaneStand")!)).toMatchObject({ kind: "lithophaneStand", width: 90, height: 14 });
  });

  it("goes through the clipboard with its photo", () => {
    const plain = { locked: false, hidden: false };
    for (const shape of [lithophane({ photo: ramp, form: "lantern", count: 4 }, { ...plain, rotationY: 30 }), stand({ form: "round", light: "e14" }, plain)]) {
      expect(workplaneShapesEqual(clipboardShape(JSON.parse(JSON.stringify(shape)))!, shape), shape.kind).toBe(true);
    }
  });

  it("says in the reader's language what went wrong with the exact stand", () => {
    for (const raw of ["The exact lithophane stand does not match its mesh", "The exact lithophane stand is not valid"]) expect(localizedError(raw), raw).toBe(MESSAGES_EN["error.exactBodyInvalid"]);
    for (const raw of ["The lithophane stand came out as 2 solids", "The lithophane stand is not a valid solid"]) expect(localizedError(raw), raw).toBe(MESSAGES_EN["error.solidNotValid"]);
  });
});

describe("lithophane: extreme settings", () => {
  it("a wide leaning slot goes deeper instead of standing out of the bar's top", () => {
    for (const settings of [{ wall: 15, play: 0.3, grip: 3, lean: 25 }, { wall: 40, play: 2, grip: 2, lean: 25 }]) {
      const plan = lithophaneStandPlan({ height: 14, lithophaneStand: { form: "bar", ...settings } });
      if (plan.kind !== "bar") throw new Error("a bar was asked for");
      expect(Math.max(...plan.section.map(([, y]) => y))).toBeLessThanOrEqual(plan.height + 1e-3);
      check(lithophaneStandMesh({ height: 14, lithophaneStand: { form: "bar", ...settings } }));
    }
  });

  it("the wall of a very low, far slanting lamp stays off the middle", () => {
    for (const settings of [{ form: "lamp", taper: 40, thickest: 8, border: 0 }, { form: "lantern", taper: 40, borderThickness: 15, border: 3 }] as const) {
      const shape = lithophane(settings, { width: 80, height: 15 });
      const { radius, taper, thickness, height } = lithophaneLayout(shape);
      expect(radius * Math.min(1, taper) - thickness * lithophaneSlant(radius, taper, height, thickness)).toBeGreaterThan(1.9);
      check(lithophaneBody(lithophaneThickness(shape)));
    }
  });

  it("the bridge says so where a change would be quietly moved", async () => {
    const read = async () => { throw new Error("no file here"); };
    await expect(lithophaneFromRequest({ thinnest: 3 }, { thinnest: 0.8, thickest: 2.5 }, read)).rejects.toThrow("thickest must be more than thinnest");
    await expect(lithophaneFromRequest({ thinnest: 2.5, thickest: 4, borderThickness: 1 }, undefined, read)).rejects.toThrow("borderThickness");
  });
});
