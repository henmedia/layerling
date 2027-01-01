import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type { ManifoldToplevel } from "manifold-3d";
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { creatableShapeKinds, shapeSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { transformMesh } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { MESSAGES_EN } from "@/lib/messages.en";
import {
  parseTyreDesignation,
  RIM_KEYS,
  RIM_ONLY_KEYS,
  TYRE_KEYS,
  TYRE_ONLY_KEYS,
  WHEEL_CHOICES,
  WHEEL_DEFAULTS,
  WHEEL_KEYS,
  WHEEL_LIMITS,
  WHEEL_PRESETS,
  WHEEL_SCALE_CHOICES,
  WHEEL_SHARED_KEYS,
  isWheelCount,
  normalizeWheelNumber,
  normalizeWheelText,
  tyreDesignationKnown,
  wheelCompanionFields,
  wheelLargestScale,
  wheelMatchesPreset,
  wheelPresetDetails,
  wheelPresetFields,
  wheelSettings,
  wheelSizesFromDesignation,
  wheelStartFields,
  type WheelFields,
  type WheelKind,
  type WheelNumberKey,
} from "@/lib/modelWheel";
import { validateWheelMcpParams, wheelCompanion, wheelNotes, wheelSettingsPatch, wheelUpdatePatch } from "@/lib/modelWheelEdit";
import { wheelTriangles } from "@/lib/modelWheelGeometry";
import { rimPlan, TYRE_EXACT_MAX_BLOCKS, TYRE_EXACT_MAX_LETTERS, TYRE_MAX_BLOCKS, tyrePlan, wheelMiddleHeight, wheelNaturalSize, wheelOffsetChain } from "@/lib/modelWheelPlan";
import { wheelChainDistance, wheelChainPoints, wheelLine, wheelPoint, wheelSegmentLength } from "@/lib/modelWheelProfile";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibraryData";
import { loadTextFonts } from "@/lib/textFonts";
import { localizedError } from "@/lib/userErrors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { shapeDepth, shapeWidth, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Tyres and rims (Discussion #2875): the sizes read from a real tyre's designation, the limits of every setting, the
 * ready wheels, the cross-sections, the meshes the kernel joins, the fit of a tyre on its rim, and the ways into the
 * editor: the catalogue, a saved design, the panel's changes and the AI bridge.
 */

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
}, 60_000);

function made(kind: WheelKind, fields: WheelFields = {}, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, fields), ...extra } as WorkplaneShape;
}

function body(triangles: Float32Array) {
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: triangles, triVerts: Uint32Array.from({ length: triangles.length / 3 }, (_, index) => index) });
  mesh.merge();
  return runtime.Manifold.ofMesh(mesh);
}

function box(triangles: Float32Array) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < triangles.length; index += 1) {
    low[index % 3] = Math.min(low[index % 3], triangles[index]);
    high[index % 3] = Math.max(high[index % 3], triangles[index]);
  }
  return { low, high };
}

/**
 * The area of the triangles that reach further out than `beyond` and lie higher than `above` that hang over the plate by clearly more
 * than the 45 degrees a printer manages: by 55 and more, so a block's cut corner on a rounded tread does not count.
 */
function overhang(triangles: Float32Array, beyond: number, above: number) {
  let area = 0;
  for (let index = 0; index < triangles.length; index += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = triangles.subarray(index, index + 9);
    if (Math.max(Math.hypot(ax, az), Math.hypot(bx, bz), Math.hypot(cx, cz)) < beyond) continue;
    if (Math.min(ay, by, cy) < above) continue;
    const [ux, uy, uz, vx, vy, vz] = [bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(nx, ny, nz);
    if (length > 0 && ny / length < -Math.cos(35 * (Math.PI / 180))) area += length / 2;
  }
  return area;
}

const worldPoint = (shape: WorkplaneShape, point: [number, number, number]) => transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];

describe("a tyre's size from its designation", () => {
  it("reads the usual ways a size is written", () => {
    expect(parseTyreDesignation("205/55 R16")).toEqual({ diameter: 16 * 25.4 + 2 * 205 * 0.55, width: 205, rim: 16 * 25.4, assumed: false });
    expect(parseTyreDesignation("P205/55R16 91V")).toEqual(parseTyreDesignation("205/55 R16"));
    expect(parseTyreDesignation("lt265/75 r16")?.width).toBe(265);
    expect(parseTyreDesignation("335/80 R20")).toEqual({ diameter: 508 + 536, width: 335, rim: 508, assumed: false });
    // A racing tyre gives its outer diameter where the others give the height in per cent.
    expect(parseTyreDesignation("300/680 R18")).toEqual({ diameter: 680, width: 300, rim: 18 * 25.4, assumed: false });
    const flotation = parseTyreDesignation("31x10.5 R15")!;
    expect(flotation.diameter).toBeCloseTo(787.4, 6);
    expect(flotation.width).toBeCloseTo(266.7, 6);
    expect(flotation.rim).toBeCloseTo(381, 6);
    expect(parseTyreDesignation("31×10,50R15LT")).toEqual(flotation);
    expect(parseTyreDesignation("1300x530-533")).toEqual({ diameter: 1300, width: 530, rim: 533, assumed: false });
  });

  it("takes a usual height where the size has none, and says so", () => {
    const truck = parseTyreDesignation("7.50-16")!;
    expect(truck.assumed).toBe(true);
    expect(truck.width).toBeCloseTo(190.5, 6);
    expect(truck.diameter).toBeCloseTo(16 * 25.4 + 2 * 190.5 * 1.03, 6);
    const tractor = parseTyreDesignation("16.9 R34")!;
    expect(tractor.assumed).toBe(true);
    expect(tractor.diameter).toBeCloseTo(34 * 25.4 + 2 * 16.9 * 25.4 * 0.85, 6);
  });

  it("reads nothing else, and an empty line is not wrong", () => {
    for (const text of ["hello", "205", "R16", "0/55 R16", "205/55", 12, null, undefined]) expect(parseTyreDesignation(text), String(text)).toBeNull();
    expect(tyreDesignationKnown("")).toBe(true);
    expect(tyreDesignationKnown("   ")).toBe(true);
    expect(tyreDesignationKnown("205/55 R16")).toBe(true);
    expect(tyreDesignationKnown("hello")).toBe(false);
  });

  it("brings the real size to the model's scale, in millimetres", () => {
    expect(wheelSizesFromDesignation("335/80 R20", 35)).toEqual({ wheelDiameter: 29.83, wheelWidth: 9.57, wheelRim: 14.51, wheelRimWidth: 7.66, wheelFlange: 0.81 });
    expect(wheelSizesFromDesignation("205/55 R16", 10)).toEqual({ wheelDiameter: 63.19, wheelWidth: 20.5, wheelRim: 40.64, wheelRimWidth: 16.4, wheelFlange: 1.74 });
    // Full size, and a scale so small that the tyre would be less than the smallest one built.
    expect(wheelSizesFromDesignation("205/55 R16", 1)?.wheelDiameter).toBeCloseTo(631.9, 6);
    expect(wheelSizesFromDesignation("205/55 R16", 1000)).toEqual({ wheelDiameter: 6, wheelWidth: 2, wheelRim: 3, wheelRimWidth: 1.5, wheelFlange: 0.3 });
    expect(wheelSizesFromDesignation("nothing", 10)).toBeNull();
    expect(WHEEL_SCALE_CHOICES).toEqual(expect.arrayContaining([8, 10, 14, 16, 24, 32, 35, 43, 87]));
  });
});

describe("a tyre's and a rim's settings", () => {
  it("keeps every number within its limits, counts whole, and anything else at its default", () => {
    for (const key of Object.keys(WHEEL_LIMITS) as WheelNumberKey[]) {
      const { min, max } = WHEEL_LIMITS[key];
      expect(WHEEL_DEFAULTS[key], key).toBeGreaterThanOrEqual(min);
      expect(WHEEL_DEFAULTS[key], key).toBeLessThanOrEqual(max);
      expect(normalizeWheelNumber(key, min - 1), key).toBe(min);
      expect(normalizeWheelNumber(key, max + 1), key).toBe(max);
      expect(normalizeWheelNumber(key, Number.NaN), key).toBe(WHEEL_DEFAULTS[key]);
      expect(normalizeWheelNumber(key, "7"), key).toBe(WHEEL_DEFAULTS[key]);
      if (isWheelCount(key)) expect(Number.isInteger(normalizeWheelNumber(key, min + 0.4)), key).toBe(true);
    }
    expect(normalizeWheelNumber("wheelPlay", -0.3)).toBe(-0.3);
    expect(normalizeWheelNumber("tyreTreadCount", 47.6)).toBe(48);
    const odd = wheelSettings({ wheelPreset: "bicycle" as never, tyreTread: 3 as never, tyreHollow: "yes" as never, tyreText: 12 as never, rimAxle: "star" as never });
    expect(odd.wheelPreset).toBe("car");
    expect(odd.tyreTread).toBe("road");
    expect(odd.tyreHollow).toBe(false);
    expect(odd.tyreText).toBe(WHEEL_DEFAULTS.tyreText);
    expect(odd.rimAxle).toBe("round");
  });

  it("keeps a line of text as one line of its length", () => {
    expect(normalizeWheelText("tyreText", "A\nB\tC")).toBe("A B C");
    expect(normalizeWheelText("tyreText", "x".repeat(60))).toHaveLength(40);
    expect(normalizeWheelText("wheelDesignation", "x".repeat(60))).toHaveLength(24);
    expect(normalizeWheelText("tyreText", "")).toBe("");
  });

  it("gives a tyre and a rim the shared sizes and each its own settings", () => {
    expect([...WHEEL_SHARED_KEYS, ...TYRE_ONLY_KEYS]).toEqual(TYRE_KEYS);
    expect([...WHEEL_SHARED_KEYS, ...RIM_ONLY_KEYS]).toEqual(RIM_KEYS);
    expect(new Set(WHEEL_KEYS).size).toBe(WHEEL_KEYS.length);
    expect(TYRE_ONLY_KEYS.every((key) => key.startsWith("tyre"))).toBe(true);
    expect(RIM_ONLY_KEYS.every((key) => key.startsWith("rim"))).toBe(true);
    const tyre = made("tyre");
    const rim = made("rim");
    for (const key of TYRE_KEYS) expect(tyre[key], key).toBeDefined();
    for (const key of RIM_ONLY_KEYS) expect(tyre[key], key).toBeUndefined();
    for (const key of RIM_KEYS) expect(rim[key], key).toBeDefined();
    for (const key of TYRE_ONLY_KEYS) expect(rim[key], key).toBeUndefined();
  });
});

