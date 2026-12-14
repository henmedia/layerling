// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import {
  finishingWasherLimits,
  finishingWasherMeasures,
} from "@/lib/finishingWasherGeometry";
import {
  MAX_GEAR_HELIX_ANGLE,
  MAX_GEAR_HELIX_QUALITY,
  MAX_GEAR_PRESSURE_ANGLE,
  MAX_GEAR_TEETH,
  MIN_GEAR_HELIX_ANGLE,
  MIN_GEAR_HELIX_QUALITY,
  MIN_GEAR_PRESSURE_ANGLE,
  MIN_GEAR_TEETH,
  gearCenterHoleLimits,
  gearModuleOf,
  gearSizeForModule,
  minGearModule,
  normalizeGearBacklash,
  normalizeGearRim,
  normalizeGearToothSize,
  normalizeGearToothWidth,
} from "@/lib/gearGeometry";
import {
  MIN_KNURL_DIAMETER,
  MIN_KNURL_HEIGHT,
  knurlSettings,
} from "@/lib/knurlGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { t } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function makeShape(kind: WorkplaneShape["kind"], overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `test-${kind}`,
    kind,
    name: kind,
    color: "#3b82f6",
    size: 40,
    width: 40,
    depth: 40,
    height: 40,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    ...overrides,
  };
}

function renderInspector(shape: WorkplaneShape, onUpdate = vi.fn()) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      createElement(ShapeInspector, {
        shape,
        snap: 1,
        snapOpen: false,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onUpdate,
        onSnapChange: vi.fn(),
        onSnapOpenChange: vi.fn(),
      }),
    );
  });
  return { container: host, onUpdate };
}

function findFieldById(container: HTMLElement, id: string) {
  const row = container.querySelector<HTMLLabelElement>(`label.range-property[data-property="${id}"]`);
  if (!row) throw new Error(`Field not found: ${id}`);
  const textInput = row.querySelector<HTMLInputElement>('input[type="text"]');
  const rangeInput = row.querySelector<HTMLInputElement>('input[type="range"]');
  if (!textInput || !rangeInput) throw new Error(`Inputs not found for: ${id}`);
  return { textInput, rangeInput };
}

function commitText(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    input.focus();
  });
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    input.blur();
  });
}

