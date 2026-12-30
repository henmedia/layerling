// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { MAGNET_POCKET_DEFAULTS, MAGNET_POCKET_START_GAPS, changeMagnetPocketSpec, magnetPocketMeasures, normalizeMagnetPocketSpec, type MagnetPocketSpec } from "@/lib/magnetPocket";
import { magnetInsertSpec, makeMagnetPocketHoles } from "@/lib/magnetPocketGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { measureThreadInsert, roundWallRimSag, type ThreadInsertFace } from "@/lib/threadInsertGeometry";

/*
 * A press fit for magnets without glue (the test prints in Discussion #2963): room below 0, and a 45-degree chamfer at
 * the pocket's opening. Cut in the kernel on a flat face and on a round wall.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: ManifoldToplevel;
const created: { delete?: () => void }[] = [];
let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = (await kernel.runtime) as ManifoldToplevel;
});

afterEach(() => {
  new Set(created.splice(0)).forEach((value) => value.delete?.());
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const keep = <T extends { delete?: () => void }>(value: T): T => {
  created.push(value);
  return value;
};
const solidOf = (shape: WorkplaneShape) => shapeToManifoldSolid(runtime, { ...shape, hole: false }, created as ManifoldSolid[])!;
const body = (extra: Partial<WorkplaneShape>) => ({ id: "block", name: "block", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height: 10, rotation: 0, ...extra }) as WorkplaneShape;
const areaOf = (shape: MagnetPocketSpec["shape"], width: number) => (shape === "hex" ? (Math.sqrt(3) / 2) * width ** 2 : Math.PI * (width / 2) ** 2);

/** The middle of a box's top face, `size` square. */
function faceOnTop(size = 30): ThreadInsertFace {
  const geometry = new THREE.BoxGeometry(size, 10, size).toNonIndexed();
  geometry.translate(0, 5, 0);
  const read = readHolePatternFace(Array.from(geometry.getAttribute("position").array as Float32Array), { x: 0, y: 10, z: 0 }, { x: 0, y: 1, z: 0 });
  if (!read.ok) throw new Error("no face");
  return read.face;
}

/** A spot half way up the wall of a cylinder standing on the plate. */
function faceOnWall(radius: number, height: number): ThreadInsertFace {
  const geometry = new THREE.CylinderGeometry(radius, radius, height, 128).toNonIndexed();
  geometry.translate(0, height / 2, 0);
  const read = readHolePatternFace(Array.from(geometry.getAttribute("position").array as Float32Array), { x: 0, y: height / 2, z: radius }, { x: 0, y: 0, z: 1 });
  if (!read.ok) throw new Error("no wall");
  return read.face as ThreadInsertFace;
}

/** How much of the block is gone in a thin slice `below` the top face. */
function goneAt(cut: ManifoldSolid, below: number) {
  const slice = keep(keep(cut as unknown as InstanceType<ManifoldToplevel["Manifold"]>).rotate([90, 0, 0]));
  return 30 * 30 - keep(slice.slice(10 - below)).area();
}

describe("a magnet pocket with a chamfered opening on a flat face", () => {
  it.each([
    ["round", true], ["round", false], ["hex", true], ["hex", false],
  ] as const)("%s, glue well %s: opens at 45 degrees and is straight below", async (shape, well) => {
    const spec = normalizeMagnetPocketSpec({ shape, diameter: 5.9, height: 2, gap: -0.05, well, chamfer: 0.5 });
    const measures = magnetPocketMeasures(spec);
    expect(measures.pocketDiameter).toBeCloseTo(5.8, 9);
    const built = await buildGroupedShapeFromSelection([body({}), ...makeMagnetPocketHoles(faceOnTop(), spec)], 500_000);
    const cut = solidOf(built.group!);
    expect(cut.status()).toBe("NoError");
    for (const [below, width] of [[0.01, 5.8 + 2 * 0.49], [0.25, 5.8 + 2 * 0.25], [0.55, 5.8], [2.15, 5.8]] as const) {
      expect(goneAt(cut, below) / areaOf(shape, width), `${below} mm below the face`).toBeCloseTo(1, 1.7);
    }
    expect(goneAt(cut, 2.3)).toBeCloseTo(well ? areaOf("round", measures.wellDiameter) : 0, 0);
    // The magnet does not go in without being pressed, which is what holds it.
    const magnet = keep(keep(runtime.Manifold.cylinder(1, 2.95, 2.95, 128)).transform([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 8, 0, 1]));
    expect(keep((cut as unknown as typeof magnet).intersect(magnet)).volume()).toBeGreaterThan(0.05);
  });

  it("without a chamfer the holes are the same shapes as before", () => {
    for (const shape of ["round", "hex"] as const) for (const well of [true, false]) {
      for (const hole of makeMagnetPocketHoles(faceOnTop(), normalizeMagnetPocketSpec({ shape, well }))) {
        expect([hole.flareTop, hole.flareChamfer, hole.screwHoleChamfer]).toEqual([undefined, undefined, undefined]);
      }
    }
    expect(magnetInsertSpec(MAGNET_POCKET_DEFAULTS)).toEqual({ name: "6 × 2", d3: 6.2, L: 2.2, W: 1 });
  });

  it("keeps a line of wall at the face beside the wider opening", () => {
    const wanted = (shape: "round" | "hex", chamfer: number) => measureThreadInsert(faceOnTop(), magnetInsertSpec(normalizeMagnetPocketSpec({ shape, chamfer }))).requiredWall;
    expect(wanted("round", 0.5)).toBe(1);
    expect(wanted("hex", 0.5)).toBe(1);
    expect(wanted("round", 1)).toBeCloseTo(1.4, 9);
    // At a hexagon's corners the chamfer reaches further out.
    expect(wanted("hex", 1)).toBeCloseTo(1.56, 9);
    const tight = faceOnTop(6.2 + 2 * 1.2);
    expect(measureThreadInsert(tight, magnetInsertSpec(normalizeMagnetPocketSpec({ chamfer: 0.5 }))).allowed).toBe(true);
    expect(measureThreadInsert(tight, magnetInsertSpec(normalizeMagnetPocketSpec({ chamfer: 1 })))).toMatchObject({ allowed: false, wallShort: true });
  });
});