describe("the ready wheels", () => {
  it("are whole, within the limits, and name no maker", () => {
    expect(WHEEL_PRESETS).toEqual(["car", "offRoad", "tractor", "truck", "balloon", "buggy", "slick"]);
    for (const preset of WHEEL_PRESETS) for (const kind of ["tyre", "rim"] as const) {
      const fields = wheelPresetFields(preset, kind);
      expect(Object.keys(fields).sort(), `${preset} ${kind}`).toEqual([...(kind === "tyre" ? TYRE_KEYS : RIM_KEYS)].sort());
      expect(wheelSettings(fields), `${preset} ${kind}`).toMatchObject(fields);
      expect(wheelMatchesPreset(kind, fields), `${preset} ${kind}`).toBe(true);
      expect(MESSAGES_EN[`wheel.preset.${preset}`]).toBeTruthy();
      // The writing on a ready tyre is its own size or nothing.
      if (kind === "tyre") expect([fields.wheelDesignation, ""]).toContain(fields.tyreText);
    }
    expect(wheelMatchesPreset("tyre", { ...wheelPresetFields("truck", "tyre"), tyreCrown: 16 })).toBe(false);
  });

  it("give a tyre and its rim the same sizes, and the other part its own settings", () => {
    for (const preset of WHEEL_PRESETS) {
      const [tyre, rim] = [wheelPresetFields(preset, "tyre"), wheelPresetFields(preset, "rim")];
      for (const key of WHEEL_SHARED_KEYS) expect(rim[key], `${preset} ${key}`).toBe(tyre[key]);
      // A tyre changed by hand hands its sizes on, the rim comes from the same preset.
      const other = wheelCompanionFields("tyre", { ...tyre, wheelDiameter: 70, wheelPlay: 0.3 });
      expect(other.wheelDiameter).toBe(70);
      expect(other.wheelPlay).toBe(0.3);
      expect(other.rimStyle).toBe(rim.rimStyle);
      expect(other.rimBolts).toBe(rim.rimBolts);
    }
    // At another scale the other part's details come at that scale too: a rim for a 1:87 tyre is no plug with a hub
    // of 15 mm, and a tyre for a 1:87 rim has no tread of 0.8 mm.
    const small = wheelStartFields("tyre", { wheelScale: 87 });
    expect(wheelCompanionFields("tyre", small)).toMatchObject(wheelStartFields("rim", { wheelScale: 87 }));
    expect(wheelCompanionFields("tyre", small).rimHub).toBeCloseTo(1.72, 2);
    expect(wheelCompanionFields("rim", wheelStartFields("rim", { wheelScale: 87 }))).toMatchObject(small);
    expect(wheelCompanionFields("tyre", wheelStartFields("tyre", { wheelDesignation: "155/80 R13", wheelScale: 24 })).rimHub).toBeLessThan(13.76);
  });

  it("start a new part from its preset, a designation's sizes and what is given besides", () => {
    expect(wheelStartFields("tyre", {})).toEqual(wheelPresetFields("car", "tyre"));
    const truck = wheelStartFields("tyre", { wheelPreset: "truck", tyreTreadDepth: 1.1 });
    expect(truck.tyreTread).toBe("mud");
    expect(truck.tyreTreadDepth).toBe(1.1);
    // A designation alone sets the sizes; a size given with it stays as given.
    const sized = wheelStartFields("rim", { wheelDesignation: "31x10.5 R15", wheelScale: 24 });
    expect(sized.wheelDiameter).toBeCloseTo(32.81, 2);
    expect(sized.wheelRim).toBeCloseTo(15.88, 2);
    expect(wheelStartFields("rim", { wheelDesignation: "31x10.5 R15", wheelScale: 24, wheelRim: 17 }).wheelRim).toBe(17);
    // Nothing of the other part is kept.
    expect(Object.keys(wheelStartFields("rim", { tyreCrown: 50 } as WheelFields))).not.toContain("tyreCrown");
  });
});

