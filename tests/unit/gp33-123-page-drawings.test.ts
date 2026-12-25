import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { brailleTriangles } from "@/lib/brailleGeometry";
import { clearMergedPlainGroupContentCache, groupedShape, mergedPlainGroupMesh } from "@/lib/editorBooleans";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { forgetManifoldRuntime, loadedManifoldRuntime, manifoldFaults, manifoldGaveUpOn, onManifoldReady } from "@/lib/manifoldHandle";
import { paintedBodyMesh } from "@/lib/paintMesh";
import { importedShapeFromSvg } from "@/lib/svgImport";
import { loadTextFonts } from "@/lib/textFonts";
import { textDisplayGeometry } from "@/lib/textFill";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold } from "./breakManifold";

/*
 * Audit gp33-123 (Antigravity 25.12.2026, B1): once Manifold's memory gives out, the instance is dead. Its error was
 * taken for "this mesh is open" or "no such body", and the dead instance stayed for all that came after.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
beforeAll(async () => {
  setLanguage("en");
  await loadTextFonts();
});

const part = (id: string, extra: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "box", color: "#2b6cb0", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...extra,
} as WorkplaneShape);

/** Everything the page draws with the kernel and keeps, in two heights: the figure told is the same for both. */
const strokes = (): NonNullable<WorkplaneShape["paint"]> => [{ mode: "circle", color: "#ff0000", size: [20, 20, 20], point: [0, 10, 0], normal: [0, 1, 0], diameter: 6 } as never];
const crossing = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><path d="M2 2H18V18H2Z"/><path d="M10 10H28V28H10Z"/></svg>';
const crossed = (height: number) => ({ ...groupedShape([part("a", { height }), part("b", { x: 12, height })])!, id: "crossed" });
const drawings: Array<[string, (height: number) => unknown]> = [
  ["merged group", (height) => mergedPlainGroupMesh(crossed(height))?.faces.length ?? null],
  ["group in a group", (height) => mergedPlainGroupMesh({ ...groupedShape([crossed(height + 0.5), part("far", { x: 60, hidden: true })])!, id: "outer" })?.faces.length ?? null],
  ["text", (height) => textDisplayGeometry(part("text", { kind: "text", text: "#", font: "Multilanguage", textSize: 10, width: 10, depth: 10, height })).getAttribute("position").count],
  ["Braille", (height) => brailleTriangles({ brailleText: "ab", braillePlate: true, braillePlateThickness: height / 10 } as never).length],
  ["paint", (height) => paintedBodyMesh(part("painted", { paint: strokes(), elevation: height }))?.cuts ?? 0],
];

describe("what the page draws with the kernel", () => {
  beforeEach(() => {
    clearMergedPlainGroupContentCache();
    forgetManifoldRuntime();
    // A page: a lost kernel is loaded again by itself.
    vi.stubGlobal("window", { location: { href: "http://localhost/" }, dispatchEvent: () => true });
  });
  afterAll(() => vi.unstubAllGlobals());

  it.each(drawings)("%s is drawn as before once a fresh kernel is there", async (_name, draw) => {
    await getManifoldRuntime();
    const whole = draw(20);
    expect(whole).toBeGreaterThan(0);
    for (const at of [1, 2, 4]) {
      const before = manifoldFaults();
      breakManifold(await getManifoldRuntime(), at);
      const height = 20 + at;
      draw(height);
      // Loaded again by itself.
      await vi.waitFor(() => expect(loadedManifoldRuntime()).not.toBeNull());
      expect(draw(height), `broken at call ${at}`).toEqual(whole);
      expect(manifoldFaults()).toBe(before + 1);
    }
  });

  it("an SVG is read the plain way, and the next one with a fresh kernel", async () => {
    const { DOMParser, Element, SVGElement } = new JSDOM("").window;
    Object.entries({ DOMParser, Element, SVGElement }).forEach(([name, value]) => vi.stubGlobal(name, value));
    const whole = importedShapeFromSvg("a.svg", crossing);
    await getManifoldRuntime();
    const joined = importedShapeFromSvg("a.svg", crossing).importedMesh!.triangleCount;
    breakManifold(loadedManifoldRuntime()!, 2);
    expect(importedShapeFromSvg("a.svg", crossing).importedMesh!.triangleCount).toBe(whole.importedMesh!.triangleCount);
    await getManifoldRuntime();
    expect(importedShapeFromSvg("a.svg", crossing).importedMesh!.triangleCount).toBe(joined);
  });

  it("a body that breaks every kernel is given up after the second, not drawn and loaded for ever", async () => {
    const big = part("too-big", { paint: strokes() });
    const runtimes = new Set<unknown>();
    let plain = 0;
    const stop = onManifoldReady(() => {
      const known = runtimes.size;
      if (runtimes.add(loadedManifoldRuntime()).size === known || known > 10) return;
      if (!manifoldGaveUpOn(big.paint!)) breakManifold(loadedManifoldRuntime()!, 3);
      // As the viewport does: what stands there is drawn again with the new kernel.
      plain += paintedBodyMesh(big)?.cuts ? 0 : 1;
    });
    await getManifoldRuntime();
    await new Promise((done) => setTimeout(done, 500));
    stop();
    expect(runtimes.size).toBe(3);
    expect(plain).toBe(3);
    // The kernel it left alone serves the others.
    expect(loadedManifoldRuntime()).not.toBeNull();
    expect(paintedBodyMesh(part("painted", { paint: strokes() }))!.cuts).toBe(1);
  });
});
