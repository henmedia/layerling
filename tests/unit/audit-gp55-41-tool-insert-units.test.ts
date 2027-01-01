// @vitest-environment jsdom
import { readdirSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { toolInsertProblemText } from "@/lib/editorToolInsert";
import { formatLengthsWithUnit, parseLengthInput, setLengthUnit } from "@/lib/measurementUnits";
import { boxOfRings, normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type ToolInsertPlan } from "@/lib/toolInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MM: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE };
const FRACTIONS: WorkplaneWorkspaceSettings = { ...MM, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" };
const DECIMAL: WorkplaneWorkspaceSettings = { ...FRACTIONS, inchFormat: "decimal" };
const SENTENCES: Record<string, string[]> = {
  sizeBox: ["width", "depth", "height"],
  sizeGridfinity: ["x", "z", "y", "width", "depth", "height"],
  tooSmall: ["width", "depth"],
  tooSmallLabels: ["width", "depth"],
  tooLarge: ["max"],
  testPlateSize: ["width", "depth", "height"],
  testFrameSize: ["width", "depth", "height"],
  pdfPage: ["width", "height"],
  gripDepthHeld: ["depth", "floor"],
};
const languages = readdirSync("apps/web/src/lib").filter((name) => /^messages\..*\.ts$/.test(name)).map((name) => name.slice("messages.".length, -3));
const messagesOf = async (language: string) => Object.values(await import(`../../apps/web/src/lib/messages.${language}.ts`)).find((value) => typeof value === "object" && value !== null && "toolInsert.sizeBox" in value) as Record<string, string>;
const problem = (fields: Partial<ToolInsertPlan>) => toolInsertProblemText({ cells: null, ...fields } as unknown as ToolInsertPlan);

describe("the lengths in the tool insert's sentences", () => {
  afterEach(() => setLengthUnit(MM));

  it("has a place for each length and names no unit, in every language", async () => {
    expect(languages.length).toBe(28);
    const english = await messagesOf("en");
    for (const language of languages) {
      const messages = await messagesOf(language);
      for (const [key, places] of Object.entries(SENTENCES)) {
        const text = messages[`toolInsert.${key}`];
        const where = `${language} ${key}`;
        expect([...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort(), where).toEqual([...places].sort());
        expect(text, where).not.toMatch(/(?<!\p{L})(?:mm|мм|مم|מ״מ|มม)|\b600\b|0[.,]6/u);
        if (language !== "en") expect(text, where).not.toBe(english[`toolInsert.${key}`]);
        // In a text from right to left "3 in" would read "in 3" without its own direction.
        if (language === "ar" || language === "he") expect((text.match(/\\u2066/g) ?? text.match(/\u2066/g))?.length, where).toBe((text.match(/\u2069/g) ?? []).length);
      }
    }
  });

  it("writes the unit once behind the measures, in the unit set", () => {
    expect(formatLengthsWithUnit([101.6, 50.8, 12.7], MM)).toEqual(["101.6", "50.8", "12.7 mm"]);
    expect(formatLengthsWithUnit([101.6, 50.8, 12.7], FRACTIONS)).toEqual(["4", "2", "½ in"]);
    expect(formatLengthsWithUnit([101.6, 50.8, 12.7], DECIMAL)).toEqual(["4", "2", "0.5 in"]);
    expect(formatLengthsWithUnit([12.34], MM)).toEqual(["12.34 mm"]);
  });

  it("says why an insert cannot be made in the unit set, never a hair too little", () => {
    const least = { width: 100.1, depth: 60.2 };
    setLengthUnit(MM);
    expect(problem({ problem: "tooSmall", least })).toContain("at least 100.1 × 60.2 mm.");
    expect(problem({ problem: "tooLarge" })).toBe("The insert would be larger than 600 mm.");
    for (const unit of [FRACTIONS, DECIMAL]) {
      setLengthUnit(unit);
      const [, width, depth] = /at least (.+) × (.+) in\.$/.exec(problem({ problem: "tooSmall", least })!)!;
      expect(parseLengthInput(width, unit) * 25.4).toBeGreaterThanOrEqual(least.width - 1e-6);
      expect(parseLengthInput(depth, unit) * 25.4).toBeGreaterThanOrEqual(least.depth - 1e-6);
    }
    expect(problem({ problem: "tooLarge" })).toBe("The insert would be larger than 23.62 in.");
  });

  it("shows the window's own sizes in the unit set", async () => {
    const rings = [{ nodes: [[20, 20], [120, 20], [120, 80], [20, 80]].map(([x, y]) => ({ x, y, corner: true })) }];
    const record = { settings: normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, gripDepth: 50, grips: [{ id: "a", x: 40, y: 50 }] }), pockets: { rings, box: boxOfRings(rings) } };
    const shown = async (workspace: WorkplaneWorkspaceSettings) => {
      const host = document.createElement("div");
      document.body.appendChild(host);
      const root = createRoot(host);
      await act(async () => root.render(createElement(ToolInsertPanel, { workspace, projectId: "test", onClose: () => {}, onCreate: async () => "a", onTestPrint: async () => null, editing: { id: "a", record } })));
      await act(async () => { const details = host.querySelector<HTMLDetailsElement>('[data-testid="tool-insert-test"]')!; details.open = true; details.dispatchEvent(new Event("toggle")); });
      const texts = ["tool-insert-size", "tool-insert-test-plate", "tool-insert-grip-depth-held"].map((id) => host.querySelector(`[data-testid="${id}"]`)?.textContent ?? "");
      act(() => root.unmount());
      host.remove();
      return texts;
    };
    const [size, plate, held] = await shown(MM);
    expect(size).toMatch(/^Insert: 108 × 68 mm, [\d.]+ mm high$/);
    expect(plate).toBe("Pockets: 108 × 68 mm, 1 mm thick");
    expect(held).toMatch(/become [\d.]+ mm deep, so a floor of 0\.6 mm stays/);
    const inches = await shown(DECIMAL);
    expect(inches[0]).toMatch(/^Insert: 4\.25 × 2\.68 in, [\d.]+ in high$/);
    expect(inches[1]).toBe("Pockets: 4.25 × 2.68 in, 0.04 in thick");
    expect(inches[2]).toMatch(/become [\d.]+ in deep, so a floor of 0\.0236 in stays/);
  });
});