describe("the cross-sections", () => {
  it("draws a tyre as large as its settings say, on the seat of its rim", () => {
    for (const preset of WHEEL_PRESETS) {
      const fields = wheelPresetFields(preset, "tyre");
      const settings = wheelSettings(fields);
      const plan = tyrePlan(fields);
      expect(plan.diameter, preset).toBeCloseTo(settings.wheelDiameter, 2);
      // As high as it is wide, and by what stands out of the outer sidewall and of the upper shoulder.
      expect(plan.height, preset).toBeGreaterThan(settings.wheelWidth - 0.05);
      expect(plan.height, preset).toBeLessThan(settings.wheelWidth + settings.tyreRelief + settings.tyreTreadDepth + 0.01);
      expect(plan.middle, preset).toBeGreaterThan(settings.wheelWidth / 2 - 0.025);
      expect(plan.middle, preset).toBeLessThanOrEqual(settings.wheelWidth / 2 + 2e-4);
      const points = wheelChainPoints(plan.body, 0.01);
      expect(points.every((point) => Number.isFinite(point.u) && Number.isFinite(point.r)), preset).toBe(true);
      // The bore is the rim's seat and the play, unless the tyre is hollow and stands on two feet there.
      expect(Math.min(...points.map((point) => point.r)), preset).toBeCloseTo(settings.wheelRim / 2 + settings.wheelPlay, 6);
      // As wide as asked, short of it by no more than the straight pieces a rounded sidewall is drawn in.
      const widest = Math.max(...points.map((point) => Math.abs(point.u)));
      expect(widest, preset).toBeLessThanOrEqual(settings.wheelWidth / 2 + 2e-4);
      expect(widest, preset).toBeGreaterThan(settings.wheelWidth / 2 - 0.021);
      expect(plan.body.every((segment) => wheelSegmentLength(segment) > 1e-6), preset).toBe(true);
    }
  });

  it("says what it changed: a rim too large, a tyre too narrow, a wall too thick, a pattern too fine", () => {
    expect(tyrePlan({ wheelDiameter: 40, wheelRim: 39 }).warnings).toContain("rimTooLarge");
    expect(tyrePlan({ wheelWidth: 10, wheelRimWidth: 16 }).warnings).toContain("widened");
    expect(tyrePlan({ tyreHollow: true, tyreWall: 30 }).warnings).toContain("noHollow");
    expect(tyrePlan({ tyreHollow: true, tyreWall: 1.2 }).warnings).toContain("hollowOverhang");
    expect(tyrePlan(wheelPresetFields("car", "tyre")).warnings).not.toContain("tooManyBlocks");
    const fine = tyrePlan({ tyreTread: "knobs", tyreTreadCount: 240, tyreTreadRows: 12 });
    expect(fine.warnings).toContain("tooManyBlocks");
    expect(fine.blocks).toBeLessThanOrEqual(TYRE_MAX_BLOCKS);
    expect(tyrePlan({ tyreText: "A LONG LINE OF WRITING", tyreTextSize: 40 }).warnings).toContain("textShortened");
    expect(tyrePlan({ tyreText: "" }).text).toBeNull();
    // What finds no room on the sidewall is said: a relief so high that nothing is left of the sidewall, writing on a tyre too small for letters.
    expect(tyrePlan({}).warnings).not.toContain("sidewallFull");
    expect(tyrePlan({ tyreRelief: 5 }).warnings).toContain("sidewallFull");
    expect(tyrePlan(wheelStartFields("tyre", { wheelScale: 87 })).warnings).toContain("sidewallFull");
    expect(tyrePlan({ tyreRelief: 5, tyreText: "", tyreRings: 0, tyreRibs: 0 }).warnings).not.toContain("sidewallFull");
    // Also where only some rings found no place: six asked for, four built.
    expect(tyrePlan({ tyreRings: 2 }).warnings).not.toContain("sidewallFull");
    expect(tyrePlan({ tyreRings: 6 }).warnings).toContain("sidewallFull");
    // No ready wheel asks its own sidewall for more than it has room for.
    for (const preset of WHEEL_PRESETS) expect(tyrePlan(wheelPresetFields(preset, "tyre")).warnings, preset).not.toContain("sidewallFull");
    // Writing is set twice round only where two lines of its widest letters have room: two that met were cut where they met.
    expect(tyrePlan({ tyreText: "205/55 R16" }).text?.twice).toBe(true);
    expect(tyrePlan({ tyreText: "WWWWWWWWWWWWWWWWWWWW", tyreTextSize: 3 }).text?.twice).toBe(false);
  });

  it("builds a tyre on a smaller rim where its own is too large, within its box and with its beads under its crown", () => {
    // Built on a smaller rim, the tyre's section is the least there is; held to it by a hair less in the numbers, the
    // rim's edges were as high as asked and the beads stood out over the crown.
    for (const fields of [{ wheelDiameter: 40, wheelRim: 39 }, { wheelRim: 62 }, { wheelRim: 62, wheelPlay: 0.3 }, { wheelDesignation: "", wheelDiameter: 10.42, wheelRim: 7.82, wheelPlay: 0.1 }]) {
      const plan = tyrePlan(fields);
      const outer = wheelSettings(fields).wheelDiameter / 2;
      const points = wheelChainPoints(plan.outline, 0.01);
      const crown = points.reduce((best, point) => (Math.abs(point.u) < Math.abs(best.u) ? point : best));
      expect(Math.max(...points.map((point) => point.r)), JSON.stringify(fields)).toBeLessThanOrEqual(crown.r + 1e-6);
      expect(plan.diameter, JSON.stringify(fields)).toBeLessThan(2 * outer + 0.01);
      const solid = body(wheelTriangles("tyre", { ...fields, tyreText: "" }));
      expect(solid.status(), JSON.stringify(fields)).toBe("NoError");
      expect(solid.decompose(), JSON.stringify(fields)).toHaveLength(1);
    }
    // A car's and a slick's tyre at 1:87 are low, and are still built on their own rim: nothing is said of a rim too large.
    for (const preset of WHEEL_PRESETS) for (const wheelScale of [10, 24, 43, 87]) {
      const fields = wheelStartFields("tyre", { wheelPreset: preset, wheelScale });
      expect(tyrePlan(fields).warnings, `${preset} 1:${wheelScale}`).not.toContain("rimTooLarge");
    }
  }, 60_000);

  it("leaves a true wall in a hollow tyre, or none: never a thinner one on one side", () => {
    for (const preset of ["buggy", "balloon", "car"] as const) for (const tyreWall of [0.8, 1.6, 3, 5, 5.5, 6, 7, 8, 8.5, 9, 10]) {
      const fields = { ...wheelPresetFields(preset, "tyre"), tyreHollow: true, tyreWall };
      const plan = tyrePlan(fields);
      const said = `${preset} wall ${tyreWall}`;
      if (plan.warnings.includes("noHollow")) {
        expect(plan.inside, said).toHaveLength(1);
        continue;
      }
      // The inside, from where it leaves the bore: nowhere much nearer the outside than the wall is thick (the feet
      // lean a little), and as far left as right. A wall of 5.5 mm was 1.5 mm thick in one place, one of 8 mm 0.2 mm.
      const all = wheelChainPoints(plan.inside, 0.02);
      const bore = Math.min(...all.map((point) => point.r));
      const inside = all.filter((point) => point.r > bore + 0.05);
      expect(inside.length, said).toBeGreaterThan(2);
      expect(Math.min(...inside.map((point) => -wheelChainDistance(plan.outline, point))), said).toBeGreaterThan(0.6 * tyreWall - 0.03);
      expect(Math.abs(Math.min(...inside.map((point) => point.u)) + Math.max(...inside.map((point) => point.u))), said).toBeLessThan(0.05);
      // And the wall itself, above the feet, is as thick as asked.
      const wall = inside.filter((point) => point.r > bore + 2.2 * tyreWall);
      if (wall.length) expect(Math.min(...wall.map((point) => -wheelChainDistance(plan.outline, point))), said).toBeGreaterThan(0.94 * tyreWall - 0.03);
    }
    // The buggy's own wall and one three times as thick are hollow; one it has no room for is said.
    expect(tyrePlan({ ...wheelPresetFields("buggy", "tyre"), tyreWall: 5 }).warnings).not.toContain("noHollow");
    expect(tyrePlan({ ...wheelPresetFields("buggy", "tyre"), tyreWall: 8 }).warnings).toContain("noHollow");
  });

  it("gives a round tyre a tread also where it is asked not to reach over the shoulder", () => {
    // A balloon tyre's shoulder begins on its middle: with no reach over it all its blocks stood on a strip 0.2 mm wide,
    // and a ribbed one had no tread at all and was smaller than its box.
    const round = { ...wheelPresetFields("balloon", "tyre"), tyreTreadWrap: 0 };
    const plan = tyrePlan(round);
    const tread = plan.rings.find((ring) => ring.tools)!;
    expect(tread.span[1] - tread.span[0]).toBeGreaterThan(0.25 * wheelSettings(round).wheelWidth);
    const ribbed = tyrePlan({ ...round, tyreTread: "rib" });
    expect(ribbed.rings.filter((ring) => !ring.text && !ring.tools && ring.span[0] < 0 && ring.span[1] > 0).length + ribbed.rings.filter((ring) => Math.abs(ring.span[0]) < wheelSettings(round).wheelWidth / 4).length).toBeGreaterThan(0);
    expect(ribbed.diameter).toBeCloseTo(wheelSettings(round).wheelDiameter, 1);
    // A flat car tyre's tread still ends where its shoulder begins.
    const flat = tyrePlan({ tyreTreadWrap: 0 }).rings.find((ring) => ring.tools)!;
    expect(flat.span[1]).toBeLessThan(tyrePlan({ tyreTreadWrap: 50 }).rings.find((ring) => ring.tools)!.span[1] - 0.5);
  });

  it("begins the slope of a block under every corner of the outline the block stands on", () => {
    // The lowest point of a block's foot was looked for at seventeen places along it; on a large tyre, whose outline is
    // drawn in straight pieces, it lay at a corner between them, further down than the slope begins under the foot.
    for (const [preset, wheelScale] of [["truck", 1], ["truck", 5], ["tractor", 1], ["tractor", 5], ["offRoad", 10]] as const) {
      const fields = wheelStartFields("tyre", { wheelPreset: preset, wheelScale });
      const plan = tyrePlan(fields);
      const corners = wheelChainPoints(plan.outline, 0.02);
      let looked = 0;
      for (const tool of plan.rings.find((ring) => ring.tools)!.tools!) {
        const slope = tool.keep?.find((plane) => Math.abs(plane.normal[1] - Math.SQRT1_2) < 1e-9);
        if (!slope) continue;
        const turn = Math.atan2(tool.origin[2], tool.origin[0]);
        for (const corner of corners) {
          const at = [corner.r * Math.cos(turn), corner.u, corner.r * Math.sin(turn)];
          const from = at.map((value, axis) => value - tool.origin[axis]);
          const [a, b, deep] = [tool.across, tool.along, tool.normal].map((axis) => from[0] * axis[0] + from[1] * axis[1] + from[2] * axis[2]);
          // Under the block itself: within its height, and well inside its own outline, which is convex and runs anticlockwise.
          const inside = deep > tool.from && deep < tool.to && tool.outline.every(([x, y], index) => {
            const [nx, ny] = tool.outline[(index + 1) % tool.outline.length];
            return (nx - x) * (b - y) - (ny - y) * (a - x) > 1e-3 * Math.hypot(nx - x, ny - y);
          });
          if (!inside) continue;
          looked += 1;
          const over = slope.normal.reduce((sum, value, axis) => sum + value * (at[axis] - slope.point[axis]), 0);
          expect(over, `${preset} 1:${wheelScale}`).toBeGreaterThan(0.01);
        }
      }
      expect(looked, `${preset} 1:${wheelScale}`).toBeGreaterThan(20);
    }
  });

  it("moves an outline inwards past a corner's own rounding without a fold", () => {
    // The corner of a square with a small step in it: moved in by more than the step, the step is gone.
    const chain = [wheelLine(wheelPoint(0, 0), wheelPoint(10, 0)), wheelLine(wheelPoint(10, 0), wheelPoint(10.2, 0.2)), wheelLine(wheelPoint(10.2, 0.2), wheelPoint(10.2, 10))];
    const moved = wheelOffsetChain(chain, 2);
    // Left of the chain is up, then back: two straight pieces that meet at one corner, and nothing of the step.
    expect(moved).toHaveLength(2);
    expect(moved[0].a).toEqual({ u: 0, r: 2 });
    expect(moved[0].b.u).toBeCloseTo(8.2, 9);
    expect(moved[0].b.r).toBeCloseTo(2, 9);
    expect(moved[1].b).toEqual({ u: 8.2, r: 10 });
    // The hollow buggy tyre's inside, which had such a fold at the shoulder (the print check found a wall of 0.005 mm).
    const inside = wheelChainPoints(tyrePlan(wheelPresetFields("buggy", "tyre")).inside, 0.01).filter((point) => point.u > 0.5);
    let turns = 0;
    for (let index = 2; index < inside.length; index += 1) {
      const [a, b, c] = [inside[index - 2], inside[index - 1], inside[index]];
      if ((b.u - a.u) * (c.u - b.u) + (b.r - a.r) * (c.r - b.r) < 0) turns += 1;
    }
    expect(turns).toBe(0);
    // A chain that begins with a piece shorter than its corner takes, as the edge of a small tyre's tread does: the
    // piece is left out. Kept, it ran backwards, and the tyre's exact body at 1:43 did not close.
    const short = [wheelLine(wheelPoint(-1.933, 7.003), wheelPoint(-1.911, 7.025)), wheelLine(wheelPoint(-1.911, 7.025), wheelPoint(-1.607, 7.117)), wheelLine(wheelPoint(-1.607, 7.117), wheelPoint(0, 7.16))];
    const under = wheelOffsetChain(short, -0.495);
    expect(under).toHaveLength(2);
    for (const piece of under) expect(piece.b.u).toBeGreaterThan(piece.a.u);
    expect(under[0].a.u).toBeCloseTo(-1.768, 3);
    expect(under[0].a.r).toBeCloseTo(6.551, 3);
  });

  it("draws a rim under its tyre: seat, flanges, and what cannot be built said", () => {
    for (const preset of WHEEL_PRESETS) {
      const fields = wheelPresetFields(preset, "rim");
      const settings = wheelSettings(fields);
      const plan = rimPlan(fields);
      const flanges = settings.wheelRim + 2 * settings.wheelFlange;
      expect(plan.diameter, preset).toBeGreaterThanOrEqual(flanges - 1e-6);
      // Nothing but a ring with bolts stands wider than the flanges.
      expect(plan.diameter, preset).toBeLessThan(flanges + (settings.rimRing ? 0.25 * flanges : 0.01));
      expect(plan.height, preset).toBeGreaterThanOrEqual(settings.wheelRimWidth);
      expect(plan.middle, preset).toBeGreaterThan(0);
      expect(plan.middle, preset).toBeLessThan(plan.height);
    }
    expect(rimPlan({ rimStyle: "spokes", rimSpokes: 36, rimSpokeWidth: 60 }).warnings).toContain("spokesTooWide");
    expect(rimPlan({ rimBolts: 5, rimBoltCircle: 200 }).warnings).toContain("boltsOutside");
    // A seat too large for the hub is said and left out: cut all the same, it parted the hub from the rim.
    const noRoom = rimPlan({ rimAxle: "hex", rimAxleSize: 30, rimHub: 10 });
    expect(noRoom.warnings).toContain("axleTooLarge");
    expect(noRoom.features.filter((feature) => feature.cut && feature.count === 1)).toHaveLength(rimPlan({ rimAxle: "none", rimHub: 10 }).features.filter((feature) => feature.cut && feature.count === 1).length);
    expect(body(wheelTriangles("rim", { rimAxle: "hex", rimAxleSize: 30, rimHub: 10 })).decompose()).toHaveLength(1);
    // Bolts stand on the hub or on the closed face: among the windows between spokes five heads hung in the air.
    const between = rimPlan({ rimBoltCircle: 20 });
    expect(between.warnings).toContain("boltsOutside");
    expect(body(wheelTriangles("rim", { rimBoltCircle: 20 })).decompose()).toHaveLength(1);
    expect(rimPlan({ rimStyle: "disc", rimHoles: 0, rimBoltCircle: 20 }).warnings).not.toContain("boltsOutside");
    expect(rimPlan({ rimStyle: "disc", rimHoles: 8, rimBoltCircle: 2 * (7.5 + 0.62 * (rimInner() - 7.5)) }).warnings).toContain("boltsOutside");
    expect(rimPlan({ rimBoltSize: 0.3, rimBolts: 24, rimBoltCircle: 2 }).warnings).toContain("boltsOutside");
    // A centre hole as wide as the hub is left out, and said: it was dropped without a word, and took the bolts with it.
    const wide = rimPlan({ rimBore: 16 });
    expect(wide.warnings).toContain("boreTooLarge");
    expect(wide.warnings).not.toContain("boltsOutside");
    expect(rimPlan({ rimBore: 6 }).warnings).not.toContain("boreTooLarge");
    expect(rimPlan({ rimBore: 0 }).warnings).not.toContain("boreTooLarge");
    // One a hair narrower than the hub would leave it a wall that falls apart: left out as well.
    expect(rimPlan({ rimBore: 14.9 }).warnings).toContain("boreTooLarge");
    expect(rimPlan({ rimBore: 14.5 }).warnings).not.toContain("boreTooLarge");
    expect(wheelNotes(made("rim", { rimBore: 16 })).join(" | ")).toMatch(/centre hole.*left out/);
    // A cone that is not built, because the hub fills the barrel, needs no supports.
    expect(rimPlan({ rimHub: 60, rimCone: 3, rimDish: 0, rimBolts: 0, rimCap: 0 }).warnings).not.toContain("needsSupports");
    // A hub nearly as wide as the barrel joins it: with a hair between them it lay loose.
    for (const rimHub of [36.8, 37, 37.2, 37.4, 37.6, 40, 60]) expect(body(wheelTriangles("rim", { rimHub })).decompose(), String(rimHub)).toHaveLength(1);
    expect(body(wheelTriangles("rim", { rimWall: 50, rimCone: 100 })).decompose()).toHaveLength(1);
    // Front down, a flat face flush with the front edge needs no supports; a dish, a cone or anything standing out of it does.
    const flat = { rimDish: 0, rimCone: 0, rimBolts: 0, rimCap: 0, rimRing: false };
    expect(rimPlan(flat).warnings).not.toContain("needsSupports");
    for (const change of [{ rimDish: 2 }, { rimCone: 2 }, { rimCone: -2 }, { rimCap: 5 }, { rimRing: true }, { rimBolts: 5, rimBoltStyle: "heads" as const }]) {
      expect(rimPlan({ ...flat, ...change }).warnings, JSON.stringify(change)).toContain("needsSupports");
    }
    expect(rimPlan({ ...flat, rimBolts: 5, rimBoltStyle: "holes" }).warnings).not.toContain("needsSupports");
  });

  it("splits no spoke where the spokes leave no window between them, and keeps a split within its own spoke", () => {
    // Spokes too wide for windows are one closed face. Split all the same, the windows cut into them ran into each
    // other round the hub and cut it loose from the barrel.
    const wide = { ...wheelPresetFields("slick", "rim"), rimSpokes: 24, rimSpokeWidth: 6, rimSpokeTaper: 250, rimSpokeSplit: 70 };
    expect(rimPlan(wide).warnings).toContain("spokesTooWide");
    expect(rimPlan(wide).features.filter((feature) => feature.cut && feature.count === 24)).toHaveLength(0);
    expect(body(wheelTriangles("rim", wide)).decompose()).toHaveLength(1);
    // A rim that a run of random settings found in two pieces: 21 wide, twisted, split spokes on a steep cone.
    const found: WheelFields = {
      wheelPreset: "tractor", wheelDesignation: "", wheelDiameter: 25, wheelWidth: 10.93, wheelRim: 10.29, wheelPlay: 0.4, wheelRimWidth: 10.29, wheelFlange: 1.33,
      rimStyle: "spokes", rimFlange: "front", rimAxle: "square", rimBoltStyle: "holes", rimRing: false, rimWall: 0.4, rimFace: 5.95, rimDish: 8.18, rimCone: 77.81,
      rimSpokes: 21, rimSpokeWidth: 2.89, rimSpokeTaper: 272.16, rimSpokeTwist: 40.3, rimSpokeSplit: 80, rimHoles: 36, rimHoleSize: 6.43, rimHub: 5.33, rimHubLength: 1.39,
      rimBore: 1.1, rimAxleSize: 10.84, rimAxleDepth: 2.05, rimAxlePlay: 1, rimBolts: 6, rimBoltCircle: 8.36, rimBoltSize: 1.82, rimCap: 1.59,
    };
    expect(body(wheelTriangles("rim", found)).decompose()).toHaveLength(1);
    // Spokes with windows beside them are split as before: five windows between them and five within.
    const split = { ...wheelPresetFields("slick", "rim"), rimSpokes: 5, rimSpokeWidth: 8, rimSpokeSplit: 60 };
    expect(rimPlan(split).features.filter((feature) => feature.cut && feature.count === 5)).toHaveLength(2);
    expect(body(wheelTriangles("rim", split)).decompose()).toHaveLength(1);
  });

  it("keeps a window between two spokes within its own step round the hub", () => {
    // The sides of very wide, much twisted spokes meet the barrel's circle far from their own spoke: the window drawn
    // between them reached over its neighbours, and 23 of them took the face and the hub away.
    const fields: WheelFields = {
      wheelPreset: "tractor", wheelDesignation: "", wheelDiameter: 400, wheelWidth: 260.99, wheelRim: 148.36, wheelRimWidth: 226.47, wheelFlange: 14.05, wheelPlay: 0,
      rimStyle: "spokes", rimFlange: "both", rimWall: 9.79, rimFace: 82.79, rimDish: 0, rimCone: 43.56, rimSpokes: 23, rimSpokeWidth: 133.86, rimSpokeTaper: 300,
      rimSpokeTwist: -60, rimSpokeSplit: 0, rimHub: 76.22, rimHubLength: 5.49, rimBore: 41.23, rimAxle: "none", rimBolts: 0, rimCap: 8.72, rimRing: false,
    };
    const plan = rimPlan(fields);
    expect(plan.warnings).toContain("spokesTooWide");
    const triangles = wheelTriangles("rim", fields);
    expect(body(triangles).decompose()).toHaveLength(1);
    expect(box(triangles).high[1]).toBeCloseTo(plan.height, 1);
  });

  it("leaves a wall between a few large holes in a disc, round or long", () => {
    // Neighbours are apart by the straight line between them, not by the stretch of the circle: measured along the
    // circle, six large holes ran into each other and cut the hub loose, and so did five long ones at their round ends.
    const round = { ...wheelPresetFields("offRoad", "rim"), rimHub: 2, rimHoles: 6, rimHoleSize: 50 };
    const [first] = rimPlan(round).features.filter((feature) => feature.cut && feature.count === 6)[0].outline;
    expect(first.kind).toBe("arc");
    if (first.kind === "arc") expect(2 * first.c.u * Math.sin(Math.PI / 6) - 2 * first.radius).toBeGreaterThan(0.4 - 1e-9);
    expect(body(wheelTriangles("rim", round)).decompose()).toHaveLength(1);
    const long = { ...wheelPresetFields("tractor", "rim"), rimHub: 2, rimHoles: 5, rimHoleSize: 50, rimHoleShape: "slot" as const };
    expect(rimPlan(long).features.filter((feature) => feature.cut && feature.count === 5)).toHaveLength(1);
    expect(body(wheelTriangles("rim", long)).decompose()).toHaveLength(1);
  });

  it("cuts a centre hole, and a seat that comes out at the hub's front, through the cap's top", () => {
    // A centre hole ended a millimetre over the cap's edge round it, a seat inside the cap: under a high cap either
    // left the cap's top as a lid that hung in the air.
    const bored = { ...wheelPresetFields("truck", "rim"), rimCap: 11.4, rimBore: 10 };
    const seated = { ...wheelPresetFields("car", "rim"), rimAxle: "round" as const, rimAxleSize: 8, rimAxleDepth: 6.5, rimBore: 0 };
    for (const fields of [bored, seated]) {
      const triangles = wheelTriangles("rim", fields);
      expect(body(triangles).decompose(), JSON.stringify(fields)).toHaveLength(1);
      expect(box(triangles).high[1], JSON.stringify(fields)).toBeCloseTo(rimPlan(fields).height, 1);
    }
    // A seat that ends inside the hub leaves the cap whole.
    const short = { ...seated, rimAxleDepth: 4 };
    expect(rimPlan(short).height).toBeGreaterThan(rimPlan(seated).height - 1e-9);
    expect(body(wheelTriangles("rim", short)).decompose()).toHaveLength(1);
  });

  it("stands bolt heads on the face of a steep cone, never beyond the hub", () => {
    // Half on the hub and half on the face, the heads were stood where the cone would be if it ran on under the hub:
    // on a steep cone that was far below the rim, outside its box.
    const fields = { ...wheelPresetFields("tractor", "rim"), rimCone: -60, rimHubLength: 2.4, rimBoltCircle: 23 };
    const plan = rimPlan(fields);
    expect(plan.warnings).not.toContain("boltsOutside");
    const triangles = wheelTriangles("rim", fields);
    const { low, high } = box(triangles);
    expect(low[1]).toBeCloseTo(0, 2);
    expect(high[1]).toBeCloseTo(plan.height, 2);
    expect(body(triangles).decompose()).toHaveLength(1);
  });

  it("leaves out bolts that lie wholly inside a seat cut through the hub", () => {
    // Their heads were cut away with the seat, and counted into the rim's height all the same.
    const fields = { ...wheelPresetFields("car", "rim"), rimAxle: "round" as const, rimAxleSize: 12, rimAxleDepth: 20, rimBoltCircle: 6, rimBoltSize: 1.5, rimBore: 0, rimDish: 0 };
    const plan = rimPlan(fields);
    expect(plan.warnings).toContain("boltsOutside");
    const triangles = wheelTriangles("rim", fields);
    expect(box(triangles).high[1]).toBeCloseTo(plan.height, 2);
    expect(body(triangles).decompose()).toHaveLength(1);
    // Over a seat that ends inside the hub they stand as before.
    expect(rimPlan({ ...fields, rimAxleDepth: 3 }).warnings).not.toContain("boltsOutside");
  });
});