describe("ShapeInspector limits match shape generators (gp2-zb-a)", () => {
  describe("finishingWasher", () => {
    it("binds screwHoleShaft and screwHoleHead min/max and onChange clamps to finishingWasherLimits", () => {
      for (const dims of [
        { width: 13.4, height: 3.95, screwHoleShaft: 4.5, screwHoleHeadDepth: 2.45, screwHoleAngle: 90 },
        { width: 0.6, height: 0.4, screwHoleShaft: 0.2, screwHoleHeadDepth: 0.1, screwHoleAngle: 120 },
        { width: 20, height: 1.2, screwHoleShaft: 5, screwHoleHeadDepth: 0.5, screwHoleAngle: 60 },
      ]) {
        const shape = makeShape("finishingWasher", {
          size: dims.width,
          width: dims.width,
          depth: dims.width,
          height: dims.height,
          screwHoleShaft: dims.screwHoleShaft,
          screwHoleHeadDepth: dims.screwHoleHeadDepth,
          screwHoleAngle: dims.screwHoleAngle,
        });
        const limits = finishingWasherLimits(dims);
        const { container, onUpdate } = renderInspector(shape);

        const shaftField = findFieldById(container, "screwHoleShaft");
        const headField = findFieldById(container, "screwHoleHead");
        expect(Number(shaftField.rangeInput.min)).toBeCloseTo(limits.shaft.min, 5);
        expect(Number(shaftField.rangeInput.max)).toBeCloseTo(limits.shaft.max, 5);
        expect(Number(headField.rangeInput.min)).toBeCloseTo(limits.head.min, 5);
        expect(Number(headField.rangeInput.max)).toBeCloseTo(limits.head.max, 5);

        // Generator agrees at both edges of shaft and head
        const minShaftBuilt = finishingWasherMeasures({ ...dims, screwHoleShaft: limits.shaft.min });
        const maxShaftBuilt = finishingWasherMeasures({ ...dims, screwHoleShaft: limits.shaft.max });
        expect(minShaftBuilt.shaft * 2).toBeCloseTo(limits.shaft.min, 5);
        expect(maxShaftBuilt.shaft * 2).toBeCloseTo(limits.shaft.max, 5);

        const minHeadBuilt = finishingWasherMeasures({ ...dims, screwHoleHeadDepth: limits.seatDepth.min });
        const maxHeadBuilt = finishingWasherMeasures({ ...dims, screwHoleHeadDepth: limits.seatDepth.max });
        expect(minHeadBuilt.seat * 2).toBeCloseTo(limits.head.min, 5);
        expect(maxHeadBuilt.seat * 2).toBeCloseTo(limits.head.max, 5);

        // Typing past max clamps to generator limits
        commitText(shaftField.textInput, "999");
        expect(onUpdate).toHaveBeenCalled();
        expect(onUpdate.mock.calls[0][0].screwHoleShaft).toBeCloseTo(limits.shaft.max, 5);

        onUpdate.mockClear();
        commitText(headField.textInput, "999");
        expect(onUpdate).toHaveBeenCalled();
        const patchedHead = finishingWasherMeasures({ ...dims, screwHoleHeadDepth: onUpdate.mock.calls[0][0].screwHoleHeadDepth });
        expect(patchedHead.seat * 2).toBeCloseTo(limits.head.max, 5);

        act(() => root?.unmount());
        host?.remove();
        root = null;
        host = null;
      }
    });
  });

  describe("knurl", () => {
    it("binds diameter.min and height.min to knurlSettings minimums", () => {
      const shape = makeShape("knurl", { size: 20, width: 20, depth: 20, height: 15 });
      const { container, onUpdate } = renderInspector(shape);

      const diameterField = findFieldById(container, "diameter");
      const heightField = findFieldById(container, "height");
      expect(Number(diameterField.rangeInput.min)).toBe(MIN_KNURL_DIAMETER);
      expect(Number(heightField.rangeInput.min)).toBe(MIN_KNURL_HEIGHT);

      // Edge values match what knurlSettings builds
      const atEdges = knurlSettings({ width: MIN_KNURL_DIAMETER, height: MIN_KNURL_HEIGHT });
      expect(atEdges.diameter).toBe(MIN_KNURL_DIAMETER);
      expect(atEdges.height).toBe(MIN_KNURL_HEIGHT);

      commitText(diameterField.textInput, "0.01");
      expect(onUpdate.mock.calls[0][0].width).toBe(MIN_KNURL_DIAMETER);

      onUpdate.mockClear();
      commitText(heightField.textInput, "0.01");
      expect(onUpdate.mock.calls[0][0].height).toBe(MIN_KNURL_HEIGHT);
    });
  });

  describe("gear", () => {
    it("derives gearModule.min consistently with gearModuleOf / gearSizeForModule across gear types", () => {
      const variants: Partial<WorkplaneShape>[] = [
        { gearType: "spur", gearProfile: "involute", teeth: 12, width: 28, depth: 28 },
        { gearType: "spur", gearProfile: "round", teeth: 6, width: 14.4, depth: 14.4 },
        { gearType: "internal", gearProfile: "involute", teeth: 20, gearRim: 3, width: 51, depth: 51 },
        { gearType: "rack", gearProfile: "involute", teeth: 10, width: 62.83, depth: 12 },
        { gearType: "worm", gearProfile: "involute", wormStarts: 1, wormDiameterFactor: 6, width: 16, depth: 16 },
        { gearType: "wormWheel", gearProfile: "involute", teeth: 6, wormThroated: false, width: 16, depth: 16 },
      ];
      for (const variant of variants) {
        const shape = makeShape("gear", variant);
        const expectedMin = minGearModule(shape);
        expect(expectedMin).toBeLessThan(0.3);

        // Round-trip at the minimum edge: building at expectedMin produces a shape whose module is expectedMin
        const minSize = gearSizeForModule(expectedMin, shape);
        expect(gearModuleOf({ ...shape, ...minSize })).toBeCloseTo(expectedMin, 6);

        const { container, onUpdate } = renderInspector(shape);
        const moduleField = findFieldById(container, "gearModule");
        expect(Number(moduleField.rangeInput.min)).toBeCloseTo(expectedMin, 6);

        // Typing a small valid module below 0.3 (e.g. 0.15) is accepted without clamping to 0.3
        commitText(moduleField.textInput, "0.15");
        expect(onUpdate).toHaveBeenCalled();
        const patch = onUpdate.mock.calls[0][0];
        expect(gearModuleOf({ ...shape, ...patch })).toBeCloseTo(0.15, 5);

        act(() => root?.unmount());
        host?.remove();
        root = null;
        host = null;
      }
    });

    it("normalizes typed gear fields in onChange without mutating existing shapes on open", () => {
      // Involute helical gear
      const helical = makeShape("gear", {
        gearType: "helical",
        gearProfile: "involute",
        teeth: 12,
        width: 28,
        depth: 28,
        height: 10,
        gearPressureAngle: 45, // intentionally out-of-range in saved design
      });
      const { container, onUpdate } = renderInspector(helical);
      // Opening an existing shape does not call onUpdate
      expect(onUpdate).not.toHaveBeenCalled();

      commitText(findFieldById(container, "teeth").textInput, "999");
      expect(onUpdate.mock.calls[0][0].teeth).toBe(MAX_GEAR_TEETH);

      onUpdate.mockClear();
      commitText(findFieldById(container, "teeth").textInput, "2");
      expect(onUpdate.mock.calls[0][0].teeth).toBe(MIN_GEAR_TEETH);

      onUpdate.mockClear();
      commitText(findFieldById(container, "gearPressureAngle").textInput, "80");
      expect(onUpdate.mock.calls[0][0].gearPressureAngle).toBe(MAX_GEAR_PRESSURE_ANGLE);

      onUpdate.mockClear();
      commitText(findFieldById(container, "gearPressureAngle").textInput, "5");
      expect(onUpdate.mock.calls[0][0].gearPressureAngle).toBe(MIN_GEAR_PRESSURE_ANGLE);

      onUpdate.mockClear();
      commitText(findFieldById(container, "gearBacklash").textInput, "9");
      expect(onUpdate.mock.calls[0][0].gearBacklash).toBeCloseTo(normalizeGearBacklash(9, gearModuleOf(helical)), 5);

      onUpdate.mockClear();
      commitText(findFieldById(container, "helixAngle").textInput, "80");
      expect(onUpdate.mock.calls[0][0].helixAngle).toBe(MAX_GEAR_HELIX_ANGLE);

      onUpdate.mockClear();
      commitText(findFieldById(container, "helixAngle").textInput, "-80");
      expect(onUpdate.mock.calls[0][0].helixAngle).toBe(MIN_GEAR_HELIX_ANGLE);

      onUpdate.mockClear();
      commitText(findFieldById(container, "quality").textInput, "99");
      expect(onUpdate.mock.calls[0][0].helixQuality).toBe(MAX_GEAR_HELIX_QUALITY);

      onUpdate.mockClear();
      commitText(findFieldById(container, "quality").textInput, "1");
      expect(onUpdate.mock.calls[0][0].helixQuality).toBe(MIN_GEAR_HELIX_QUALITY);

      onUpdate.mockClear();
      const holeLimits = gearCenterHoleLimits(28, 28, undefined, helical);
      commitText(findFieldById(container, "centerHole").textInput, "999");
      expect(onUpdate.mock.calls[0][0].centerHoleSize).toBeCloseTo(holeLimits.max, 5);
    });

    it("normalizes simple toothSize/toothWidth, bevelHelixAngle, ringRackHelixAngle and gearRim", () => {
      // Simple spur gear
      const simple = makeShape("gear", {
        gearType: "spur",
        gearProfile: "simple",
        teeth: 12,
        width: 30,
        depth: 30,
        height: 10,
      });
      const r1 = renderInspector(simple);
      commitText(findFieldById(r1.container, "toothSize").textInput, "99");
      expect(r1.onUpdate.mock.calls[0][0].toothSize).toBeCloseTo(normalizeGearToothSize(99, 30, 30), 5);
      r1.onUpdate.mockClear();
      commitText(findFieldById(r1.container, "toothWidth").textInput, "99");
      expect(r1.onUpdate.mock.calls[0][0].toothWidth).toBeCloseTo(normalizeGearToothWidth(99, 30, 30, 12), 5);
      act(() => root?.unmount());
      host?.remove();

      // Bevel gear
      const bevel = makeShape("gear", { gearType: "bevel", gearProfile: "involute", teeth: 16, width: 36, depth: 36, height: 12 });
      const r2 = renderInspector(bevel);
      commitText(findFieldById(r2.container, "bevelHelixAngle").textInput, "80");
      expect(r2.onUpdate.mock.calls[0][0].bevelHelixAngle).toBe(MAX_GEAR_HELIX_ANGLE);
      act(() => root?.unmount());
      host?.remove();

      // Internal ring gear
      const ring = makeShape("gear", { gearType: "internal", gearProfile: "involute", teeth: 24, gearRim: 3, width: 59, depth: 59, height: 10 });
      const r3 = renderInspector(ring);
      commitText(findFieldById(r3.container, "ringRackHelixAngle").textInput, "-80");
      expect(r3.onUpdate.mock.calls[0][0].ringRackHelixAngle).toBe(MIN_GEAR_HELIX_ANGLE);
      r3.onUpdate.mockClear();
      commitText(findFieldById(r3.container, "gearRim").textInput, "999");
      expect(r3.onUpdate.mock.calls[0][0].gearRim).toBe(normalizeGearRim(999));
    });
  });

  describe("vase", () => {
    it("shows insertStandoff only for pflanze (not bewaesserung) and lidGrip only for schraube (not stuelp/schnapp)", () => {
      const renderVaseParts = (vase: Record<string, unknown>) => {
        const shape = makeShape("vase", { width: 80, depth: 80, height: 120, vase });
        const { container } = renderInspector(shape);
        const toggle = container.querySelector<HTMLButtonElement>(`button[aria-controls="vase-parts-${shape.id}"]`);
        expect(toggle).not.toBeNull();
        if (toggle!.getAttribute("aria-expanded") !== "true") {
          act(() => {
            toggle!.click();
          });
        }
        return container.querySelector<HTMLElement>(`#vase-parts-${shape.id}`)!;
      };

      const hasLidGrip = (el: HTMLElement) => Array.from(el.querySelectorAll("label.check-property")).some((row) => row.textContent?.includes(t("prop.vaseLidGrip")));

      const plant = renderVaseParts({ body: "hohl", insertMode: "pflanze", lidMode: "schraube" });
      expect(plant.querySelector('[data-property="vaseParts.insertStandoff"]')).not.toBeNull();
      expect(hasLidGrip(plant)).toBe(true);
      act(() => root?.unmount());
      host?.remove();

      const watering = renderVaseParts({ body: "hohl", insertMode: "bewaesserung", lidMode: "stuelp" });
      expect(watering.querySelector('[data-property="vaseParts.insertStandoff"]')).toBeNull();
      expect(watering.querySelector('[data-property="vaseParts.reservoirHeight"]')).not.toBeNull();
      expect(hasLidGrip(watering)).toBe(false);
      act(() => root?.unmount());
      host?.remove();

      const snap = renderVaseParts({ body: "hohl", insertMode: "keine", lidMode: "schnapp" });
      expect(hasLidGrip(snap)).toBe(false);
    });
  });
});
