// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MouldingFields } from "@/components/workplane/MouldingFields";
import { eaveEdgeIds } from "@/lib/cadGutter";
import { GUTTER_EDGE_MESSAGE } from "@/lib/cadMoulding";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { GUTTER_DEFAULTS, GUTTER_PARAMS, GUTTER_PIPES, GUTTER_SHAPES, gutterFromParams, gutterLimits, normalizeGutter } from "@/lib/gutter";
import { setLanguage } from "@/lib/i18n";
import { mouldingRequest, normalizeMouldingSettings, readMouldingSettings, validateMouldingParams, writeMouldingSettings, type MouldingSettings } from "@/lib/mouldingSettings";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The roof gutter of the Moulding tool (Discussion #3130): its settings, its panel and its MCP twin. The bodies are in tests/e2e/roof-gutter.e2e.ts. */
describe("the settings of a roof gutter", () => {
  beforeEach(() => window.localStorage.clear());

  it("never let a pipe be wider than the opening of the gutter", () => {
    for (let width = 3; width <= 200; width += 0.7) {
      for (const wall of [0.1, 0.4, 1, 3, 50]) for (const hollow of [false, true]) {
        const made = normalizeGutter({ width, wall, pipe: 500, hollow });
        expect(made.pipe).toBeCloseTo(made.width - 2 * made.wall, 9);
        expect(made.wall).toBeLessThanOrEqual(made.width / 4);
        const small = normalizeGutter({ width, wall, pipe: 0, hollow });
        expect(small.pipe).toBeLessThanOrEqual(made.pipe);
        // A hollow pipe keeps a bore.
        if (hollow) expect(small.pipe - 2 * small.wall).toBeGreaterThan(0.19);
      }
    }
  });

  it("take what is stored or the defaults", () => {
    expect(normalizeGutter(null)).toEqual(GUTTER_DEFAULTS);
    expect(normalizeGutter({ shape: "square", width: "9", pipes: "up", hollow: 1 })).toEqual(GUTTER_DEFAULTS);
    expect(normalizeMouldingSettings({ profile: "gutter" }, 60)).toMatchObject({ profile: "gutter", gutter: GUTTER_DEFAULTS });
    // The other profiles have no gutter until one was chosen, and keep their own sizes when one was.
    expect(normalizeMouldingSettings({ profile: "cove" }, 60)).not.toHaveProperty("gutter");
    const settings: MouldingSettings = { profile: "gutter", sketchId: null, width: 3, height: 5, otherFace: false, gutter: { ...GUTTER_DEFAULTS, width: 9 } };
    writeMouldingSettings(settings);
    expect(readMouldingSettings(60)).toEqual(settings);
    expect(mouldingRequest(settings, []).profile.sides.length).toBeGreaterThan(3);
  });

  it("are refused over MCP where the panel could not set them", () => {
    expect(gutterFromParams({})).toEqual(GUTTER_DEFAULTS);
    expect(gutterFromParams({ width: 8, wall: null, gutterShape: "box", height: 5, pipes: "both", pipeDiameter: 4, hollowPipe: true, pipeBrackets: true })).toEqual({ shape: "box", width: 8, height: 5, wall: 1, pipes: "both", pipe: 4, hollow: true, brackets: true });
    for (const [bad, message] of [
      [{ width: 6, pipeDiameter: 5.9 }, /pipeDiameter must be from 1 to 4 mm/],
      [{ width: 6, pipeDiameter: 2, hollowPipe: true }, /pipeDiameter must be from 2\.2 to 4 mm/],
      [{ width: 2 }, /width must be from 3 to 200 mm/],
      [{ wall: 2 }, /wall must be from 0\.4 to 1\.5 mm/],
      [{ gutterShape: "oval" }, /gutterShape must be one of: round, box/],
      [{ pipes: "front" }, /pipes must be one of/],
      [{ hollowPipe: "yes" }, /hollowPipe must be true or false/],
      [{ pipeBrackets: 2 }, /pipeBrackets must be true or false/],
      [{ otherFace: true }, /otherFace cannot be used with profile "gutter"/],
      [{ otherFace: "yes" }, /otherFace must be true or false/],
      [{ gutterShape: "round", height: 0.5 }, /round gutter/],
      [{ gutterShape: "round", height: 10 }, /round gutter/],
      [{ width: 8, height: 3 }, /round gutter/],
      [{ gutterShape: "box", height: 0.5 }, /height must be from 1\.5 to 200 mm/],
    ] as const) expect(() => gutterFromParams(bad)).toThrow(message);
    // A round gutter accepts height only when it matches half its width, and otherFace: false/null is ignored.
    expect(gutterFromParams({ gutterShape: "round", width: 8, height: 4, otherFace: false })).toMatchObject({ shape: "round", width: 8 });
    expect(gutterFromParams({ height: 3, otherFace: null })).toMatchObject({ shape: "round", width: 6 });
    // validateMouldingParams uses the gutter's own limits and refusals when profile is "gutter".
    expect(() => validateMouldingParams({ profile: "gutter", width: 0.1 })).toThrow(/width must be from 3 to 200 mm/);
    expect(() => validateMouldingParams({ profile: "gutter", otherFace: true })).toThrow(/otherFace cannot be used with profile "gutter"/);
    expect(() => validateMouldingParams({ profile: "gutter", gutterShape: "round", height: 10 })).toThrow(/round gutter/);
    expect(() => validateMouldingParams({ profile: "gutter", gutterShape: "round", width: 8, height: 4 })).not.toThrow();
  });

  it("releases fetched face handles on error in eaveEdgeIds, and releases none after a kernel memory fault", () => {
    const released: number[] = [];
    const faceHandles = [101, 102] as unknown as ShapeHandle[];
    const edgeHandles = [201] as unknown as ShapeHandle[];
    const body = 1 as unknown as ShapeHandle;

    const failEdges = {
      getBoundingBox: () => ({ xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 }),
      getSubShapes: (_shape: ShapeHandle, kind: string) => {
        if (kind === "face") return faceHandles;
        throw new Error("edge exploration failed");
      },
      release: (handle: ShapeHandle) => released.push(handle as unknown as number),
    } as unknown as OcctKernel;
    expect(() => eaveEdgeIds(failEdges, body, [])).toThrow("edge exploration failed");
    expect(released).toEqual([101, 102]);

    released.length = 0;
    const faultKernel = {
      getBoundingBox: () => ({ xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 }),
      getSubShapes: (_shape: ShapeHandle, kind: string) => (kind === "face" ? faceHandles : edgeHandles),
      curveParameters: () => { throw new Error("memory access out of bounds"); },
      release: (handle: ShapeHandle) => released.push(handle as unknown as number),
    } as unknown as OcctKernel;
    expect(() => eaveEdgeIds(faultKernel, body, [{ id: 0, points: [0, 10, 0, 10, 10, 0], faceIds: [0, 1], selectable: true }])).toThrow(/memory access out of bounds/);
    expect(released).toEqual([]);
  });

  it("stand in the MCP tool as in the panel", () => {
    const properties = (tools as { name: string; inputSchema: { properties: Record<string, { enum?: string[]; minimum?: number }> } }[]).find(({ name }) => name === "layerling_add_moulding")!.inputSchema.properties;
    for (const key of GUTTER_PARAMS) expect(properties).toHaveProperty(key);
    expect(properties.gutterShape.enum).toEqual([...GUTTER_SHAPES]);
    expect(properties.pipes.enum).toEqual([...GUTTER_PIPES]);
    expect(properties.wall.minimum).toBe(gutterLimits(GUTTER_DEFAULTS).wall.min);
    expect(properties.pipeDiameter.minimum).toBe(gutterLimits(GUTTER_DEFAULTS).pipe.min);
  });
});

describe("the fields of a roof gutter", () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(async () => {
    await setLanguage("en", false);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });
  const mount = (over: Partial<MouldingSettings>, missingPipes?: number) => {
    const onChange = vi.fn();
    const settings: MouldingSettings = { profile: "gutter", sketchId: null, width: 3, height: 5, otherFace: false, gutter: GUTTER_DEFAULTS, ...over };
    act(() => root.render(createElement(MouldingFields, { settings, sketches: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, missingPipes, onChange })));
    return onChange;
  };
  const text = () => container.textContent ?? "";

  it("show only when the gutter is chosen", () => {
    mount({ profile: "cove" });
    expect(text()).not.toMatch(/Wall thickness|Downpipe/);
    expect(text()).toContain("On the other face");
    mount({});
    for (const field of ["Gutter shape", "Wall thickness", "Downpipe", "Pipe diameter", "Hollow pipe", "Wall brackets"]) expect(text()).toContain(field);
    expect(text()).not.toContain("On the other face");
    // A half round gutter has no height to set; without a pipe there is no diameter.
    expect(text()).not.toContain("Height");
    mount({ gutter: { ...GUTTER_DEFAULTS, shape: "box", pipes: "none" } });
    expect(text()).toContain("Height");
    expect(text()).not.toMatch(/Pipe diameter|Wall brackets/);
  });

  it("say why a pipe is missing, and hand every change on with the other sizes fitted to it", () => {
    const onChange = mount({}, 2);
    expect(container.querySelector("[role=note]")?.textContent).toMatch(/Downpipes left out: 2\. .*no wall/);
    const [hollow, brackets] = container.querySelectorAll<HTMLInputElement>("input[type=checkbox]");
    act(() => hollow.click());
    expect(onChange).toHaveBeenLastCalledWith({ gutter: { ...GUTTER_DEFAULTS, hollow: true } });
    act(() => brackets.click());
    expect(onChange).toHaveBeenLastCalledWith({ gutter: { ...GUTTER_DEFAULTS, brackets: true } });
  });

  it("have the refusal of an edge in the person's words", () => {
    expect(cadModifierUserErrorMessage(GUTTER_EDGE_MESSAGE)).toContain("level edges where a roof ends");
  });
});
