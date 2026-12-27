import manifoldModule from "manifold-3d";
import type { ManifoldToplevel } from "manifold-3d";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { forgetManifoldRuntime, loadedManifoldRuntime, manifoldGaveUpOn, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { clearPaintedMeshCache, paintedBodyMesh, paintSideLasso } from "@/lib/paintMesh";
import { normalizePicturePaint, pictureAreas, picturePaintSteps, preparePicturePaint } from "@/lib/picturePaint";
import type { RasterPixels } from "@/lib/rasterTrace";
import { referenceImageShape } from "@/lib/referenceImage";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
});

beforeEach(() => {
  clearPaintedMeshCache();
  rememberManifoldRuntime(kernel);
});

afterEach(() => {
  rememberManifoldRuntime(kernel);
});

function box(id: string): WorkplaneShape {
  return sceneShape({ id, name: id, kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10 });
}

describe("Audit gp39-12: picturePaintSteps stops calling a dead Manifold runtime after a mid-run fault", () => {
  it("falls back to whole faces without re-entering Manifold on subsequent strokes and records fault on painted.paint", () => {
    // Prepare a picture with a single colour split into two outlines on the same colour.
    const w = 40, h = 40;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const on = (x >= 4 && x <= 14 && y >= 4 && y <= 35) || (x >= 25 && x <= 35 && y >= 4 && y <= 35);
        data.set(on ? [220, 20, 20, 255] : [255, 255, 255, 255], i);
      }
    }
    const pixels: RasterPixels = { width: w, height: h, data };
    const plate = referenceImageShape(
      { dataUrl: "data:image/png;base64,", mimeType: "image/png", pixelWidth: w, pixelHeight: h },
      "Logo",
      "logo",
      20,
    ) as WorkplaneShape & { imagePlate: NonNullable<WorkplaneShape["imagePlate"]> };
    const prep = preparePicturePaint(kernel, { ...plate, elevation: 30 }, pictureAreas(pixels, normalizePicturePaint({ background: false, colors: 2 })));

    // Wrap runtime so CrossSection still works for outlinesIn, but Manifold constructor throws a WASM RuntimeError
    // on the first stroke (simulating OOM/trap inside Manifold cut) and counts how many times Manifold is entered.
    let manifoldCalls = 0;
    const faultyRuntime = new Proxy(kernel, {
      get(target, prop, receiver) {
        if (prop === "Manifold") {
          return new Proxy(target.Manifold, {
            construct() {
              manifoldCalls += 1;
              const err = new Error("memory access out of bounds");
              err.name = "RuntimeError";
              throw err;
            },
          });
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as unknown as ManifoldToplevel;

    // Force two separate outlines in one colour by creating a second colour entry with the same single CrossSection?
    // Even simpler: use a shape with two separate strokes via two outlines by testing a 1-colour prep whose
    // outlinesIn yields >= 2 strokes (e.g., > PAINT_MAX_OUTLINE_POINTS) OR verify directly with appendPaintStrokeOnMesh.
    // Here we make a real serrated single colour (> 400 vertices) so outlinesIn splits it into >= 2 strokes in ONE colour.
    prep.release();

    // Build a jagged 1-colour CrossSection with > 420 points so outlinesIn splits it into multiple strokes within 1 colour.
    const ring: Array<[number, number]> = [];
    const n = 220;
    for (let i = 0; i < n; i += 1) {
      const x = -8 + (16 * i) / (n - 1);
      ring.push([x, i % 2 === 0 ? -8 : -7.4]);
    }
    for (let i = n - 1; i >= 0; i -= 1) {
      const x = -8 + (16 * i) / (n - 1);
      ring.push([x, i % 2 === 0 ? 8 : 7.4]);
    }
    const section = new kernel.CrossSection([ring], "NonZero");
    const lasso = paintSideLasso("top", [[-10, -10], [10, -10], [10, 10], [-10, 10]]);
    const fakePrep = {
      areas: { width: 1, height: 1, labels: new Int16Array([0]), palette: ["#dc1414"], background: -1 },
      view: lasso.view,
      flip: 1 as const,
      pixel: [1, 1] as [number, number],
      colors: [{ color: "#dc1414", section }],
      release: () => section.delete(),
    };

    try {
      rememberManifoldRuntime(faultyRuntime);
      const target = box("b1");
      // First fault inside stroke 1 drops the runtime; subsequent strokes in the same colour must NOT re-enter Manifold.
      const steps = picturePaintSteps(faultyRuntime, fakePrep, target);
      let res = steps.next();
      while (!res.done) res = steps.next();
      const painted = res.value;

      expect(painted?.paint?.length ?? 0).toBeGreaterThanOrEqual(2);
      expect(loadedManifoldRuntime()).toBeNull();
      // Stroke 1 trapped once (losing the kernel); stroke 2..N must NOT call the dead Manifold runtime again.
      expect(manifoldCalls).toBe(1);
      // And the fault must be recorded against the real painted.paint array, not a discarded temporary copy:
      // one more fault on painted.paint (with a fresh faulty runtime) reaches the 2-fault give-up threshold.
      expect(painted?.paint).toBeDefined();
      expect(manifoldGaveUpOn(painted!.paint!)).toBe(false);
      rememberManifoldRuntime(faultyRuntime);
      paintedBodyMesh(painted!);
      expect(manifoldGaveUpOn(painted!.paint!)).toBe(true);
    } finally {
      fakePrep.release();
      forgetManifoldRuntime();
    }
  });
});