describe("a magnet pocket with a chamfered opening on a round wall", () => {
  it.each([["round", true], ["round", false], ["hex", true], ["hex", false]] as const)("%s, glue well %s: chamfered at its sides too, and as deep as without", async (shape, well) => {
    const face = faceOnWall(10, 24);
    const pin = body({ kind: "cylinder", size: 20, width: 20, depth: 20, height: 24, sides: 128 });
    const cutWith = async (chamfer: number) => {
      const spec = normalizeMagnetPocketSpec({ shape, well, chamfer });
      const built = await buildGroupedShapeFromSelection([pin, ...makeMagnetPocketHoles(face, spec)], 500_000);
      return { solid: solidOf(built.group!) as unknown as InstanceType<ManifoldToplevel["Manifold"]>, spec };
    };
    const [plain, chamfered] = [await cutWith(0), await cutWith(0.5)];
    // Round the spot and a hair inside the wall: a group's corners are kept to a ten-thousandth, which leaves a skin that thin.
    const around = keep(keep(runtime.Manifold.cylinder(24, 9.99, 9.99, 128)).rotate([-90, 0, 0]));
    const room = keep(around.intersect(keep(keep(runtime.Manifold.cube([18, 14, 10])).translate([-9, 5, 0]))));
    const gone = keep(keep(plain.solid.subtract(chamfered.solid)).intersect(room));
    expect(gone.volume()).toBeGreaterThan(1);
    expect(keep(chamfered.solid.subtract(plain.solid)).volume()).toBeLessThan(0.05);
    // Straight up from the spot the chamfer reaches `chamfer` and the wall's fall further out; to the sides something is taken too.
    const widest = magnetPocketMeasures(chamfered.spec).pocketWidest / 2;
    const sag = roundWallRimSag(face, widest);
    const { max } = gone.boundingBox();
    const pocket = magnetPocketMeasures(chamfered.spec).pocketDiameter / 2;
    expect(max[0]).toBeGreaterThan(pocket + 0.2);
    expect(max[1] - 12).toBeLessThan((0.5 + sag) * (widest / pocket) + widest + 0.02);
    // Nothing is taken deeper than the chamfer below the wall at the rim, so the magnet's seat is untouched.
    const seat = keep(keep(runtime.Manifold.cube([18, 14, 5])).translate([-9, 5, 10 - sag - 0.5 - 0.02 - 5]));
    expect(keep(gone.intersect(seat)).volume()).toBeLessThan(0.05);
  });

  it("wants the wall for the wider opening near the end of the wall", () => {
    const spec = magnetInsertSpec(normalizeMagnetPocketSpec({ chamfer: 0.5 }));
    const face = faceOnWall(5.5, 24);
    const sag = roundWallRimSag(face, 3.1);
    const result = measureThreadInsert(face, spec);
    expect(result.requiredWall).toBeGreaterThanOrEqual(0.5 + sag + 0.4);
    expect(measureThreadInsert(face, magnetInsertSpec(normalizeMagnetPocketSpec({}))).requiredWall).toBe(1);
  });
});

