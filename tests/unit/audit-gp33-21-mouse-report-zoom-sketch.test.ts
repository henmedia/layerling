import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createNavlibSketchModel } from "@/lib/navlibSketch";
import { noteSpaceMouseViewCamera, spaceMouseReportState, startSpaceMouseReport, stopSpaceMouseReport } from "@/lib/spaceMouseReport";
import type { SketchView } from "@/lib/sketchPointerControls";

/* The 3D mouse report took the zoom of the flat view, and every step on the sketch's sheet, for no movement (gp33-04, open). */

const still = { x: 0, y: 0, z: 0, w: 1 };
let clock = 0;
beforeEach(() => { clock = 1000; vi.spyOn(performance, "now").mockImplementation(() => clock); });
afterEach(() => { stopSpaceMouseReport(); vi.restoreAllMocks(); });
const result = () => { stopSpaceMouseReport(); return spaceMouseReportState().result!; };

describe("the zoom of a flat view", () => {
  it("counts as movement, with its rate in the file, and leaves degrees and millimetres alone", () => {
    startSpaceMouseReport(10);
    for (let frame = 0; frame <= 60; frame += 1) {
      clock = 1000 + frame * (1000 / 60);
      noteSpaceMouseViewCamera(still, { x: 0, y: 0, z: 0 }, 2 ** (Math.min(frame, 30) / 30));
    }
    clock = 2000;
    const { summary, data } = result();
    expect(summary.movingSeconds).toBeCloseTo(0.5, 2);
    expect(summary.zoomDoublingsPerSecond).toBeCloseTo(2, 1);
    expect(summary.turnDegPerSecond).toBe(0);
    expect(summary.moveMmPerSecond).toBe(0);
    expect(data.samples[0]).toHaveLength(5);
    expect(data.samples.at(-1)).toHaveLength(4);
  });

  it("changes nothing for the perspective view, whose zoom stays", () => {
    const run = (zoom?: number) => {
      clock = 1000;
      startSpaceMouseReport(10);
      for (let frame = 0; frame <= 60; frame += 1) {
        clock = 1000 + frame * (1000 / 60);
        noteSpaceMouseViewCamera(still, { x: frame * 0.2, y: 0, z: 0 }, zoom);
      }
      clock = 2000;
      return result();
    };
    const without = run();
    expect(run(1).data.samples).toEqual(without.data.samples);
    expect(without.data.samples.every((sample) => sample.length === 4)).toBe(true);
    expect(without.summary.moveMmPerSecond).toBeCloseTo(12, 1);
    expect(without.summary.zoomDoublingsPerSecond).toBe(0);
  });

  it("does not take the way from the 3D view to the sketch for a movement", () => {
    startSpaceMouseReport(10);
    noteSpaceMouseViewCamera(still, { x: 0, y: 0, z: 300 });
    clock += 500;
    noteSpaceMouseViewCamera(still, { x: 0, y: 0, z: 0 }, 1, "sketch");
    clock += 16;
    noteSpaceMouseViewCamera(still, { x: 1, y: 0, z: 0 }, 1, "sketch");
    const { data } = result();
    expect(data.samples).toEqual([[516, 16, 0, 1]]);
  });
});

describe("a leap of the zoom", () => {
  it.each([[1000, 0.001], [0.001, 1000], [1e-9, 1e9], [1, 0], [1, Infinity], [Number.NaN, 1]])("from %s to %s gives figures one can write down", (from, to) => {
    startSpaceMouseReport(10);
    noteSpaceMouseViewCamera(still, { x: 0, y: 0, z: 0 }, from, "flat");
    clock += 16;
    noteSpaceMouseViewCamera(still, { x: 0, y: 0, z: 0 }, to, "flat");
    const { summary, data } = result();
    for (const figure of [...Object.values(summary), ...data.samples.flat()]) expect(Number.isFinite(figure)).toBe(true);
    if (from > 0 && to > 0 && Number.isFinite(to)) expect(data.samples[0][4]! / (to / from)).toBeCloseTo(1, 4);
  });

  it("is none when the view changes between perspective and flat", () => {
    startSpaceMouseReport(10);
    noteSpaceMouseViewCamera(still, { x: 0, y: 0, z: 300 });
    clock += 16;
    noteSpaceMouseViewCamera(still, { x: 0, y: 0, z: 190 }, 2.5, "flat");
    clock += 16;
    noteSpaceMouseViewCamera(still, { x: 0, y: 0, z: 300 });
    const { summary, data } = result();
    expect(data.samples).toEqual([]);
    expect(summary.movingSeconds).toBe(0);
    const source = readFileSync(resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    expect(source).toContain('state.camera.zoom, state.camera instanceof THREE.OrthographicCamera ? "flat" : "3d");');
  });
});

describe("3DxWare's steps on the sketch's sheet", () => {
  const matrix = (x: number, y: number) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, 1000, 1];
  function sheet() {
    let view = { pan: { x: 0, z: 0 }, zoom: 1 } as SketchView;
    let held = false;
    const model = createNavlibSketchModel({
      view: () => view,
      setView: (next) => { view = next; },
      visibleHalf: () => ({ width: 100, height: 100 }),
      plate: () => ({ width: 400, depth: 400 }),
      held: () => held,
      motion: () => ({ speed: 0.25, invert: { shift: false, lift: false, zoom: false, tilt: false, twist: false } }),
      pointer: () => null,
    });
    return { model, view: () => view, hold: (on: boolean) => { held = on; } };
  }

  it("are noted both ways, as in the 3D view", () => {
    const { model, view, hold } = sheet();
    startSpaceMouseReport(10);
    model.write("motion", true);
    model.read("view.affine");
    model.write("view.affine", matrix(4, 0));
    const first = view().pan.x;
    // No read before it, and one the sheet does not take, which still counts for the next one's measure.
    model.write("view.affine", matrix(8, 0));
    hold(true);
    model.write("view.affine", matrix(12, 0));
    hold(false);
    model.read("view.affine");
    model.write("view.affine", matrix(12, 3));
    model.write("motion", false);
    model.write("motion", true);
    model.write("view.affine", matrix(12, 3));
    const { data, summary } = result();
    expect(data.frames).toHaveLength(4);
    expect(data.frames[0]).toMatchObject({ readFirst: true, fromPage: { deg: 0, mm: 4 }, fromItsLast: null });
    expect(data.frames[0].applied.mm).toBeCloseTo(first, 3);
    expect(data.frames[1].readFirst).toBe(false);
    expect(data.frames[1].fromItsLast).toEqual({ deg: 0, mm: 4 });
    expect(data.frames[2].fromItsLast).toEqual({ deg: 0, mm: 3 });
    expect(data.frames[3].fromItsLast).toBeNull();
    expect(summary.driverFramesReadFirst).toBe(2);
  });

  it("move the sheet the same while recording", () => {
    const places = [false, true].map((recording) => {
      const { model, view } = sheet();
      if (recording) startSpaceMouseReport(10);
      for (let step = 1; step <= 50; step += 1) model.write("view.affine", matrix(step * 3, Math.sin(step) * 20));
      stopSpaceMouseReport();
      return view();
    });
    expect(places[1]).toEqual(places[0]);
  });
});
