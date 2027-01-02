// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MouldingFields } from "@/components/workplane/MouldingFields";
import { MOULDING_CURVE_MESSAGE, MOULDING_TOO_LARGE_MESSAGE } from "@/lib/cadMoulding";
import { cadModifierUserErrorMessage, cadPreviewSettings, cadPreviewStillWanted } from "@/lib/cadModifierRuntime";
import { setLanguage } from "@/lib/i18n";
import { MOULDING_PROFILES } from "@/lib/mouldingProfile";
import { MOULDING_NO_SKETCH_MESSAGE, mouldingRequest, mouldingSketches, normalizeMouldingSettings, readMouldingSettings, validateMouldingParams, writeMouldingSettings, type MouldingSettings } from "@/lib/mouldingSettings";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Mouldings along edges (Discussion #3106): what the tool is set to, its panel and its MCP twin. The bodies are in tests/e2e/moulding.e2e.ts. */
const settings: MouldingSettings = { profile: "cove", sketchId: null, width: 3, height: 5, otherFace: false };
const triangle = {
  points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 2, z: 0 }, { id: "c", x: 0, z: 3 }],
  segments: [{ id: "1", startId: "a", endId: "b" }, { id: "2", startId: "b", endId: "c" }, { id: "3", startId: "c", endId: "a" }],
};
const sketch = { id: "drawn", name: "Drawn", kind: "sketch", sketchProfile: triangle } as unknown as WorkplaneShape;
const box = { id: "box", name: "Box", kind: "box" } as unknown as WorkplaneShape;

describe("the settings of a moulding", () => {
  beforeEach(() => window.localStorage.clear());

  it("start small on a small body and take only what the tool can do", () => {
    expect(normalizeMouldingSettings(null, 60)).toEqual({ profile: "ogee", sketchId: null, width: 3, height: 4, otherFace: false });
    expect(normalizeMouldingSettings(null, 9).width).toBeCloseTo(0.9);
    expect(normalizeMouldingSettings({ profile: "crown", width: 900, height: "4", otherFace: 1 }, 60)).toEqual({ profile: "ogee", sketchId: null, width: 200, height: 4, otherFace: false });
  });

  it("are kept for the next time, but for the sketch and the face, which belong to a design", () => {
    writeMouldingSettings({ ...settings, otherFace: true });
    expect(readMouldingSettings(60)).toEqual(settings);
    writeMouldingSettings({ ...settings, profile: "sketch", sketchId: "drawn" });
    expect(readMouldingSettings(60)).toMatchObject({ profile: "ogee", sketchId: null, height: 5 });
  });

  it("take the outline of a sketch in the design", () => {
    expect(mouldingSketches([box, sketch])).toEqual([sketch]);
    expect(mouldingRequest({ ...settings, profile: "sketch", sketchId: "drawn" }, [box, sketch]).profile.sides).toHaveLength(3);
    expect(() => mouldingRequest({ ...settings, profile: "sketch", sketchId: "gone" }, [box, sketch])).toThrow(MOULDING_NO_SKETCH_MESSAGE);
  });

  it("go along with a preview, and another setting makes that preview an old one", () => {
    const session = { kind: "moulding", selectedEdgeIds: [1, 2], amount: 3, quality: "standard", chamferAngle: 45, moulding: settings };
    const sent = cadPreviewSettings(session);
    expect(sent).toMatchObject({ kind: "moulding", moulding: settings });
    expect(cadPreviewStillWanted(sent, { ...session, moulding: { ...settings } })).toBe(true);
    expect(cadPreviewStillWanted(sent, { ...session, moulding: { ...settings, profile: "bead" } })).toBe(false);
    // Nothing of it goes with a fillet.
    expect(cadPreviewSettings({ ...session, kind: "fillet" })).not.toHaveProperty("moulding");
  });

  it("have their refusals in the person's words", async () => {
    await setLanguage("en", false);
    expect(cadModifierUserErrorMessage(MOULDING_TOO_LARGE_MESSAGE)).toContain("too large for these edges");
    expect(cadModifierUserErrorMessage(MOULDING_CURVE_MESSAGE)).toContain("arcs of a circle");
  });
});

describe("the fields of a moulding", () => {
  let container: HTMLDivElement;
  beforeEach(async () => {
    await setLanguage("en", false);
    container = document.createElement("div");
    document.body.appendChild(container);
  });
  afterEach(() => container.remove());
  const mount = (over: Partial<MouldingSettings> = {}, sketches: WorkplaneShape[] = []) => {
    const onChange = vi.fn();
    const root = createRoot(container);
    act(() => root.render(createElement(MouldingFields, { settings: { ...settings, ...over }, sketches, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, onChange })));
    return onChange;
  };

  it("show every profile and which one is set", () => {
    const onChange = mount();
    const profiles = [...container.querySelectorAll<HTMLButtonElement>("[role=radio]")];
    expect(profiles).toHaveLength(MOULDING_PROFILES.length + 1);
    expect(profiles.filter((button) => button.getAttribute("aria-checked") === "true").map((button) => button.textContent)).toEqual(["Cove"]);
    act(() => profiles.find((button) => button.textContent === "Bead")!.click());
    expect(onChange).toHaveBeenCalledWith({ profile: "bead" });
  });

  it("offer the design's sketches, and nothing to choose without one", () => {
    mount();
    expect(container.querySelector("select")!.disabled).toBe(true);
    container.replaceChildren();
    const onChange = mount({}, [sketch]);
    const select = container.querySelector("select")!;
    act(() => {
      select.value = "drawn";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith({ profile: "sketch", sketchId: "drawn" });
  });
});

describe("layerling_add_moulding", () => {
  it("has the profiles and sizes the panel has", () => {
    const tool = (tools as { name: string; inputSchema: { required: string[]; properties: Record<string, { enum?: string[]; minimum?: number; maximum?: number }> } }[]).find(({ name }) => name === "layerling_add_moulding")!;
    expect(tool.inputSchema.required).toEqual(["id", "edgeIds"]);
    expect(tool.inputSchema.properties.profile.enum).toEqual([...MOULDING_PROFILES, "sketch", "gutter"]);
    for (const key of ["width", "height", "otherFace", "sketchId"]) expect(tool.inputSchema.properties).toHaveProperty(key);
    expect(tool.inputSchema.properties.width).toMatchObject({ minimum: 0.2, maximum: 200 });
    expect(tool.inputSchema.properties.height).toMatchObject({ minimum: 0.2, maximum: 200 });
  });

  it("refuses sizes outside 0.2 to 200 mm and a non-boolean otherFace, while treating null as omitted", () => {
    expect(() => validateMouldingParams({ width: 0.2, height: 200, otherFace: true })).not.toThrow();
    expect(() => validateMouldingParams({ otherFace: false })).not.toThrow();
    expect(() => validateMouldingParams({ width: null, height: null, otherFace: null })).not.toThrow();
    expect(() => validateMouldingParams({})).not.toThrow();
    for (const bad of [{ width: 0.19 }, { width: 200.1 }, { width: "5" }, { width: true }, { height: 0 }, { height: -2 }, { height: 500 }, { height: "4" }, { height: true }]) {
      expect(() => validateMouldingParams(bad)).toThrow(/0\.2 to 200 mm/);
    }
    for (const bad of [{ otherFace: "true" }, { otherFace: 1 }]) {
      expect(() => validateMouldingParams(bad)).toThrow(/otherFace must be true or false/);
    }
  });
});