describe("the magnet pocket window", () => {
  function open(start: MagnetPocketSpec = MAGNET_POCKET_DEFAULTS) {
    const given: MagnetPocketSpec[] = [];
    const noop = () => {};
    function Harness() {
      const [spec, setSpec] = useState(start);
      return createElement(MagnetPocketPanel, {
        targetName: "Box", spec, both: false, partner: { state: "none" }, partnerResult: null, result: null, ready: false, busy: false, made: 0, coordinates: null, corner: "bottomLeft",
        allCorners: false, cornersProblem: null, centerAvailable: false, onSpec: (next: MagnetPocketSpec) => { given.push(next); setSpec(next); }, onBoth: noop, onCoordinates: noop, onCorner: noop, onAllCorners: noop, onCenter: noop, onRepick: noop, onApply: noop, onCancel: noop,
      });
    }
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() => root!.render(createElement(Harness)));
    return given;
  }
  const field = (label: string) => Array.from(container!.querySelectorAll("label")).find((entry) => entry.textContent?.startsWith(label))!.querySelector("input")!;
  const type = (input: HTMLInputElement, text: string) => act(() => {
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

  it("takes room below 0 as it is typed", () => {
    const given = open();
    const gap = field("Room round the magnet");
    // A phone's number pad has no minus key.
    expect(gap.inputMode).toBe("text");
    for (const text of ["-", "-0", "-0.", "-0.0", "-0.05"]) type(gap, text);
    expect(gap.value).toBe("-0.05");
    expect(given.at(-1)!.gap).toBe(-0.05);
    act(() => gap.blur());
    expect(gap.value).toBe("-0.05");
    expect(container!.textContent).toContain("Pocket Ø 5.9 mm");
    type(gap, "-0");
    act(() => gap.blur());
    expect(gap.value).toBe("0");
  });

  it("tells of the press fit without glue with the hexagon only, beside the field and on its card", () => {
    const hint = "holds it without glue. Measure the magnet with a caliper first";
    open();
    expect(container!.innerHTML).not.toContain(hint);
    act(() => root!.unmount());
    container!.remove();
    open({ ...MAGNET_POCKET_DEFAULTS, shape: "hex", gap: -0.05 });
    expect(container!.textContent).toContain(hint);
  });

  it("asks for the shape right after the magnet's size, before the room that goes with it", () => {
    open();
    const text = container!.textContent!;
    const places = ["Magnet diameter", "Magnet height", "Pocket shape", "Room round the magnet", "Chamfer at the opening", "Glue well below"].map((label) => text.indexOf(label));
    expect(places[0]).toBeGreaterThan(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it("takes the chamfer and says what the opening comes to; Escape takes it back", () => {
    const given = open();
    const chamfer = field("Chamfer at the opening");
    expect(chamfer.value).toBe("0");
    expect(container!.textContent).not.toContain("Opening ");
    type(chamfer, "0.5");
    expect(given.at(-1)!.chamfer).toBe(0.5);
    expect(container!.textContent).toContain("Opening 7.2 mm wide, chamfer 0.5 mm");
    act(() => { chamfer.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(given.at(-1)!.chamfer).toBe(0);
    expect(chamfer.value).toBe("0");
  });

  it("updates the room field when the shape changes while a value is being typed", () => {
    const noop = () => {};
    function Harness() {
      const [spec, setSpec] = useState(MAGNET_POCKET_DEFAULTS);
      const [gaps, setGaps] = useState(MAGNET_POCKET_START_GAPS);
      return createElement(MagnetPocketPanel, {
        targetName: "Box", spec, both: false, partner: { state: "none" }, partnerResult: null, result: null, ready: false, busy: false, made: 0, coordinates: null, corner: "bottomLeft",
        allCorners: false, cornersProblem: null, centerAvailable: false,
        onSpec: (next: MagnetPocketSpec) => {
          const changed = changeMagnetPocketSpec(spec, next, gaps);
          setSpec(changed.spec);
          setGaps(changed.gaps);
        },
        onBoth: noop, onCoordinates: noop, onCorner: noop, onAllCorners: noop, onCenter: noop, onRepick: noop, onApply: noop, onCancel: noop,
      });
    }
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() => root!.render(createElement(Harness)));
    const gap = field("Room round the magnet");
    const radio = (name: string) => Array.from(container!.querySelectorAll<HTMLButtonElement>("[role=radio]")).find((b) => b.textContent === name)!;
    // Type into the gap field without blurring, then switch to Hexagon.
    type(gap, "0.2");
    act(() => radio("Hexagon").click());
    expect(gap.value).toBe("-0.05");
    // Type an incomplete minus sign while on Hexagon, then switch back to Round: round's 0.2 comes back.
    type(gap, "-");
    act(() => radio("Round").click());
    expect(gap.value).toBe("0.2");
  });
});