/** The default rim's barrel, inside. */
function rimInner() {
  const settings = wheelSettings({});
  return settings.wheelRim / 2 - settings.rimWall;
}

describe("the meshes", () => {
  it("are closed, one piece, and fill their box, for every ready wheel", () => {
    for (const preset of WHEEL_PRESETS) for (const kind of ["tyre", "rim"] as const) {
      const fields = wheelPresetFields(preset, kind);
      const size = wheelNaturalSize(kind, fields);
      const triangles = wheelTriangles(kind, fields);
      const solid = body(triangles);
      expect(solid.status(), `${preset} ${kind}`).toBe("NoError");
      expect(solid.decompose(), `${preset} ${kind}`).toHaveLength(1);
      expect(solid.volume(), `${preset} ${kind}`).toBeGreaterThan(0);
      const { low, high } = box(triangles);
      // Lying on the plate, as high as its box, as wide and deep as its circle.
      expect(low[1], `${preset} ${kind}`).toBeCloseTo(0, 2);
      expect(high[1], `${preset} ${kind}`).toBeCloseTo(size.height, 2);
      // A tread's grooves may lie where the box is measured: then the mesh is short of it by less than their depth.
      const short = kind === "tyre" ? 2 * wheelSettings(fields).tyreTreadDepth * 0.2 + 0.05 : 0.05;
      for (const axis of [0, 2]) {
        expect(high[axis] - low[axis], `${preset} ${kind}`).toBeLessThanOrEqual(size.width + 0.01);
        expect(high[axis] - low[axis], `${preset} ${kind}`).toBeGreaterThan(size.width - short);
      }
    }
  }, 60_000);

  it("stretch with the box, as any shape does", () => {
    const fields = wheelPresetFields("car", "rim");
    const size = wheelNaturalSize("rim", fields);
    const { low, high } = box(wheelTriangles("rim", { ...fields, width: size.width * 2, depth: size.depth, height: size.height * 0.5 }));
    expect(high[0] - low[0]).toBeCloseTo(size.width * 2, 1);
    expect(high[2] - low[2]).toBeCloseTo(size.depth, 1);
    expect(high[1]).toBeCloseTo(size.height * 0.5, 2);
  });

  it("slope the underside of a tread's blocks for printing, and leave them square when asked", () => {
    for (const preset of ["tractor", "offRoad", "buggy"] as const) {
      const fields = wheelPresetFields(preset, "tyre");
      const settings = wheelSettings(fields);
      // Only what stands out of the tyre's body counts, its tread, and of that what lies above the lower shoulder, where
      // the tyre itself leans over the plate.
      const beyond = settings.wheelDiameter / 2 - settings.tyreTreadDepth + 0.05;
      const above = tyrePlan(fields).middle - 0.25 * settings.wheelWidth;
      const sloped = overhang(wheelTriangles("tyre", fields), beyond, above);
      const square = overhang(wheelTriangles("tyre", { ...fields, tyreTreadChamfer: false }), beyond, above + tyrePlan({ ...fields, tyreTreadChamfer: false }).middle - tyrePlan(fields).middle);
      expect(square, preset).toBeGreaterThan(10);
      expect(sloped, preset).toBeLessThan(0.05 * square);
    }
  }, 60_000);

  it("are as high as their box where the tread is taken far round a round sidewall", () => {
    // The lowest point of the ring the blocks are cut from lay in a groove between two rows of them: measured by the
    // ring, the tyre stood above the floor of its box.
    const fields = { ...wheelPresetFields("offRoad", "tyre"), tyreTread: "chevronBlocks" as const, tyreTreadChamfer: false, tyreTreadDepth: 5, tyreTreadWrap: 95, tyreSidewall: 100, tyreCrown: 80, tyreTreadRows: 9, tyreRings: 0, tyreText: "" };
    const triangles = wheelTriangles("tyre", fields);
    const { low, high } = box(triangles);
    expect(low[1]).toBeCloseTo(0, 2);
    expect(high[1]).toBeCloseTo(wheelNaturalSize("tyre", fields).height, 2);
    expect(body(triangles).decompose()).toHaveLength(1);
  });

  it("keep the six-sided blocks of a mud tread six-sided where many rows leave them little height", () => {
    // Ten rows with wide grooves left a block less height than its two points take: drawn so, its sides crossed each
    // other, and the kernel made crumbs and loose blocks of it.
    for (const tyreTreadChamfer of [true, false]) {
      const fields = { ...wheelPresetFields("offRoad", "tyre"), tyreTread: "mud" as const, tyreTreadRows: 10, tyreGroove: 20, tyreText: "", tyreTreadChamfer };
      const solid = body(wheelTriangles("tyre", fields));
      expect(solid.status(), String(tyreTreadChamfer)).toBe("NoError");
      expect(solid.decompose(), String(tyreTreadChamfer)).toHaveLength(1);
    }
  }, 60_000);

  it("lay a tyre on its sidewall: the blocks under its shoulder never reach below it", () => {
    const fields = wheelPresetFields("tractor", "tyre");
    const settings = wheelSettings(fields);
    // Sloped, it is as high as it is wide; square, the lugs under the lower shoulder hang below the sidewall.
    expect(tyrePlan(fields).middle).toBeCloseTo(settings.wheelWidth / 2, 1);
    expect(tyrePlan({ ...fields, tyreTreadChamfer: false }).middle).toBeGreaterThan(settings.wheelWidth / 2 + 0.5);
    expect(box(wheelTriangles("tyre", { ...fields, tyreTreadChamfer: false })).low[1]).toBeCloseTo(0, 2);
  }, 60_000);

  it("keep the inner sidewall plain unless its rings and writing are asked for", () => {
    const fields = wheelPresetFields("car", "tyre");
    const settings = wheelSettings(fields);
    const outer = tyrePlan(fields);
    const both = tyrePlan({ ...fields, tyreInnerSide: true });
    expect(outer.middle).toBeCloseTo(settings.wheelWidth / 2, 1);
    expect(both.middle - outer.middle).toBeCloseTo(settings.tyreRelief, 2);
    expect(both.height - outer.height).toBeCloseTo(settings.tyreRelief, 2);
    expect(both.rings.length).toBeGreaterThan(outer.rings.length);
    expect(outer.text?.inner).toBe(false);
    expect(both.text?.inner).toBe(true);
    const more = body(wheelTriangles("tyre", { ...fields, tyreInnerSide: true })).volume() - body(wheelTriangles("tyre", fields)).volume();
    expect(more).toBeGreaterThan(1);
    expect(box(wheelTriangles("tyre", { ...fields, tyreInnerSide: true })).low[1]).toBeCloseTo(0, 2);
  }, 60_000);

  it("build one row where one is asked for, in every pattern", () => {
    for (const tyreTread of WHEEL_CHOICES.tyreTread) {
      const fields = { tyreTread, tyreTreadRows: 1, tyreText: "" };
      const solid = body(wheelTriangles("tyre", fields));
      expect(solid.status(), tyreTread).toBe("NoError");
      expect(solid.decompose(), tyreTread).toHaveLength(1);
      // One row across has no groove along the tyre, as two rows have: it was built as two.
      if (["rib", "road", "allTerrain", "knobs", "mud"].includes(tyreTread)) expect(solid.volume(), tyreTread).toBeGreaterThan(body(wheelTriangles("tyre", { ...fields, tyreTreadRows: 2 })).volume() + 1);
    }
  }, 60_000);

  it("turn the tread round for the wheel of the other side", () => {
    const fields = wheelPresetFields("tractor", "tyre");
    const [one, other] = [wheelTriangles("tyre", fields), wheelTriangles("tyre", { ...fields, tyreTreadFlip: true })];
    expect(body(other).volume()).toBeCloseTo(body(one).volume(), 0);
    // The same tyre seen in a mirror: mirrored back, the two fill the same room.
    const mirrored = Float32Array.from(other, (value, index) => (index % 3 === 2 ? -value : value));
    for (let index = 0; index < mirrored.length; index += 9) {
      const a = mirrored.slice(index + 3, index + 6);
      mirrored.set(mirrored.subarray(index + 6, index + 9), index + 3);
      mirrored.set(a, index + 6);
    }
    const [first, second] = [body(one), body(mirrored)];
    expect(first.subtract(second).volume()).toBeLessThan(0.01 * first.volume());
    expect(first.subtract(body(other)).volume()).toBeGreaterThan(0.01 * first.volume());
  }, 60_000);

  it("build the smallest and the largest wheel, and a pattern at its limit, in good time", () => {
    for (const [kind, fields] of [
      ["tyre", { wheelDesignation: "", wheelDiameter: 6, wheelWidth: 2, wheelRim: 3, wheelRimWidth: 1.5, wheelFlange: 0.3 }],
      ["rim", { wheelDesignation: "", wheelDiameter: 6, wheelWidth: 2, wheelRim: 3, wheelRimWidth: 1.5, wheelFlange: 0.3 }],
      ["tyre", { wheelDesignation: "", wheelDiameter: 2000, wheelWidth: 1000, wheelRim: 1200, wheelRimWidth: 800, wheelFlange: 60, tyreTreadDepth: 50, tyreGroove: 60, tyreTextSize: 100, tyreRelief: 5 }],
      ["rim", { wheelDesignation: "", wheelDiameter: 2000, wheelWidth: 1000, wheelRim: 1200, wheelRimWidth: 800, wheelFlange: 60, rimHub: 400, rimHubLength: 300, rimFace: 60, rimWall: 40, rimBoltCircle: 300, rimBoltSize: 40, rimSpokeWidth: 150 }],
      ["tyre", { tyreTread: "knobs", tyreTreadCount: 200, tyreTreadRows: 8, tyreRibs: 0 }],
    ] as [WheelKind, WheelFields][]) {
      const started = performance.now();
      const triangles = wheelTriangles(kind, fields);
      const solid = body(triangles);
      expect(solid.status(), JSON.stringify(fields)).toBe("NoError");
      expect(solid.decompose(), JSON.stringify(fields)).toHaveLength(1);
      expect(box(triangles).low[1], JSON.stringify(fields)).toBeCloseTo(0, 2);
      // The round steps are held, so the largest wheel has no more triangles than a small one of the same pattern.
      expect(triangles.length / 9, JSON.stringify(fields)).toBeLessThan(400_000);
      expect(performance.now() - started, JSON.stringify(fields)).toBeLessThan(15_000);
    }
  }, 120_000);
});

