import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { fitTestShape } from "@/lib/fitTest";
import { setLanguage } from "@/lib/i18n";
import { bodyOverhang } from "@/lib/overhangFigures";
import { checkLayers } from "@/lib/layerCheck";
import { checkPrint } from "@/lib/printCheck";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Issue #1633: the print check of a fit test whose pin stands on a breakaway base warned about overhangs (90°, about
 * 13 mm²) and thin walls (0.2 mm) on the pin. Both are the base, made so on purpose: the pin's foot hangs 0.3 mm over
 * the socket's floor, held by the nub, and that floor is one layer thick. The check leaves them out; the same pin
 * without its mark still shows them, so it is the mark that does it and not a blind spot.
 */

const LIMIT = 250_000;
let pin: WorkplaneShape;

beforeAll(async () => {
  await setLanguage("en", false);
  const based = await fitTestShape(LIMIT, "en-US", { base: true });
  pin = based.groupedShapes![1];
}, 300_000);

describe("the print check of a pin on a breakaway base (#1633)", () => {
  it("marks the fit test's pin as standing on a breakaway base", () => {
    expect(pin.breakawayBase).toBe(true);
  });

  it("finds no overhang on it, though the same pin without the mark has its foot over the socket", () => {
    const marked = bodyOverhang(pin, 45);
    expect(marked.areaMm2).toBe(0);
    expect(marked.steepestDegrees ?? 0).toBeLessThan(45);
    const unmarked = bodyOverhang({ ...pin, breakawayBase: undefined }, 45);
    expect(unmarked.areaMm2).toBeGreaterThan(5);
    expect(unmarked.steepestDegrees).toBeCloseTo(90, 0);
  });

  it("finds neither an overhang nor a thin wall on it in the print check", async () => {
    const result = await checkPrint([pin], { nozzle: 0.4 });
    expect(result.overhang.areaMm2).toBe(0);
    expect(result.thinWalls?.places ?? []).toEqual([]);
    const unmarked = await checkPrint([{ ...pin, breakawayBase: undefined }], { nozzle: 0.4 });
    expect(unmarked.overhang.areaMm2).toBeGreaterThan(5);
    expect(unmarked.thinWalls?.places.length ?? 0).toBeGreaterThan(0);
    expect(Math.min(...unmarked.thinWalls!.places.map((place) => place.thinnestMm))).toBeLessThan(0.25);
  }, 300_000);

  it("finds no overhang on its foot in the layer check either, at any layer height (gp55-21)", async () => {
    for (const layerHeight of [0.1, 0.15, 0.2, 0.28, 0.3]) for (const patch of [{}, { rotation: 33, x: 300 }]) {
      const overhangs = async (shape: WorkplaneShape) => (await checkLayers([shape], { layerHeight })).findings.filter(({ kind }) => kind !== "adhesion" && kind !== "thinWall").map(({ kind, layerFrom }) => `${kind} ${layerFrom}`);
      expect(await overhangs({ ...pin, ...patch }), `layers of ${layerHeight}`).toEqual([]);
      // Without the mark it is one, and what hangs over further up still is with it.
      expect(await overhangs({ ...pin, ...patch, breakawayBase: undefined }), `unmarked, layers of ${layerHeight}`).toHaveLength(1);
    }
    const cap = canonicalizeShape({ id: "cap", name: "cap", kind: "box", color: "#d97813", x: pin.x, z: pin.z, elevation: 12, rotation: 0, width: 14, depth: 9, size: 14, height: 3, locked: false, hidden: false } as WorkplaneShape);
    expect((await checkLayers([pin, cap])).findings.filter(({ kind }) => kind === "overhang" || kind === "unsupported").length).toBeGreaterThan(0);
  }, 300_000);

  describe("leaves out the foot alone, not what hangs beside it (gp55-21)", () => {
    const LAYERS = [0.1, 0.15, 0.2, 0.28, 0.3];
    const box = (id: string, x: number, elevation: number, width: number, depth: number, height: number) => canonicalizeShape({
      id, name: id, kind: "box", color: "#d97813", x, z: pin.z, elevation, rotation: 0, width, depth, size: width, height, locked: false, hidden: false,
    } as WorkplaneShape);
    const hangs = async (shapes: WorkplaneShape[], layerHeight: number) => (await checkLayers(shapes, { layerHeight })).findings
      .filter(({ kind }) => kind === "overhang" || kind === "unsupported" || kind === "bridge");
    const joined = async (...shapes: WorkplaneShape[]) => ({ ...(await buildGroupedShapeFromSelection(shapes, 2_000_000)).group!, breakawayBase: true });

    it.each([0.3, 0.5, 0.6])("finds a tab on the same body whose underside is at %s mm", async (at) => {
      const body = await joined(pin, box("tab", pin.x + 8, at, 6, 4, 2));
      for (const layerHeight of LAYERS) {
        const found = await hangs([body], layerHeight);
        expect(found, `layers of ${layerHeight}`).toHaveLength(1);
        // The tab alone: 5.9 mm by 4 mm stand out past the base's wall. The foot is no part of it.
        expect(found[0].areaMm2, `layers of ${layerHeight}`).toBeGreaterThan(20);
        expect(found[0].areaMm2, `layers of ${layerHeight}`).toBeLessThan(24.5);
        expect(found[0].point[0], `layers of ${layerHeight}`).toBeGreaterThan(pin.x + 5.1);
      }
    }, 300_000);

    it.each([0.5, 0.6])("finds the cap of another part between two pins, its underside at %s mm", async (at) => {
      const pins = await joined(pin, { ...pin, id: "pin2", x: pin.x + 30 });
      const middle = pin.x + 15;
      for (const layerHeight of LAYERS) {
        expect(await hangs([pins], layerHeight), `pins alone, layers of ${layerHeight}`).toEqual([]);
        const found = await hangs([pins, box("pillar", middle, 0, 2, 4, at), box("cap", middle, at, 8, 4, 2)], layerHeight);
        expect(found.length, `layers of ${layerHeight}`).toBeGreaterThan(0);
        for (const { point, rect } of found.map((finding) => ({ ...finding, rect: finding.box }))) {
          expect(point[0]).toBeCloseTo(middle, 0);
          expect(rect.min[0]).toBeGreaterThan(middle - 4.1);
        }
      }
    }, 300_000);

    it("finds a place the foot and a tab through the socket's wall make together", async () => {
      const body = await joined(pin, box("tab", pin.x + 5.5, 0.6, 11, 2, 2));
      for (const layerHeight of LAYERS) expect((await hangs([body], layerHeight)).length, `layers of ${layerHeight}`).toBeGreaterThan(0);
    }, 300_000);
  });
});
