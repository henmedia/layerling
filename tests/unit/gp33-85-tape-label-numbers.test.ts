// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TapeOverlay, type TapeOverlayState } from "@/components/workplane/ViewportOverlays";
import { ProtractorOverlay } from "@/components/workplane/viewportProtractor";
import { setLanguage, shownNumber } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/languages";
import { formatLengthMm, parseLengthMm, setLengthUnit } from "@/lib/measurementUnits";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The labels in the view wrote 12.50 in every language, beside a panel, a thickness and notices that wrote 12,50. */
describe("Package 85: the tape measure's labels in the language's number format", () => {
  let root: Root;
  let host: HTMLElement;
  beforeEach(() => {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(async () => {
    act(() => root.unmount());
    host.remove();
    setLengthUnit("millimeters");
    await setLanguage("en", false);
  });
  const overlay = (more: Partial<TapeOverlayState> = {}): TapeOverlayState => ({
    points: [{ id: "p1", x: 0, y: 0, z: 0, screenX: 10, screenY: 200, coordinates: "X 1.50   Y -20.25   Z 0.00" }],
    segments: [
      { id: "s1", startId: "p1", endId: "p2", x1: 0, y1: 0, x2: 100, y2: 0, screenPath: "", labelX: 50, labelY: -20, label: "40.05", editable: true, lengthHint: "", axes: "XY", deltas: "ΔX 30.00   ΔY 26.46", midX: 50, midY: 0, occluded: false },
      { id: "s2", startId: "p1", endId: "p2", x1: 0, y1: 0, x2: 100, y2: 0, screenPath: "", labelX: 50, labelY: -20, label: "Ø 12.50", editable: false, lengthHint: "", axes: "", deltas: "R 6.25   L 39.27", midX: 50, midY: 0, occluded: false },
    ],
    hover: { screenX: 5, screenY: 300, preview: "XZ 18.03\nΔX 15.00   ΔZ 10.00" },
    ...more,
  } as TapeOverlayState);
  const draw = (state = overlay()) => act(() => root.render(createElement(TapeOverlay, {
    overlay: state, startPointId: null, active: true, deleteMode: false, moveMode: false,
    onPointPointerDown: () => {}, onPointPointerMove: () => {}, onPointPointerUp: () => {}, onSegmentPointerDown: () => {}, onEditLength: () => {},
  })));
  const enter = (selector: string, index = 0) => act(() => { host.querySelectorAll(selector)[index].dispatchEvent(new MouseEvent("pointerover", { bubbles: true })); });

  it("writes every one of them with a comma in German: lengths, diameter, the reach along the axes, the preview and a point's place", async () => {
    await setLanguage("de", false);
    draw();
    expect([...host.querySelectorAll(".tape-label")].map((label) => label.textContent)).toEqual(["XY40,05", "Ø 12,50"]);
    expect(host.querySelector(".tape-tip")!.textContent).toBe("XZ 18,03\nΔX 15,00   ΔZ 10,00");
    enter(".tape-label", 0);
    expect([...host.querySelectorAll(".tape-tip")].map((tip) => tip.textContent)).toContain("ΔX 30,00   ΔY 26,46");
    enter(".tape-label", 1);
    expect([...host.querySelectorAll(".tape-tip")].map((tip) => tip.textContent)).toContain("R 6,25   L 39,27");
    enter(".tape-point");
    expect([...host.querySelectorAll(".tape-tip")].map((tip) => tip.textContent)).toContain("X 1,50   Y -20,25   Z 0,00");
    expect(host.textContent).not.toMatch(/\d\.\d/);
  });

  it("and with a point in English, also right after the language was changed", async () => {
    await setLanguage("de", false);
    draw();
    await act(async () => { await setLanguage("en", false); });
    draw();
    expect([...host.querySelectorAll(".tape-label")].map((label) => label.textContent)).toEqual(["XY40.05", "Ø 12.50"]);
  });

  it("the labels of the protractor and of the section view's measure, which look the same, too", async () => {
    await setLanguage("de", false);
    act(() => root.render(createElement(ProtractorOverlay, { overlay: { legs: [], arc: [], dots: [], normals: [], hover: null, label: { x: 1, y: 1, text: "45.5°" } } } as never)));
    expect(host.querySelector(".tape-label")!.textContent).toBe("45,5°");
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const at = source.indexOf("tape-label section-measure-label");
    expect(source.slice(at, at + 160)).toContain("shownNumber(overlay.label.text)");
  });

  it("typed as the label reads or with a point, a length is the same in every language and unit", async () => {
    for (const unit of ["millimeters", "inches"] as const) {
      setLengthUnit(unit);
      for (const language of LANGUAGES) {
        await setLanguage(language, false);
        for (const mm of [12.5, 0.05, 1.234, 1234.567, 100000]) for (const accuracy of [1, 2, 3] as const) {
          const plain = formatLengthMm(mm, accuracy);
          expect(parseLengthMm(shownNumber(plain)), `${language} ${plain}`).toBe(parseLengthMm(plain));
        }
      }
    }
  });
});