describe("a tyre on its rim", () => {
  it("fits with the play between them, and overlaps where the play is below zero", () => {
    for (const preset of WHEEL_PRESETS) {
      const tyre = made("tyre", { wheelPreset: preset, tyreText: "", tyreRings: 0, tyreRibs: 0 });
      const rim = { ...wheelCompanion(tyre)!, id: "rim", name: "Rim" } as WorkplaneShape;
      expect(rim.kind).toBe("rim");
      for (const key of WHEEL_SHARED_KEYS) expect(rim[key], `${preset} ${key}`).toBe(tyre[key]);
      // Their middles lie in one plane, round one axle.
      const [tyreMiddle, rimMiddle] = [worldPoint(tyre, [0, wheelMiddleHeight("tyre", tyre), 0]), worldPoint(rim, [0, wheelMiddleHeight("rim", rim), 0])];
      tyreMiddle.forEach((value, axis) => expect(rimMiddle[axis], `${preset} axis ${axis}`).toBeCloseTo(value, 6));
      const placedBody = (shape: WorkplaneShape) => {
        const triangles = wheelTriangles(shape.kind as WheelKind, shape);
        const vertices = Array.from({ length: triangles.length / 3 }, (_, index): [number, number, number] => [triangles[index * 3], triangles[index * 3 + 1], triangles[index * 3 + 2]]);
        return body(Float32Array.from(transformMesh({ name: "part", vertices, faces: [] }, shape).vertices.flat()));
      };
      const [tyreBody, rimBody] = [placedBody(tyre), placedBody(rim)];
      expect(tyreBody.intersect(rimBody).volume(), preset).toBeLessThan(1e-6 * rimBody.volume());
      // No more than the play apart: with the play taken away the two touch all round and cut into each other.
      const tight = placedBody({ ...tyre, wheelPlay: -0.2 } as WorkplaneShape);
      expect(tight.intersect(rimBody).volume(), preset).toBeGreaterThan(0.2 * Math.PI * wheelSettings(tyre).wheelRim * 0.15 * wheelSettings(tyre).wheelRimWidth * 0.5);
    }
  }, 120_000);

  it("fits where a setting is cut down on the way: the rim's edges are as high on the rim as on the tyre", () => {
    const sizes = { wheelDesignation: "", wheelDiameter: 50, wheelWidth: 30, wheelRim: 40, wheelRimWidth: 24, wheelFlange: 4, tyreText: "", tyreRings: 0 };
    const [tyre, rim] = [body(wheelTriangles("tyre", sizes)), body(wheelTriangles("rim", sizes))];
    const lift = wheelMiddleHeight("tyre", sizes) - wheelMiddleHeight("rim", sizes);
    expect(tyre.intersect(rim.translate([0, lift, 0])).volume()).toBeLessThan(1e-6 * rim.volume());
    // No higher than four tenths of the tyre's section over the rim: 2 mm here, not the 4 asked for.
    expect(rimPlan(sizes).diameter).toBeLessThan(40 + 2 * 2 + 0.01);
    // A rim made larger than its tyre's diameter has edges as asked: nothing is known of the tyre then.
    expect(rimPlan({ ...sizes, wheelRim: 80 }).diameter).toBeCloseTo(88, 6);
  }, 60_000);

  /** The room a tyre and the rim made for it share, and the rim's own. */
  const sharedRoom = (fields: WheelFields) => {
    const tyre = made("tyre", fields);
    const rim = { ...wheelCompanion(tyre)!, id: "rim", name: "Rim" } as WorkplaneShape;
    const [tyreBody, rimBody] = [body(wheelTriangles("tyre", tyre)), body(wheelTriangles("rim", rim))];
    const lift = wheelMiddleHeight("tyre", tyre) - wheelMiddleHeight("rim", rim);
    return { shared: tyreBody.intersect(rimBody.translate([0, lift, 0])).volume(), rim: rimBody.volume(), plan: tyrePlan(tyre) };
  };

  it("keeps what stands on its sidewall clear of the rim's edge", () => {
    // A wide tyre on a narrow rim leans in to its bead, and what stands square on that sidewall points to the axle: a
    // high ring low on it reached into the edge of the rim.
    const tractor = sharedRoom({ wheelPreset: "tractor", wheelRimWidth: 12, wheelFlange: 5, tyreRelief: 2, tyreRings: 4, tyreInnerSide: true, tyreText: "" });
    expect(tractor.shared).toBeLessThan(1e-6 * tractor.rim);
    // The rings went to places with room for them: four on either sidewall, and the tread.
    expect(tractor.plan.rings).toHaveLength(9);
    expect(tractor.plan.warnings).not.toContain("sidewallFull");
    // Where there is no such place, what is left out is said.
    const balloon = sharedRoom({ wheelPreset: "balloon", wheelRimWidth: 6, wheelFlange: 2, tyreRelief: 2, tyreRings: 4, tyreRibs: 40, tyreInnerSide: true, tyreText: "" });
    expect(balloon.shared).toBeLessThan(1e-6 * balloon.rim);
    expect(balloon.plan.warnings).toContain("sidewallFull");
  }, 60_000);

  it("lies on its rim where no play is asked for: the two are turned in the same steps", () => {
    // Each turned by its own size, the tyre's bore and the rim's seat had their corners at different places on the same
    // circle, and ran through each other between them.
    for (const preset of WHEEL_PRESETS) {
      const { shared, rim } = sharedRoom({ wheelPreset: preset, wheelPlay: 0 });
      expect(shared, preset).toBeLessThan(1e-6 * rim);
    }
  }, 120_000);

  it("is laid into a tyre that is turned, stands, is mirrored or stretched", () => {
    const tyre = made("tyre", { wheelPreset: "offRoad" }, { x: 30, z: -12, elevation: 5, rotation: 30, rotationX: 90, mirrorX: true });
    const stretched = { ...tyre, height: tyre.height * 1.5 };
    for (const part of [tyre, stretched]) {
      const rim = { ...wheelCompanion(part)!, id: "rim", name: "Rim" } as WorkplaneShape;
      expect(rim.rotation).toBe(30);
      expect(rim.rotationX).toBe(90);
      expect(rim.mirrorX).toBe(true);
      // The rim is stretched as the tyre is, so the two still fit, its middle where the tyre's is.
      const ratio = part.height / wheelNaturalSize("tyre", part).height;
      expect(rim.height).toBeCloseTo(wheelNaturalSize("rim", rim).height * ratio, 9);
      expect(rim.width).toBeCloseTo(wheelNaturalSize("rim", rim).width, 9);
      const [tyreMiddle, rimMiddle] = [worldPoint(part, [0, wheelMiddleHeight("tyre", part) * ratio, 0]), worldPoint(rim, [0, wheelMiddleHeight("rim", rim) * ratio, 0])];
      tyreMiddle.forEach((value, axis) => expect(rimMiddle[axis], `axis ${axis}`).toBeCloseTo(value, 6));
    }
    // A tyre pulled to twice its size gets a rim twice its size.
    const base = made("tyre");
    const doubled = { ...wheelCompanion({ ...base, width: base.width * 2, depth: shapeDepth(base) * 2, height: base.height * 2, size: base.width * 2 })!, id: "rim", name: "Rim" } as WorkplaneShape;
    expect(doubled.width).toBeCloseTo(2 * wheelNaturalSize("rim", doubled).width, 6);
    expect(doubled.height).toBeCloseTo(2 * wheelNaturalSize("rim", doubled).height, 6);
    // And the other way: a tyre for a rim.
    const rim = made("rim", { wheelPreset: "truck" });
    const other = wheelCompanion(rim)!;
    expect(other.kind).toBe("tyre");
    expect(other.tyreTread).toBe("mud");
    expect(wheelCompanion(made("tyre", {}, { kind: "box" } as Partial<WorkplaneShape>))).toBeNull();
  });
});

