// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DrillJigPanel } from "@/components/workplane/DrillJigPanel";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { DEFAULT_DRILL_JIG, normalizeDrillJig, planDrillJig, type DrillJigSettings } from "@/lib/drillJig";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { setLanguage } from "@/lib/i18n";
import { MAGNET_POCKET_DEFAULTS } from "@/lib/magnetPocket";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_SPOT_PATTERN, type SpotPattern } from "@/lib/spotPattern";
import { spotPatternState } from "@/lib/spotReport";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { measureThreadInsert, type ThreadInsertFace } from "@/lib/threadInsertGeometry";

/*
 * The windows of the thread insert, the magnet pocket and the drilling jig with several spots (Discussion #3241): one
 * spot is what they begin with, an arrangement brings its own fields, the box at the top names what does not fit and
 * where, and the button says how many are made.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const m3 = THREAD_INSERT_SIZES.find((size) => size.name === "M3")!;
const workspace = DEFAULT_WORKPLANE_WORKSPACE;
let root: Root | null = null;
let host: HTMLDivElement;

beforeAll(async () => {
  setLanguage("en");
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
});
function show(element: ReactElement) {
  act(() => root?.unmount());
  host?.remove();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}

function faceOf(geometry: THREE.BufferGeometry, point: [number, number, number], normal: [number, number, number]): ThreadInsertFace {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const [x, y, z] = point;
  const [nx, ny, nz] = normal;
  const read = readHolePatternFace(Float64Array.from(flat.getAttribute("position").array as Float32Array), { x, y, z }, { x: nx, y: ny, z: nz });
  if (!read.ok) throw new Error(read.reason);
  return read.face;
}
const top = (width = 80, depth = 40) => faceOf(new THREE.BoxGeometry(width, 20, depth), [0, 10, 0], [0, 1, 0]);
const pipeWall = () => faceOf(new THREE.CylinderGeometry(20, 20, 60, 128), [20 * Math.cos(Math.PI / 128) * Math.sin(Math.PI / 128), 0, 20 * Math.cos(Math.PI / 128) ** 2], [Math.sin(Math.PI / 128), 0, Math.cos(Math.PI / 128)]);
const noop = () => {};

function several(face: ThreadInsertFace, patch: Partial<SpotPattern> = {}, onPattern: (patch: Partial<SpotPattern>) => void = noop, oneFace = false) {
  return { state: spotPatternState(face, "bottomLeft", { ...DEFAULT_SPOT_PATTERN, ...patch }, m3, [], { oneFace }), workspace, onPattern };
}
function insertPanel(face: ThreadInsertFace, patch: Partial<SpotPattern> = {}, extra: Record<string, unknown> = {}) {
  return show(createElement(ThreadInsertPanel, {
    targetName: "Lid", workspace, size: "M3", custom: { diameter: 4, length: 5 }, spec: m3, ready: true, busy: false, made: 0, result: measureThreadInsert(face, m3),
    coordinates: { x: 40, y: 20 }, corner: "bottomLeft", centerAvailable: true, several: several(face, patch),
    onSize: noop, onCustom: noop, onCoordinates: noop, onCorner: noop, onCenter: noop, onRepick: noop, onApply: noop, onCancel: noop, onDrillJig: noop, ...extra,
  } as never));
}
const labels = (within: HTMLElement) => Array.from(within.querySelectorAll("[aria-label]"), (entry) => entry.getAttribute("aria-label"));
const select = (within: HTMLElement, option: string) => Array.from(within.querySelectorAll("select")).find((entry) => Array.from(entry.options).some((o) => o.value === option))!;
const button = (within: HTMLElement, text: string | RegExp) => Array.from(within.querySelectorAll("button")).find((entry) => (typeof text === "string" ? entry.textContent === text : text.test(entry.textContent ?? "")));
const box = (within: HTMLElement) => within.querySelector(".edge-modifier-target")!.textContent!;

describe("several spots in the thread insert window", () => {
  it("begins with one spot, and nothing of an arrangement in the way", () => {
    const panel = insertPanel(top());
    const arrangement = select(panel, "circle");
    expect(arrangement.value).toBe("single");
    expect(Array.from(arrangement.options, (option) => option.textContent)).toEqual(["One spot", "One in each of the four corners", "In a row", "In a circle", "Along the edge"]);
    expect(labels(panel)).not.toContain("Circle diameter");
    expect(panel.querySelector("input[type=checkbox]")).toBeNull();
    expect(button(panel, "Make hole")!.hasAttribute("disabled")).toBe(false);
  });

  it("asks for the arrangement that is chosen and says how many are made", () => {
    const given: Partial<SpotPattern>[] = [];
    const face = top();
    insertPanel(face, {}, { several: several(face, {}, (patch) => given.push(patch)) });
    act(() => { const field = select(host, "row"); field.value = "row"; field.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(given).toEqual([{ arrangement: "row" }]);
    const panel = insertPanel(face, { arrangement: "row", rowCount: 4 });
    expect(box(panel)).toContain("All 4 spots fit.");
    expect(button(panel, "Make 4 holes")!.hasAttribute("disabled")).toBe(false);
    for (const text of ["Direction", "Spacing", "The same on another side"]) expect(labels(panel), text).toContain(text);
    expect(insertPanel(face, { arrangement: "circle", circleDiameter: 24 }).textContent).toContain("Suggested: Ø");
    expect(insertPanel(face, { arrangement: "circle" }).textContent).not.toContain("Suggested:");
  });

  it("names the spots that do not fit, and leaves them out only when told", () => {
    const face = top();
    const wide: Partial<SpotPattern> = { arrangement: "row", rowCount: 5, rowBy: "spacing", rowSpacing: 19.5 };
    const blocked = insertPanel(face, wide);
    expect(box(blocked)).toContain("3 of 5 spots fit.");
    expect(box(blocked)).toMatch(/Wall too thin, .* of the .* needed: no. 1, 5/);
    expect(button(blocked, /^Make/)!.hasAttribute("disabled")).toBe(true);
    const left = insertPanel(face, { ...wide, leaveOut: true });
    expect(button(left, "Make 3 holes")!.hasAttribute("disabled")).toBe(false);
  });

  it("offers a round wall what it has", () => {
    const panel = insertPanel(pipeWall(), { arrangement: "circle", circleCount: 6 }, { coordinates: null });
    expect(Array.from(select(panel, "circle").options, (option) => option.textContent)).toEqual(["One spot", "In a row", "Round the wall"]);
    expect(labels(panel)).not.toContain("Middle of the circle");
    expect(button(panel, "Opposite side")).toBeTruthy();
    expect(button(panel, "Other faces")).toBeUndefined();
  });

  it("opens the drilling jig with these spots", () => {
    const open = vi.fn();
    const panel = insertPanel(top(), {}, { onDrillJig: open });
    act(() => button(panel, "Drilling jig for these spots")!.click());
    expect(open).toHaveBeenCalledOnce();
  });
});

describe("several magnet pockets", () => {
  it("take the same arrangements and count pockets", () => {
    const face = top();
    const panel = show(createElement(MagnetPocketPanel, {
      targetName: "Lid", spec: MAGNET_POCKET_DEFAULTS, both: false, partner: null, partnerResult: null, result: measureThreadInsert(face, m3), ready: true, busy: false, made: 0,
      coordinates: { x: 40, y: 20 }, corner: "bottomLeft", centerAvailable: true, several: several(face, { arrangement: "circle", circleCount: 3 }),
      onSpec: noop, onBoth: noop, onCoordinates: noop, onCorner: noop, onCenter: noop, onRepick: noop, onApply: noop, onCancel: noop,
    } as never));
    expect(select(panel, "circle").value).toBe("circle");
    expect(button(panel, "Make 3 pockets")!.hasAttribute("disabled")).toBe(false);
  });
});

describe("the drilling jig window", () => {
  function jigPanel(settings: Partial<DrillJigSettings> = {}, extra: Record<string, unknown> = {}) {
    const face = top();
    const used = normalizeDrillJig({ ...DEFAULT_DRILL_JIG, ...settings });
    const spots = several(face, { arrangement: "row" }, noop, true);
    const places = spots.state.spots.map((spot) => spot.at);
    return show(createElement(DrillJigPanel, {
      targetName: "Board", ready: true, busy: false, workspace, source: "spots", holeSizes: [], holeSize: null, coordinates: { x: 40, y: 20 }, extent: { width: 80, height: 40 }, corner: "bottomLeft",
      centerAvailable: true, several: spots, settings: used, plan: planDrillJig(face, places, used, null), count: places.length,
      onSource: noop, onHoleSize: noop, onCoordinates: noop, onCorner: noop, onCenter: noop, onSettings: noop, onSize: noop, onRepick: noop, onApply: noop, onCancel: noop, ...extra,
    } as never));
  }

  it("shows the drill of every size, and what the jig will be", () => {
    const panel = jigPanel();
    expect(Array.from(select(panel, "M3").options, (option) => option.textContent)).toContain("M3: drill Ø 3.4 mm");
    expect(box(panel)).toMatch(/3 guide holes Ø 3.6 mm, jig .* × .* × 18 mm/);
    expect(button(panel, "Two edges")!.getAttribute("aria-checked")).toBe("true");
    // A box offers no pin and no rim, and a jig lies on one side.
    expect(button(panel, "Pin in the opening")).toBeUndefined();
    expect(labels(panel)).not.toContain("The same on another side");
    const inches = jigPanel({}, { workspace: { ...workspace, units: "Imperial", scale: "1:1 (inches)" } });
    expect(Array.from(select(inches, "M3").options, (option) => option.textContent)).toContain("#8-32: drill Ø 0.177 in");
  });

  it("names the bushing the drill needs and makes the guides for it", () => {
    const panel = jigPanel({ bushing: true });
    expect(panel.textContent).toContain("For this drill DIN 179 has a bushing of Ø 7 mm, 8 / 12 / 16 mm long.");
    expect(box(panel)).toContain("3 guide holes Ø 7 mm");
  });

  it("takes the holes the face has, or says what is wrong", () => {
    const chosen = vi.fn();
    const panel = jigPanel({}, { source: "holes", holeSizes: [{ diameter: 4.5, count: 6 }, { diameter: 8, count: 2 }], holeSize: 4.5, onHoleSize: chosen });
    const sizes = select(panel, "8");
    expect(Array.from(sizes.options, (option) => option.textContent)).toEqual(["6 × Ø 4.5 mm", "2 × Ø 8 mm"]);
    act(() => { sizes.value = "8"; sizes.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(chosen).toHaveBeenCalledWith(8);
    // The arrangement belongs to new spots only.
    expect(select(panel, "circle")).toBeUndefined();
    const close = jigPanel({}, { plan: { problem: "close" } });
    expect(box(close)).toContain("The guide holes are too close together.");
    expect(button(close, "Make jig")!.hasAttribute("disabled")).toBe(true);
  });
});
