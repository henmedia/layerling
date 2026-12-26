import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { cadWorkerCouldNot, cadWorkerLostBody, CAD_WORKER_RESTARTED_MESSAGE } from "@/lib/cadModifierRuntime";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { isCutCableTag, outlineOffsetPlan } from "@/lib/outlineOffset";
import { CANNOT_HOLLOW_OUTWARD_MESSAGE } from "@/lib/shellLimits";
import { normalizeTagCable, tagCableCircle, tagCableThickness } from "@/lib/tagCable";
import { cableSectionRing, offsetCableSection } from "@/lib/tagCableOffset";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Sides only on a name tag with a cable channel goes through its outline too: the section of the whole offset, cut off
 * level with the old underside and top, as the CAD kernel cuts its own.
 */
const usb = normalizeTagCable({ diameter: 4, grip: 1, play: 0.2 })!;
const height = tagCableThickness(usb);
let runtime: Awaited<ReturnType<typeof getManifoldRuntime>>;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("apps/web/public") + "/").href);
  runtime = await getManifoldRuntime();
  await loadTextFonts();
}, 60_000);

const text = (extra: Partial<WorkplaneShape> = {}) => ({ id: "t", name: "A", kind: "text", text: "A", font: "Sans", color: "#2266cc", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 3.6, size: 20, height: 8, textPlate: true, textCable: usb, ...extra }) as WorkplaneShape;

describe("Audit gp35r2-g4: a name tag with a cable channel, sides only and walls outward", () => {
  it.each([[0.5, false], [1.2, false], [0.3, true]])("sides only by %f (shrunk: %s) is the whole offset's section cut off at the old height", (distance, shrink) => {
    const whole = offsetCableSection(usb, height + 2, distance, shrink, "round");
    const sides = offsetCableSection(usb, height + 2, distance, shrink, "round", true);
    if (!whole || whole === "gone" || !sides || sides === "gone") throw new Error("no section");
    expect(sides.height).toBeCloseTo(height + 2, 9);
    // The whole one stands on its own underside, lower or higher by the distance.
    const lift = shrink ? distance : -distance;
    const { middle } = tagCableCircle(usb);
    const widthAt = (section: typeof whole, y: number) => Math.min(...cableSectionRing(section).filter(([z, at]) => z > 0 && Math.abs(at - y) < 0.12).map(([z]) => z));
    expect(widthAt(sides, middle)).toBeCloseTo(widthAt(whole, middle - lift), 1);
    const top = (section: typeof whole) => Math.max(...cableSectionRing(section).map(([, y]) => y));
    expect(top(sides)).toBeCloseTo(top(whole) + lift, 6);
  });

  it("keeps the channel as it is where nothing is moved, and offers that for nothing else", () => {
    const same = offsetCableSection(usb, height, 0, true, "sharp", true);
    if (!same || same === "gone") throw new Error("no section");
    expect(same.open).toBe(true);
    expect(Math.max(...cableSectionRing(same).map(([, y]) => y))).toBeCloseTo(tagCableCircle(usb).middle + tagCableCircle(usb).radius * Math.SQRT2, 6);
    expect(offsetCableSection(usb, height, 0, true, "sharp")).toBeNull();
    expect(offsetCableSection(usb, height, 0, false, "sharp", true)).toBeNull();
  });

  it("keeps the guards: a channel through the top, one that took the underside, one out through the walls", () => {
    expect(offsetCableSection(usb, 3.5, 0.5, false, "round", true)).toBeNull();
    expect(outlineOffsetPlan(runtime, text({ depth: 2.5 }), 2.3, false, "round", true, true)).toBeNull();
    for (const distance of [0.5, 1.5, 2.3]) expect(outlineOffsetPlan(runtime, text(), distance, false, "round", true, true)).toBeNull();
    expect(outlineOffsetPlan(runtime, text({ depth: 12 }), 0.5, false, "round", true, true)).not.toBeNull();
    // Unless it is asked for, the kernel's alone as before.
    expect(outlineOffsetPlan(runtime, text({ depth: 12 }), 0.5, false, "round", true)).toBeNull();
  });

  it("knows a tag and nothing else by its letters and its channel: only that one gets the short limit", () => {
    const tag = text();
    const group = (...groupedShapes: WorkplaneShape[]) => ({ ...tag, kind: "mesh", text: undefined, textCable: undefined, groupedShapes }) as WorkplaneShape;
    expect(isCutCableTag(tag)).toBe(true);
    expect(isCutCableTag(group(text({ textCable: undefined }), tag))).toBe(true);
    expect(isCutCableTag(text({ textCable: undefined }))).toBe(false);
    expect(isCutCableTag(group(tag, { ...tag, kind: "box", text: undefined, textCable: undefined }))).toBe(false);
    // What the outlines have no body for keeps the time the kernel had.
    for (const other of [{ bevel: 1 }, { surfaceTexture: { pattern: "knurl" } as unknown as WorkplaneShape["surfaceTexture"] }, { taperTopWidth: 10 }]) {
      expect(isCutCableTag(text(other)), JSON.stringify(other)).toBe(false);
      expect(isCutCableTag(group(text({ textCable: undefined }), text(other))), JSON.stringify(other)).toBe(false);
    }
    expect(isCutCableTag(group(tag, text({ textCable: undefined, hole: true })))).toBe(false);
    expect(isCutCableTag({ ...group(tag, text({ textCable: undefined })), groupOperation: "difference" })).toBe(false);
  });

  it("knows whether the worker still holds the body after an error", () => {
    for (const message of ["Timed out waiting for the CAD worker; the worker was restarted", "The CAD kernel hit a memory fault and reset. Start the edge tool again; no page refresh is needed.", "The CAD kernel exposed an incomplete validation function and reset. Start the edge tool again; no page refresh is needed."]) expect(cadWorkerLostBody(new Error(message)), message).toBe(true);
    expect(cadWorkerLostBody(new Error(CANNOT_HOLLOW_OUTWARD_MESSAGE))).toBe(false);
  });

  it("tells a body the worker could not build from a request that was given up", () => {
    for (const message of [CANNOT_HOLLOW_OUTWARD_MESSAGE, "Timed out waiting for the CAD worker; the worker was restarted", "The CAD kernel hit a memory fault and reset."]) expect(cadWorkerCouldNot(new Error(message)), message).toBe(true);
    for (const message of ["The CAD worker was closed", CAD_WORKER_RESTARTED_MESSAGE]) expect(cadWorkerCouldNot(new Error(message)), message).toBe(false);
    expect(cadWorkerCouldNot("no")).toBe(false);
  });
});