describe("changing a tyre or a rim", () => {
  it("sets every setting of a preset, and takes back changes when the same preset is chosen again", () => {
    const tyre = made("tyre", { tyreCrown: 40, tyreText: "MINE" });
    const truck = wheelSettingsPatch(tyre, { wheelPreset: "truck" });
    expect(truck).toMatchObject(wheelPresetFields("truck", "tyre"));
    const again = wheelSettingsPatch(tyre, { wheelPreset: "car" });
    expect(again.tyreCrown).toBe(WHEEL_DEFAULTS.tyreCrown);
    expect(again.tyreText).toBe(WHEEL_DEFAULTS.tyreText);
    // Settings given with a preset lie over it.
    expect(wheelSettingsPatch(tyre, { wheelPreset: "truck", tyreCrown: 33 }).tyreCrown).toBe(33);
  });

  it("writes the tyre's size on its sidewall while the writing is the size, and leaves writing of one's own", () => {
    // A truck's tyre made as another size said 335/80 R20 all the same.
    expect(wheelStartFields("tyre", { wheelPreset: "truck", wheelDesignation: "14.00 R20" }).tyreText).toBe("14.00 R20");
    expect(wheelStartFields("tyre", { wheelDesignation: "195/65 R15" }).tyreText).toBe("195/65 R15");
    expect(wheelStartFields("tyre", { wheelDesignation: "195/65 R15", tyreText: "MINE" }).tyreText).toBe("MINE");
    expect(wheelStartFields("tyre", { wheelDesignation: "195/65 R15", tyreText: "" }).tyreText).toBe("");
    expect(wheelStartFields("tyre", { wheelScale: 24 }).tyreText).toBe("205/55 R16");
    const tyre = made("tyre");
    expect(wheelSettingsPatch(tyre, { wheelDesignation: "195/65 R15" }).tyreText).toBe("195/65 R15");
    // Typed letter by letter the writing goes along; a size taken away leaves it.
    const typed = ["195/65 R1", "195/65 R15"].reduce((shape, text) => ({ ...shape, ...wheelSettingsPatch(shape, { wheelDesignation: text }) }) as WorkplaneShape, tyre);
    expect(typed.tyreText).toBe("195/65 R15");
    expect(wheelSettingsPatch(tyre, { wheelDesignation: "" }).tyreText).toBeUndefined();
    expect(wheelSettingsPatch(made("tyre", { tyreText: "MINE" }), { wheelDesignation: "195/65 R15" }).tyreText).toBeUndefined();
    expect(wheelSettingsPatch(tyre, { wheelDesignation: "195/65 R15", tyreText: "BOTH" }).tyreText).toBe("BOTH");
    // The tyre added to a rim of another size says that size; a buggy's, which says nothing, still says nothing.
    expect(wheelCompanionFields("rim", wheelStartFields("rim", { wheelDesignation: "195/65 R15" })).tyreText).toBe("195/65 R15");
    expect(wheelCompanionFields("rim", wheelStartFields("rim", { wheelPreset: "buggy", wheelDesignation: "195/65 R15" })).tyreText).toBe(wheelPresetFields("buggy", "tyre").tyreText);
  });

  it("keeps a size typed by hand when the scale is sent again, and brings a wheel sized in millimetres back as it was", () => {
    const tyre = made("tyre");
    // The scale a wheel has, sent again, is no change: 63.2 typed for 63.19 went back to 63.19.
    const typed = { ...tyre, ...wheelSettingsPatch(tyre, { wheelDiameter: 63.2 }) } as WorkplaneShape;
    expect(wheelSettingsPatch(typed, { wheelScale: typed.wheelScale }).wheelDiameter).toBeUndefined();
    expect(wheelSettingsPatch(typed, { wheelScale: typed.wheelScale, tyreCrown: 30 })).toMatchObject({ tyreCrown: 30 });
    // An RC buggy has no tyre size: taken through other scales step by step, as a slider does, it comes back as it was.
    for (const kind of ["tyre", "rim"] as const) {
      const start = made(kind, { wheelPreset: "buggy" });
      const back = [12, 16, 20, 35, 87, 43, 24, 10].reduce((shape, wheelScale) => ({ ...shape, ...wheelSettingsPatch(shape, { wheelScale }) }) as WorkplaneShape, start);
      for (const key of kind === "tyre" ? TYRE_KEYS : RIM_KEYS) expect(back[key], `${kind} ${key}`).toEqual(start[key]);
    }
    // One widened by hand keeps its share: twice the scale, half the size.
    const wide = made("tyre", { wheelPreset: "buggy", wheelWidth: 50 });
    expect(wheelSettingsPatch(wide, { wheelScale: 20 })).toMatchObject({ wheelWidth: 25, wheelDiameter: 42.5 });
  });

  it("knows the largest scale a wheel can be built at, and is not brought beyond it", () => {
    // A car's tyre at 1:160 is under 4 mm across: held at the smallest size that is built it came out 6 mm, at no scale at all.
    expect(wheelLargestScale(made("tyre"))).toBeCloseTo(102.5, 6);
    expect(wheelLargestScale(made("rim"))).toBeCloseTo(102.5, 6);
    expect(wheelLargestScale(made("tyre", { wheelPreset: "truck" }))).toBeGreaterThanOrEqual(160);
    expect(wheelLargestScale(made("tyre", { wheelPreset: "buggy" }))).toBeCloseTo(141.66, 2);
    // A wheel widened by hand is measured by what it is, and one that is already smaller stays where it is.
    expect(wheelLargestScale(made("tyre", { wheelWidth: 10 }))).toBeCloseTo(50, 6);
    expect(wheelLargestScale(wheelStartFields("tyre", { wheelScale: 160 }))).toBe(160);
    // At the largest scale every size is still the tyre's own at that scale.
    const smallest = wheelStartFields("tyre", { wheelScale: 102.5 });
    expect(smallest).toMatchObject({ wheelDiameter: 6.16, wheelWidth: 2, wheelRim: 3.96 });
    // Over the AI bridge a scale beyond it is refused, for a new wheel and for one that is there; sizes given in mm are taken.
    expect(() => validateWheelMcpParams("tyre", { wheelScale: 160 })).toThrow(/largest scale for it is 1:102.5/);
    expect(() => validateWheelMcpParams("rim", { wheelPreset: "car", wheelScale: 120 })).toThrow(/smaller than can be built/);
    expect(() => validateWheelMcpParams("tyre", { wheelScale: 160 }, made("tyre"))).toThrow(/largest scale/);
    expect(() => validateWheelMcpParams("tyre", { wheelScale: 87 }, made("tyre"))).not.toThrow();
    expect(() => validateWheelMcpParams("tyre", { wheelPreset: "truck", wheelScale: 160 })).not.toThrow();
    expect(() => validateWheelMcpParams("tyre", { wheelScale: 160 }, made("tyre", { wheelPreset: "truck" }))).not.toThrow();
    expect(() => validateWheelMcpParams("tyre", { wheelDesignation: "335/80 R20", wheelScale: 160 }, made("tyre"))).not.toThrow();
    expect(() => validateWheelMcpParams("tyre", { wheelScale: 160, wheelDiameter: 8, wheelWidth: 3, wheelRim: 4 })).not.toThrow();
  });

  it("still names its preset at another scale or size, and own settings once one differs", () => {
    for (const kind of ["tyre", "rim"] as const) {
      for (const preset of WHEEL_PRESETS) expect(wheelMatchesPreset(kind, made(kind, { wheelPreset: preset })), `${kind} ${preset}`).toBe(true);
      const start = made(kind);
      const scaled = { ...start, ...wheelSettingsPatch(start, { wheelScale: 24 }) } as WorkplaneShape;
      expect(wheelMatchesPreset(kind, scaled), kind).toBe(true);
      expect(wheelMatchesPreset(kind, { ...scaled, ...wheelSettingsPatch(scaled, { wheelDesignation: "195/65 R15" }) } as WorkplaneShape), kind).toBe(true);
      expect(wheelMatchesPreset(kind, { ...scaled, ...wheelSettingsPatch(scaled, { wheelPlay: 0.3 }) } as WorkplaneShape), kind).toBe(false);
      expect(wheelMatchesPreset(kind, { ...scaled, ...wheelSettingsPatch(scaled, { wheelDiameter: 30 }) } as WorkplaneShape), kind).toBe(false);
    }
    expect(wheelMatchesPreset("tyre", made("tyre", { wheelScale: 24, tyreTreadDepth: 1.1 }))).toBe(false);
    expect(wheelMatchesPreset("rim", made("rim", { rimSpokes: 7 }))).toBe(false);
  });

  it("works the sizes out from a new designation or scale, and leaves them at one it cannot read", () => {
    const rim = made("rim");
    const sized = wheelSettingsPatch(rim, { wheelDesignation: "335/80 R20", wheelScale: 35 });
    expect(sized).toMatchObject({ wheelDiameter: 29.83, wheelWidth: 9.57, wheelRim: 14.51, wheelRimWidth: 7.66, wheelFlange: 0.81 });
    expect(wheelSettingsPatch(rim, { wheelScale: 20 }).wheelRim).toBeCloseTo(20.32, 6);
    const unread = wheelSettingsPatch(rim, { wheelDesignation: "20 inch" });
    expect(unread.wheelDesignation).toBe("20 inch");
    expect(unread.wheelRim).toBeUndefined();
    // A size typed with the designation stays as typed.
    expect(wheelSettingsPatch(rim, { wheelDesignation: "335/80 R20", wheelScale: 35, wheelRim: 16 }).wheelRim).toBe(16);
  });

  it("lets the details grow and shrink with a new scale or designation, but not the play and the axle", () => {
    const tyre = made("tyre");
    const small = wheelSettingsPatch(tyre, { wheelScale: 20 });
    // Half the size: half the tread, the groove, the letters and their relief.
    expect(small).toMatchObject({ tyreTreadDepth: 0.4, tyreGroove: 0.45, tyreTextSize: 1.1, tyreRelief: 0.15, tyreWall: 0.8 });
    expect(small.wheelPlay).toBeUndefined();
    const rim = made("rim");
    const tiny = wheelSettingsPatch(rim, { wheelScale: 87 });
    const ratio = 10 / 87;
    expect(tiny.rimHub).toBeCloseTo(15 * ratio, 1);
    expect(tiny.rimBoltCircle).toBeCloseTo(11.4 * ratio, 1);
    // Never below what can be built.
    expect(tiny.rimWall).toBe(WHEEL_LIMITS.rimWall.min);
    expect(tiny.rimAxleSize).toBeUndefined();
    expect(tiny.rimAxlePlay).toBeUndefined();
    // A detail named with the scale stays as named; sizes typed in millimetres carry nothing along.
    expect(wheelSettingsPatch(tyre, { wheelScale: 20, tyreTreadDepth: 2 }).tyreTreadDepth).toBe(2);
    expect(wheelSettingsPatch(tyre, { wheelDiameter: 120 }).tyreTreadDepth).toBeUndefined();
    // There and back gives what was there: the details are worked out from the preset, not from each other.
    for (const kind of ["tyre", "rim"] as const) {
      const start = made(kind);
      const away = { ...start, ...wheelSettingsPatch(start, { wheelScale: 87 }) } as WorkplaneShape;
      const back = { ...away, ...wheelSettingsPatch(away, { wheelScale: 10 }) } as WorkplaneShape;
      for (const key of kind === "tyre" ? TYRE_KEYS : RIM_KEYS) expect(back[key], `${kind} ${key}`).toEqual(start[key]);
      // Typed letter by letter, a size passes through others on its way: "205/55 R17" through "205/55 R1".
      const typed = ["205/55 R1", "205/55 R17"].reduce((shape, text) => ({ ...shape, ...wheelSettingsPatch(shape, { wheelDesignation: text }) }) as WorkplaneShape, start);
      const atOnce = { ...start, ...wheelSettingsPatch(start, { wheelDesignation: "205/55 R17" }) } as WorkplaneShape;
      for (const key of kind === "tyre" ? TYRE_KEYS : RIM_KEYS) expect(typed[key], `${kind} ${key}`).toEqual(atOnce[key]);
    }
    expect(wheelPresetDetails("rim", "car", { wheelRim: 20.32 })).toMatchObject({ rimHub: 7.5, rimBoltCircle: 5.7 });
    // A detail set by hand keeps its share of the wheel.
    expect(wheelSettingsPatch({ ...tyre, tyreTreadDepth: 2 } as WorkplaneShape, { wheelScale: 20 })).toMatchObject({ tyreTreadDepth: 1, tyreGroove: 0.45 });
    // Sizes typed by hand are not thrown away by a new scale: they grow and shrink by the scales' ratio, as do those of a
    // wheel that has no designation.
    const wide = { ...tyre, ...wheelSettingsPatch(tyre, { wheelDiameter: 80 }) } as WorkplaneShape;
    expect(wide.wheelDesignation).toBe("205/55 R16");
    expect(wheelSettingsPatch(wide, { wheelScale: 20 })).toMatchObject({ wheelDiameter: 40, wheelWidth: 10.25, wheelRim: 20.32 });
    expect(wheelSettingsPatch(tyre, { wheelScale: 20 })).toMatchObject({ wheelDiameter: 31.6, wheelWidth: 10.25, wheelRim: 20.32 });
    const buggy = made("tyre", { wheelPreset: "buggy" });
    expect(wheelSettingsPatch(buggy, { wheelScale: 5 })).toMatchObject({ wheelDiameter: 170, wheelWidth: 84, wheelRim: 112, tyreTreadDepth: 6 });
    // A new part made at a scale of its own comes with details to match, and the whole wheel at 1:87 is one piece each.
    expect(wheelStartFields("tyre", { wheelScale: 20 }).tyreTreadDepth).toBe(0.4);
    expect(wheelStartFields("rim", { wheelDesignation: "", wheelDiameter: 30, wheelWidth: 10, wheelRim: 20.32, wheelRimWidth: 8, wheelFlange: 0.9 })).toMatchObject({ rimHub: 7.5, rimHubLength: 3 });
    expect(wheelStartFields("rim", { wheelRim: 20.32, rimHub: 9 }).rimHub).toBe(9);
    for (const kind of ["tyre", "rim"] as const) {
      const solid = body(wheelTriangles(kind, wheelStartFields(kind, { wheelScale: 87 })));
      expect(solid.status(), kind).toBe("NoError");
      expect(solid.decompose(), kind).toHaveLength(1);
    }
  });

  it("makes the box follow, keeps how far it was stretched and where the part stands", () => {
    const tyre = made("tyre");
    const wide = wheelSettingsPatch(tyre, { wheelDiameter: 80 });
    expect(wide.width).toBeCloseTo(80, 2);
    expect(wide.depth).toBeCloseTo(80, 2);
    expect(wide.x).toBeCloseTo(0, 9);
    expect(wide.elevation).toBeCloseTo(0, 9);
    // Stretched to twice its height and turned to stand: still twice as high after the change, its foot where it was.
    const standing = { ...tyre, height: tyre.height * 2, rotationX: 90, x: 10, z: 20, elevation: 30 };
    const patch = wheelSettingsPatch(standing, { wheelWidth: 30 });
    const next = { ...standing, ...patch } as WorkplaneShape;
    expect(next.height).toBeCloseTo(wheelNaturalSize("tyre", next).height * 2, 6);
    const [was, now] = [worldPoint(standing, [0, 0, 0]), worldPoint(next, [0, 0, 0])];
    was.forEach((value, axis) => expect(now[axis], `axis ${axis}`).toBeCloseTo(value, 6));
    // A shape of another kind is left as it is.
    expect(wheelSettingsPatch({ ...tyre, kind: "box" } as WorkplaneShape, { wheelDiameter: 80 })).toEqual({ wheelDiameter: 80 });
  });

  it("takes update_object's settings as the panel does, and a size asked for with them as asked", () => {
    const rim = made("rim");
    const followed = wheelUpdatePatch(rim, { wheelRim: 60 });
    expect(followed.width).toBeCloseTo(wheelNaturalSize("rim", { ...rim, wheelRim: 60 }).width, 6);
    const sized = wheelUpdatePatch(rim, { wheelRim: 60, width: 50 });
    expect(sized.width).toBe(50);
    expect(sized.wheelRim).toBe(60);
    expect(sized.depth).toBeUndefined();
    expect(wheelUpdatePatch(rim, { wheelPreset: "buggy" })).toMatchObject({ rimAxle: "hex", rimAxleSize: 12 });
  });
});

describe("the ways into the editor", () => {
  it("stands in the shape library with a name, an icon and no saved default", () => {
    const mechanics = SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "mechanics")!;
    for (const kind of ["tyre", "rim"] as const) {
      const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
      expect(mechanics.shapes).toContain(kind);
      expect(asset.src).toBe(`assets/editor/shape-icons-gray/${kind}.png`);
      expect(MESSAGES_EN[`shape.${kind}`]).toBeTruthy();
      expect(shapeDefaultsAsset(kind)).toBeNull();
      const shape = made(kind);
      const size = wheelNaturalSize(kind, shape);
      expect(shapeWidth(shape)).toBeCloseTo(size.width, 9);
      expect(shapeDepth(shape)).toBeCloseTo(size.depth, 9);
      expect(shape.height).toBeCloseTo(size.height, 9);
    }
  });

  it("knows two wheels apart by any setting, and keeps every one in a saved design", async () => {
    const tyre = made("tyre", { wheelPreset: "tractor", wheelPlay: -0.2, tyreTreadAngle: -30, tyreText: "MY TYRE", tyreInnerSide: true });
    const rim = made("rim", { wheelPreset: "buggy", rimCone: -6, rimSpokeTwist: -15 });
    for (const key of TYRE_KEYS) {
      const value = tyre[key];
      const other = { ...tyre, [key]: typeof value === "number" ? value + 1 : typeof value === "boolean" ? !value : `${value}x` } as WorkplaneShape;
      expect(workplaneShapesEqual(tyre, other), key).toBe(false);
    }
    expect(workplaneShapesEqual(tyre, { ...tyre })).toBe(true);
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p",
      projectName: "Wheels",
      createdAt: 1,
      modifiedAt: 2,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const unpacked = await importLylProject(await pack([tyre, rim]));
    expect(unpacked.shapes.map((shape) => shape.kind)).toEqual(["tyre", "rim"]);
    for (const key of TYRE_KEYS) expect(unpacked.shapes[0][key], key).toEqual(tyre[key]);
    for (const key of RIM_KEYS) expect(unpacked.shapes[1][key], key).toEqual(rim[key]);
    expect(workplaneShapesEqual(unpacked.shapes[0], tyre)).toBe(true);
    await expect(pack([{ ...tyre, tyreTread: "zigzag" as never }]).then(importLylProject)).rejects.toThrow(/tyreTread/);
    await expect(pack([{ ...tyre, tyreHollow: "yes" as never }]).then(importLylProject)).rejects.toThrow(/tyreHollow/);
    await expect(pack([{ ...tyre, wheelDiameter: -5 }]).then(importLylProject)).rejects.toThrow(/wheelDiameter/);
    await expect(pack([{ ...rim, rimAxle: "star" as never }]).then(importLylProject)).rejects.toThrow(/rimAxle/);
    // Below zero where a measure may be: the play, a slant, a twist, a hub lying back.
    await expect(pack([{ ...rim, rimCone: -20, rimSpokeTwist: -40, wheelPlay: -1 }]).then(importLylProject)).resolves.toBeTruthy();
  });

  it("holds what the workspace keeps of them within the limits", () => {
    const custom = normalizeShapeCustomizations({ tyre: { tyreTreadCount: 9999, tyreTread: "mud", tyreHollow: true, tyreText: "x".repeat(99), rimSpokes: 7 } as never, rim: { rimSpokes: 99, rimAxle: "hex", wheelPlay: -5 } }, {});
    expect(custom.tyre?.tyreTreadCount).toBe(240);
    expect(custom.tyre?.tyreTread).toBe("mud");
    expect(custom.tyre?.tyreHollow).toBe(true);
    expect(custom.tyre?.tyreText).toHaveLength(40);
    expect((custom.tyre as WheelFields | undefined)?.rimSpokes).toBeUndefined();
    expect(custom.rim?.rimSpokes).toBe(36);
    expect(custom.rim?.wheelPlay).toBe(-1);
  });

  it("offers every setting to the AI bridge with the panel's limits, and reads it back", () => {
    expect(creatableShapeKinds).toEqual(expect.arrayContaining(["tyre", "rim"]));
    const schema = shapeSettingSchema as Record<string, { type: string; minimum?: number; maximum?: number; enum?: string[]; maxLength?: number; description: string }>;
    for (const key of WHEEL_KEYS) {
      expect(MCP_SHAPE_SETTING_KEYS, key).toContain(key);
      const kinds = [...(TYRE_KEYS.includes(key) ? ["tyre"] : []), ...(RIM_KEYS.includes(key) ? ["rim"] : [])];
      expect((settingKinds as Record<string, string[]>)[key], key).toEqual(kinds);
      const entry = schema[key];
      expect(entry, key).toBeDefined();
      const value = WHEEL_DEFAULTS[key];
      if (key in WHEEL_CHOICES) {
        expect([...entry.enum!].sort(), key).toEqual([...WHEEL_CHOICES[key as keyof typeof WHEEL_CHOICES]].sort());
      } else if (typeof value === "number") {
        const limits = WHEEL_LIMITS[key as WheelNumberKey];
        expect([entry.minimum, entry.maximum], key).toEqual([limits.min, limits.max]);
        expect(entry.type, key).toBe(isWheelCount(key) ? "integer" : "number");
        // The default and the limits stand in the words too, where an assistant reads them.
        expect(entry.description, key).toContain(`default ${value}`);
        expect(entry.description, key).toContain(`limits ${limits.min} to ${limits.max}`);
      } else expect(entry.type, key).toBe(typeof value === "boolean" ? "boolean" : "string");
    }
    expect(schema.wheelDesignation.maxLength).toBe(24);
    expect(schema.tyreText.maxLength).toBe(40);
    // The flag that makes the other part is no setting a shape keeps: it belongs to create_shape alone.
    expect(schema.wheelCompanion).toBeUndefined();
    const tool = (name: string) => (tools as { name: string; inputSchema: { properties: Record<string, unknown> } }[]).find((entry) => entry.name === name)!;
    expect(tool("layerling_create_shape").inputSchema.properties.wheelCompanion).toBeDefined();
    expect(tool("layerling_update_object").inputSchema.properties.wheelCompanion).toBeUndefined();
  });

  it("tells the AI bridge what is built differently from the settings, and nothing where all is as asked", () => {
    expect(mcpShapeSummary(made("rim", { rimDish: 0, rimCone: 0, rimBolts: 0, rimCap: 0 })).wheelNotes).toBeUndefined();
    expect(mcpShapeSummary(made("box" as WheelKind)).wheelNotes).toBeUndefined();
    const rim = wheelNotes(made("rim", { rimBoltCircle: 20, rimAxle: "hex", rimAxleSize: 30 }));
    expect(rim.join(" | ")).toMatch(/bolts.*left out/);
    expect(rim.join(" | ")).toMatch(/axle's seat.*left out/);
    expect(wheelNotes(made("rim", { rimSpokes: 36, rimSpokeWidth: 60 })).join(" | ")).toMatch(/face is closed/);
    expect(mcpShapeSummary(made("rim")).wheelNotes?.join(" ")).toMatch(/needs supports under its face/);
    const tyre = wheelNotes(made("tyre", { tyreTread: "knobs", tyreTreadCount: 240, tyreTreadRows: 12, tyreRelief: 5 }));
    expect(tyre.join(" | ")).toMatch(/left smooth/);
    expect(tyre.join(" | ")).toMatch(/no room/);
    expect(wheelNotes(made("tyre", { tyreTread: "knobs", tyreTreadCount: 120, tyreTreadRows: 8, tyreText: "" })).join(" | ")).toMatch(/fine mesh/);
    // Every warning of both plans has its sentence.
    expect(wheelNotes(made("tyre", { wheelDesignation: "", wheelDiameter: 40, wheelRim: 39, wheelWidth: 10, tyreHollow: true, tyreWall: 30 })).every((note) => typeof note === "string" && note.length > 10)).toBe(true);
  });

  it("refuses over the AI bridge what the panel would not let be typed", () => {
    expect(() => validateWheelMcpParams("tyre", { wheelPreset: "truck", tyreTread: "mud", tyreTreadCount: 20, tyreHollow: false, tyreText: "" })).not.toThrow();
    expect(() => validateWheelMcpParams("tyre", { wheelPreset: "lorry" })).toThrow(/wheelPreset must be one of car, offRoad/);
    expect(() => validateWheelMcpParams("tyre", { tyreTreadCount: 500 })).toThrow(/tyreTreadCount must be a number from 3 to 240/);
    expect(() => validateWheelMcpParams("tyre", { wheelPlay: -2 })).toThrow(/wheelPlay must be a number from -1 to 2/);
    expect(() => validateWheelMcpParams("tyre", { tyreHollow: "yes" })).toThrow(/tyreHollow must be true or false/);
    expect(() => validateWheelMcpParams("tyre", { tyreText: 7 })).toThrow(/tyreText must be a text/);
    expect(() => validateWheelMcpParams("tyre", { rimSpokes: 5 })).toThrow(/rimSpokes is a setting of a rim, not of a tyre/);
    expect(() => validateWheelMcpParams("rim", { tyreCrown: 5 })).toThrow(/tyreCrown is a setting of a tyre, not of a rim/);
    expect(() => validateWheelMcpParams("rim", { wheelDesignation: "twenty inch" })).toThrow(/wheelDesignation is no tyre size/);
    expect(() => validateWheelMcpParams("rim", { wheelDesignation: "" })).not.toThrow();
    expect(() => validateWheelMcpParams("rim", { rimSpokes: null, tyreCrown: undefined })).not.toThrow();
  });

  it("hands an exact body to the CAD kernel, and a mesh where the tyre has too many blocks or letters", () => {
    const tyre = made("tyre");
    const part = cadModifierEnclosureForShape(tyre);
    expect(part?.kind).toBe("tyre");
    expect(part?.kind === "tyre" ? part.glyphs.length : 0).toBe([..."205/55R16"].length);
    expect(cadModifierEnclosureForShape(made("rim"))?.kind).toBe("rim");
    expect(cadModifierEnclosureForShape(made("tyre", { tyreText: "" }))?.kind).toBe("tyre");
    const many = made("tyre", { tyreTread: "knobs", tyreTreadCount: 120, tyreTreadRows: 8, tyreText: "" });
    expect(tyrePlan(many).blocks).toBeGreaterThan(TYRE_EXACT_MAX_BLOCKS);
    expect(cadModifierEnclosureForShape(many)).toBeNull();
    expect(cadModifierEnclosureForShape(made("tyre", { tyreText: "A".repeat(TYRE_EXACT_MAX_LETTERS + 1) }))).toBeNull();
    expect(localizedError("The tyre sewed into 2 shells")).toBe(MESSAGES_EN["error.solidNotValid"]);
    expect(localizedError("The rim came out as 2 solids")).toBe(MESSAGES_EN["error.solidNotValid"]);
    expect(localizedError("A block of the tyre's tread could not be sloped")).toBe(MESSAGES_EN["error.solidNotValid"]);
    expect(localizedError("The blocks of the tyre's tread could not be joined to it")).toBe(MESSAGES_EN["error.solidNotValid"]);
  });
});

describe("found in the review of #3302", () => {
  it("keeps sceneShape quick for every shape: the wheels' settings do not slow a box down", () => {
    const box = sceneShape({ name: "Box", kind: "box", color: "#fff", width: 10, depth: 10, height: 10 });
    const start = performance.now();
    for (let index = 0; index < 1000; index += 1) sceneShape(box);
    // About 20 ms; 6 seconds while the settings were spread inside the long list of fields.
    expect(performance.now() - start).toBeLessThan(1500);
    const rim = made("rim", { rimSpokes: 7 });
    expect(sceneShape(rim)).toMatchObject({ rimSpokes: 7 });
    expect(Object.keys(box).some((key) => (WHEEL_KEYS as string[]).includes(key))).toBe(false);
  });

  it("gives writing on a round sidewall its full height also where the sidewall stands out furthest", () => {
    const fields: WheelFields = { wheelDesignation: "", wheelDiameter: 100, wheelWidth: 60, wheelRim: 55, wheelRimWidth: 35, wheelFlange: 2, tyreTreadWidth: 55, tyreSidewall: 30, tyreRelief: 1, tyreText: "205/55 R16", tyreTextSize: 4, tyreInnerSide: true };
    const tyre = made("tyre", fields);
    const plan = tyrePlan(tyre);
    expect(plan.text!.to).toBeGreaterThan(60 / 2 + 1);
    const points = wheelTriangles("tyre", tyre);
    let low = Infinity;
    let high = -Infinity;
    for (let index = 1; index < points.length; index += 3) {
      low = Math.min(low, points[index]);
      high = Math.max(high, points[index]);
    }
    expect(high - low).toBeCloseTo(plan.height, 1);
    expect(high - low).toBeGreaterThan(61);
  });

  it("holds a scale named with a preset against that preset's wheel, as a new one is", () => {
    expect(() => validateWheelMcpParams("tyre", { wheelPreset: "tractor", wheelScale: 150 }, made("tyre"))).not.toThrow();
    const tractor = made("tyre", wheelPresetFields("tractor", "tyre"));
    expect(() => validateWheelMcpParams("tyre", { wheelPreset: "car", wheelScale: 160 }, tractor)).toThrow(/largest scale for it is 1:102.5/);
    // And a designation named with it against its own sizes, not the scale the old wheel had.
    for (const kind of ["tyre", "rim"] as const) {
      const small = made(kind, { ...wheelPresetFields("tractor", kind), wheelScale: 150 });
      expect(() => validateWheelMcpParams(kind, { wheelDesignation: "205/55 R16", wheelScale: 120 }, small)).toThrow(/largest scale for it is 1:102.5/);
      expect(() => validateWheelMcpParams(kind, { wheelDesignation: "205/55 R16", wheelScale: 100 }, small)).not.toThrow();
    }
  });
});
