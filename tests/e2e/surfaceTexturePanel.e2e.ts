// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { normalizeSurfaceTexture, SURFACE_TEXTURE_PATTERN_GROUPS, type SurfaceTextureFace, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { forgetSurfaceTexture } from "@/lib/surfaceTextureMemory";
import { surfaceTexturedShape, surfaceTextureInput, surfaceTextureResultShape, textureSurfacePositions } from "@/lib/surfaceTextureShape";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The surface texture in a shape's settings: the card shows the patterns by their pictures, a pattern chosen starts from values of its
 * own, the button hands the settings to the editor, a textured body shows them again to change or remove, and a box,
 * cylinder, sphere, cone or pyramid can be a texture mask.
 */
beforeAll(() => {
  // jsdom lays nothing out; the panel scrolls itself back to the top and the card into view.
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  // Each test starts as a freshly opened editor: the card shows the defaults, not the texture an earlier test made.
  forgetSurfaceTexture();
});

const cylinder = canonicalizeShape({
  id: "c1", name: "Cylinder", kind: "cylinder", color: "#d97813", x: 0, z: 0, elevation: 0,
  size: 30, width: 30, depth: 30, height: 20, rotation: 0,
});

type Calls = { applied: SurfaceTextureSettings[]; layers: SurfaceTextureSettings[][]; removed: number; updates: Array<Partial<WorkplaneShape>>; picks: Array<SurfaceTextureFace[] | null> };

/**
 * The settings panel for this shape, with the surface texture card open as the editor holds it. `render` draws it again
 * with the editor's face picking as given.
 */
function mount(shape: WorkplaneShape) {
  const calls: Calls = { applied: [], layers: [], removed: 0, updates: [], picks: [] };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const render = (picking: { surfaceFacePicking?: boolean; surfacePickedFaces?: SurfaceTextureFace[] | null } = {}) => act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: (patch: Partial<WorkplaneShape>) => calls.updates.push(patch),
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      onSurfaceTexture: (settings: SurfaceTextureSettings, layers?: SurfaceTextureSettings[]) => {
        calls.applied.push(settings);
        calls.layers.push(layers ?? []);
      },
      onRemoveSurfaceTexture: () => {
        calls.removed += 1;
      },
      surfaceTextureOpen: true,
      onSurfaceTextureOpenChange: () => {},
      onSurfaceFacePick: (faces: SurfaceTextureFace[] | null) => {
        calls.picks.push(faces);
      },
      ...picking,
    }));
  });
  render();
  return { panel: container, calls, render };
}

const card = (panel: HTMLElement) => panel.querySelector<HTMLElement>("[id^=surface-texture-]")!;
const selectWith = (panel: HTMLElement, value: string) => [...card(panel).querySelectorAll<HTMLSelectElement>("select")].find((select) => [...select.options].some((option) => option.value === value));
const rangeNamed = (panel: HTMLElement, name: string) => [...card(panel).querySelectorAll<HTMLLabelElement>("label.range-property")]
  .find((row) => row.querySelector(".range-property-name")?.textContent === name)
  ?.querySelector<HTMLInputElement>("input:not([type=range])");
const button = (panel: HTMLElement, text: string) => [...card(panel).querySelectorAll<HTMLButtonElement>("button")].find((entry) => entry.textContent === text);

/** The pattern's field: it shows the chosen pattern's picture and name, and opens a grid of all of them. */
const patternField = (panel: HTMLElement) => card(panel).querySelector<HTMLButtonElement>(".pattern-picker-trigger")!;
const patternShown = (panel: HTMLElement) => patternField(panel).textContent;
const patternTiles = (panel: HTMLElement) => [...card(panel).querySelectorAll<HTMLButtonElement>(".pattern-picker-grid [role=option]")];

/** Opens the pattern's pictures and clicks the one named `name`, as a user does. */
function choosePattern(panel: HTMLElement, name: string) {
  act(() => patternField(panel).click());
  const tile = patternTiles(panel).find((option) => option.textContent === name);
  expect(tile, name).toBeDefined();
  act(() => tile!.click());
  expect(patternTiles(panel)).toHaveLength(0);
}

function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

/** Types a value into a field and leaves it, as a user does. */
function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("the surface texture card in a shape's settings", () => {
  it("shows the twenty-one patterns by their pictures, knurling first chosen", () => {
    const { panel } = mount(cylinder);
    // The pattern is no longer a list of names: the field shows the chosen one's picture.
    expect(selectWith(panel, "knurl")).toBeUndefined();
    expect(patternShown(panel)).toBe("Knurling");
    expect(patternField(panel).querySelector("img")?.getAttribute("src")).toBe("assets/editor/surface-patterns/knurl.png");
    act(() => patternField(panel).click());
    const tiles = patternTiles(panel);
    expect(tiles.map((tile) => tile.textContent)).toEqual([
      "Grooves", "Knurling", "Bumps", "Honeycomb", "Squares", "Triangles", "Cells", "Topographic", "Tufted", "Knitting", "Rope", "Basket weave", "Carbon (twill)", "Bark", "Wood grain", "Grain", "Hammered", "Wrinkle paint", "Cracks (kintsugi)", "Bricks", "Stone wall", "Siding", "Half-timbering", "Roof", "Image", "Text (stuck on)",
    ]);
    expect(tiles.map((tile) => tile.querySelector("img")?.getAttribute("src"))).toEqual(SURFACE_TEXTURE_PATTERN_GROUPS.flatMap((group) => group.patterns.map((pattern) => `assets/editor/surface-patterns/${pattern}.png`)));
    expect([...panel.querySelectorAll(".pattern-picker-group-title")].map((title) => title.textContent)).toEqual(["Grip", "Geometric", "Fabric and rope", "Nature and materials", "Buildings", "Your own"]);
    expect(tiles.filter((tile) => tile.getAttribute("aria-selected") === "true").map((tile) => tile.textContent)).toEqual(["Knurling"]);
  });

  it("lays carbon in twill: its weave, the bands' widths, and what Apply hands on", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Carbon (twill)");
    expect(rangeNamed(panel, "Band width")?.value).toBe("2.50");
    expect(rangeNamed(panel, "Crossing band width")).toBeTruthy();
    choose(selectWith(panel, "twill22")!, "twill21");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "carbon", carbonWeave: "twill21", carbonCross: 0, spacing: 2.5, depth: 0.4, width: 0.95, direction: "outward" });
  });

  it("starts a pattern from its own values, and hands the settings to the editor", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Knitting");
    expect(rangeNamed(panel, "Stitch width")?.value).toBe("5.00");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied).toHaveLength(1);
    expect(calls.applied[0]).toMatchObject({ pattern: "knit", spacing: 5, depth: 1.2, direction: "outward", profile: "round" });
    // Leaving it gives the next pattern the plain values back: knurling's spacing, not a stitch's.
    choosePattern(panel, "Knurling");
    expect(rangeNamed(panel, "Spacing")?.value).toBe("3.00");
  });

  it("makes bumps half balls, and shows the ready images and a button for one's own", () => {
    const { panel } = mount(cylinder);
    choosePattern(panel, "Bumps");
    expect(selectWith(panel, "dome")?.value).toBe("dome");
    // Knurling after them is pointed again, not rounded scales (issue #3019).
    choosePattern(panel, "Knurling");
    act(() => button(panel, "More")!.click());
    expect(selectWith(panel, "dome")?.value).toBe("pointed");
    choosePattern(panel, "Bumps");
    choosePattern(panel, "Image");
    const images = selectWith(panel, "topography")!;
    expect(images.options).toHaveLength(16);
    // The round ones too (Discussion #2309), by their names.
    const named = Object.fromEntries([...images.options].map((option) => [option.value, option.textContent]));
    expect(named).toMatchObject({ spiral: "Spiral", dartboard: "Dartboard", circles: "Circles", treeRings: "Tree rings" });
    expect(button(panel, "Load your own image…")).toBeDefined();
  });

  it("offers to lay cushions evenly in the styles that look no way, then without a height and bent seams of their own", () => {
    const { panel } = mount(cylinder);
    choosePattern(panel, "Tufted");
    expect(rangeNamed(panel, "Cushion height (0 = automatic)")).toBeTruthy();
    expect(rangeNamed(panel, "Curved seams (%)")).toBeTruthy();
    choose(selectWith(panel, "even")!, "even");
    expect(rangeNamed(panel, "Cushion height (0 = automatic)")).toBeFalsy();
    expect(rangeNamed(panel, "Curved seams (%)")).toBeFalsy();
    // Channels run one way: they cannot lie evenly.
    choose(selectWith(panel, "channels")!, "channels");
    expect(selectWith(panel, "even")).toBeUndefined();
    expect(selectWith(panel, "allRound")!.value).toBe("auto");
    expect(rangeNamed(panel, "Cushion height (0 = automatic)")).toBeTruthy();
  });

  it("offers to lay a pattern evenly, for the patterns without a direction: no axis and no rows then, and Apply hands it on", async () => {
    const { panel, calls } = mount(cylinder);
    // Knurling runs round the axis: it cannot be laid evenly.
    expect(selectWith(panel, "allRound")).toBeDefined();
    expect(selectWith(panel, "even")).toBeUndefined();
    choosePattern(panel, "Bumps");
    const projection = selectWith(panel, "even")!;
    expect([...projection.options].map((option) => option.textContent)).toEqual(["Automatic", "Around an axis", "All round", "Flat, along the axis", "Evenly spread"]);
    // Round an axis the bumps lie in rows, round the axis chosen.
    expect(selectWith(panel, "staggered")).toBeDefined();
    expect(selectWith(panel, "x")).toBeDefined();
    choose(projection, "even");
    expect(selectWith(panel, "even")!.value).toBe("even");
    expect(card(panel).textContent).toContain("as large at the top as round the middle");
    expect(selectWith(panel, "staggered")).toBeUndefined();
    expect(selectWith(panel, "x")).toBeUndefined();
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "bumps", projection: "even" });
    // The other four take it too; a pattern with a direction gives the choice back.
    for (const name of ["Honeycomb", "Cells", "Hammered", "Topographic"]) {
      choosePattern(panel, name);
      expect(selectWith(panel, "even")!.value, name).toBe("even");
    }
    choosePattern(panel, "Grooves");
    expect(selectWith(panel, "even")).toBeUndefined();
    expect(selectWith(panel, "allRound")!.value).toBe("auto");
    expect(selectWith(panel, "x")).toBeDefined();
  });

  it("presses an image on once where it is put, as a text: width, place and turn, and the projection gone, faces to pick still there", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Image");
    expect(rangeNamed(panel, "Tile width")).toBeTruthy();
    expect(selectWith(panel, "allRound")).toBeDefined();
    expect(rangeNamed(panel, "Around (°)")).toBeUndefined();
    choose(selectWith(panel, "staggered")!, "once");
    expect(rangeNamed(panel, "Tile width")).toBeUndefined();
    expect(rangeNamed(panel, "Image width")).toBeTruthy();
    expect(rangeNamed(panel, "Image height")).toBeTruthy();
    expect(rangeNamed(panel, "Image width")?.value).toBe("40.00");
    expect(rangeNamed(panel, "Around (°)")).toBeTruthy();
    expect(rangeNamed(panel, "Height (%)")).toBeTruthy();
    expect(rangeNamed(panel, "Turned (°)")).toBeTruthy();
    // It goes where it is put: no projection. Faces picked take it as they take a pattern all over (#1206, #1462).
    expect(selectWith(panel, "allRound")).toBeUndefined();
    expect(button(panel, "Pick faces")).toBeDefined();
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "image", imageTiling: "once", textAround: 0, textHeight: 50 });
  });

  it("lays bricks in a bond, with a course's height and the joint's width in mm", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Bricks");
    const bond = selectWith(panel, "flemish")!;
    expect(bond.value).toBe("running");
    expect([...bond.options].map((option) => option.textContent)).toEqual(["Running bond", "Stack bond", "English bond", "English cross bond", "Flemish bond"]);
    expect(rangeNamed(panel, "Brick length")?.value).toBe("12.00");
    expect(rangeNamed(panel, "Course height")?.value).toBe("4.00");
    expect(rangeNamed(panel, "Joint width")?.value).toBe("0.80");
    choose(bond, "english");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "bricks", brickBond: "english", spacing: 12, brickHeight: 4, brickJoint: 0.8, depth: 0.6, profile: "flat" });
    // Leaving bricks gives the next pattern its own spacing and profile back.
    choosePattern(panel, "Knurling");
    expect(rangeNamed(panel, "Spacing")?.value).toBe("3.00");
  });

  it("lays siding: level or upright boards, their width, how far they overlap and the joint (Discussion #2147)", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Siding");
    const boards = selectWith(panel, "upright")!;
    expect(boards.value).toBe("level");
    expect([...boards.options].map((option) => option.textContent)).toEqual(["Level", "Upright"]);
    // The spacing is a board's width; the boards stand out and start overlapping fully, as clapboards do.
    expect(rangeNamed(panel, "Board width")?.value).toBe("2.40");
    expect(rangeNamed(panel, "Spacing")).toBeUndefined();
    expect(rangeNamed(panel, "Depth")?.value).toBe("0.50");
    expect(rangeNamed(panel, "Overlap (%)")?.value).toBe("100");
    expect(rangeNamed(panel, "Joint width")?.value).toBe("0.40");
    expect(selectWith(panel, "outward")?.value).toBe("outward");
    expect(card(panel).textContent).toContain("Level boards start at the bottom edge, so a whole board stands on it.");
    type(rangeNamed(panel, "Overlap (%)")!, "50");
    type(rangeNamed(panel, "Joint width")!, "0.6");
    choose(boards, "upright");
    // A groove's width, profile and angle are not a board's.
    act(() => button(panel, "More")!.click());
    expect(rangeNamed(panel, "Groove width (%)")).toBeUndefined();
    expect(selectWith(panel, "pointed")).toBeUndefined();
    expect(rangeNamed(panel, "Slant (°)")).toBeUndefined();
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "siding", sidingBoards: "upright", sidingLap: 0.5, sidingGap: 0.6, spacing: 2.4, depth: 0.5, direction: "outward", keepEdges: false, angle: 0 });
    // Leaving it gives knurling its own spacing back.
    choosePattern(panel, "Knurling");
    expect(rangeNamed(panel, "Spacing")?.value).toBe("3.00");
  });

  it("covers a roof: its covering, a course's height, a piece's width and the joint (Discussion #2333)", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Roof");
    const covering = selectWith(panel, "beaver")!;
    expect(covering.value).toBe("shingles");
    expect([...covering.options].map((option) => option.textContent)).toEqual(["Shingles", "Wooden shakes", "Slate", "Pantiles", "S-tiles", "Beaver tails", "Metal (standing seam)"]);
    // The spacing is a course's height; the pieces stand out, a gentle roof gets them and a flat top stays smooth.
    expect(rangeNamed(panel, "Course height")?.value).toBe("2.50");
    expect(rangeNamed(panel, "Spacing")).toBeUndefined();
    expect(rangeNamed(panel, "Depth")?.value).toBe("0.50");
    expect(rangeNamed(panel, "Piece width (0: automatic)")?.value).toBe("0.00");
    expect(rangeNamed(panel, "Joint width")?.value).toBe("0.30");
    expect(card(panel).textContent).toContain("laid in courses from the lowest edge (the eave) up the slope of every face");
    // Shingles have no seed; shakes do, pantiles have no joint.
    expect(rangeNamed(panel, "Arrangement")).toBeUndefined();
    const perCourse = () => [...card(panel).querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent === "Fewer pieces towards a cone's tip")?.querySelector("input");
    expect(perCourse()?.checked).toBe(true);
    choose(covering, "shakes");
    expect(rangeNamed(panel, "Arrangement")).toBeDefined();
    for (const jointless of ["tiles", "sTile"]) {
      choose(covering, jointless);
      expect(rangeNamed(panel, "Joint width")).toBeUndefined();
      // Their waves lie in line up the slope: no number of its own for every course of a cone (Discussion #3127).
      expect(perCourse()).toBeUndefined();
    }
    choose(covering, "metal");
    expect(perCourse()).toBeUndefined();
    choose(covering, "slate");
    act(() => perCourse()!.click());
    type(rangeNamed(panel, "Piece width (0: automatic)")!, "3");
    type(rangeNamed(panel, "Joint width")!, "0.5");
    act(() => button(panel, "More")!.click());
    expect(rangeNamed(panel, "Groove width (%)")).toBeUndefined();
    expect(selectWith(panel, "pointed")).toBeUndefined();
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "roof", roofType: "slate", roofWidth: 3, roofGap: 0.5, roofPerCourse: false, spacing: 2.5, depth: 0.5, direction: "outward", keepEdges: false, topFree: 10 });
    choosePattern(panel, "Knurling");
    expect(rangeNamed(panel, "Spacing")?.value).toBe("3.00");
  });

  it("sets bricks and roofs to a model scale, and knurling after them to its own sizes (Discussion #2924)", async () => {
    const { panel, calls } = mount(cylinder);
    expect(selectWith(panel, "87")).toBeUndefined();
    choosePattern(panel, "Bricks");
    const scale = () => selectWith(panel, "87")!;
    expect(scale().value).toBe("none");
    expect([...scale().options].map((option) => option.textContent)).toEqual(["Set by hand", "O (1:45)", "H0 (1:87)", "TT (1:120)", "N (1:160)", "Own scale"]);
    choose(scale(), "87");
    expect(rangeNamed(panel, "Brick length")?.value).toBe("2.59");
    expect(rangeNamed(panel, "Course height")?.value).toBe("0.86");
    expect(rangeNamed(panel, "Joint width")?.value).toBe("0.20");
    // A size changed by hand stays, and so does the scale; taking the scale off keeps the sizes.
    type(rangeNamed(panel, "Joint width")!, "0.3");
    expect(scale().value).toBe("87");
    choose(scale(), "none");
    expect(rangeNamed(panel, "Brick length")?.value).toBe("2.59");
    expect(rangeNamed(panel, "Joint width")?.value).toBe("0.30");
    choose(scale(), "own");
    expect(rangeNamed(panel, "Own scale 1 :")?.value).toBe("100.00");
    type(rangeNamed(panel, "Own scale 1 :")!, "76.2");
    expect(rangeNamed(panel, "Brick length")?.value).toBe("2.95");
    choose(scale(), "87");
    expect(rangeNamed(panel, "Own scale 1 :")).toBeUndefined();
    // The next pattern comes in the same scale, and each covering at the size of its own pieces.
    choosePattern(panel, "Roof");
    expect(scale().value).toBe("87");
    expect(rangeNamed(panel, "Course height")?.value).toBe("1.67");
    choose(selectWith(panel, "beaver")!, "tiles");
    expect(rangeNamed(panel, "Course height")?.value).toBe("3.91");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "roof", roofType: "tiles", modelScale: 87, spacing: 3.91 });
    choosePattern(panel, "Knurling");
    expect(selectWith(panel, "87")).toBeUndefined();
    expect(rangeNamed(panel, "Spacing")?.value).toBe("3.00");
    choosePattern(panel, "Bricks");
    expect(rangeNamed(panel, "Course height")?.value).toBe("4.00");
  });

  it("lays half-timbering: its bracing, a storey's height, the beams' width and height, rails and how strong the grain is", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Half-timbering");
    const bracing = selectWith(panel, "knee")!;
    expect(bracing.value).toBe("mixed");
    expect([...bracing.options].map((option) => option.textContent)).toEqual(["None", "Braces", "St Andrew's crosses", "Corner braces", "Mixed"]);
    expect(card(panel).textContent).toContain("Braces at the ends, then crosses and corner braces in turn towards the middle.");
    expect(rangeNamed(panel, "Panel width")?.value).toBe("12.00");
    expect(rangeNamed(panel, "Storey height")?.value).toBe("30.00");
    expect(rangeNamed(panel, "Beam width")?.value).toBe("2.40");
    expect(rangeNamed(panel, "Rails per storey")?.value).toBe("1");
    // The depth is how far the beams stand out; they stand out, and the profile and a groove's width are not theirs.
    expect(rangeNamed(panel, "Beam height")?.value).toBe("0.80");
    expect(rangeNamed(panel, "Depth")).toBeUndefined();
    expect(selectWith(panel, "outward")?.value).toBe("outward");
    // The grain from none through fine to strong, starting as it was when it was only on or off.
    const grain = rangeNamed(panel, "Wood grain (%)")!;
    expect(grain.value).toBe("50");
    expect(card(panel).textContent).toContain("0 %: none. Below 50 % finer: more grooves, thinner and shallower. Above 50 % stronger: two wide, deep ones.");
    type(grain, "20");
    choose(bracing, "cross");
    expect(card(panel).textContent).toContain("An X in the panel under the lowest rail.");
    act(() => button(panel, "More")!.click());
    expect(rangeNamed(panel, "Groove width (%)")).toBeUndefined();
    expect(selectWith(panel, "pointed")).toBeUndefined();
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "timber", timberBracing: "cross", spacing: 12, timberHeight: 30, timberBeam: 2.4, timberRails: 1, timberGrain: 0.2, depth: 0.8, direction: "outward", keepEdges: false });
    // Leaving it gives knurling its own spacing, depth and direction back.
    choosePattern(panel, "Knurling");
    expect(rangeNamed(panel, "Spacing")?.value).toBe("3.00");
    expect(rangeNamed(panel, "Depth")?.value).toBe("0.60");
    expect(selectWith(panel, "outward")?.value).toBe("inward");
  });

  it("lays hammered dents: soft and round from the start, their size and arrangement, and hands them to the editor (#1892)", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Hammered");
    expect(patternField(panel).querySelector("img")?.getAttribute("src")).toBe("assets/editor/surface-patterns/hammered.png");
    expect(rangeNamed(panel, "Spacing")?.value).toBe("5.00");
    expect(rangeNamed(panel, "Depth")?.value).toBe("0.50");
    expect(rangeNamed(panel, "Arrangement")?.value).toBe("1");
    expect(card(panel).textContent).toContain("Round dents like hammer strikes");
    expect(card(panel).textContent).not.toContain("Another number lays the cells or grains out anew.");
    type(rangeNamed(panel, "Arrangement")!, "7");
    act(() => button(panel, "More")!.click());
    expect(rangeNamed(panel, "Dent size (%)")?.value).toBe("60");
    expect(selectWith(panel, "round")?.value).toBe("round");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "hammered", spacing: 5, depth: 0.5, width: 0.6, profile: "round", direction: "inward", seed: 7 });
  });

  it("pads the body: styles, seams, covers and buttons, whose faces take a picture too, and hands them to the editor", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Tufted");
    expect(patternField(panel).querySelector("img")?.getAttribute("src")).toBe("assets/editor/surface-patterns/tufted.png");
    expect(rangeNamed(panel, "Cushion width")?.value).toBe("12.00");
    expect(rangeNamed(panel, "Depth")?.value).toBe("2.00");
    expect(selectWith(panel, "outward")?.value).toBe("outward");
    expect(card(panel).textContent).toContain("Cushions as on a buttoned sofa");
    // A crease has no width, a smooth cover no spacing, a plain button no picture.
    expect(rangeNamed(panel, "Seam width")).toBeUndefined();
    expect(rangeNamed(panel, "Cover spacing")).toBeUndefined();
    expect(selectWith(panel, "topography")).toBeUndefined();
    choose(selectWith(panel, "stitched")!, "stitched");
    expect(rangeNamed(panel, "Seam width")?.value).toBe("0.80");
    choose(selectWith(panel, "leather")!, "leather");
    expect(rangeNamed(panel, "Cover spacing")?.value).toBe("1.60");
    choose(selectWith(panel, "rings")!, "image");
    expect(selectWith(panel, "topography")?.value).toBe("topography");
    choose(selectWith(panel, "topography")!, "spiral");
    // The picture on a button does not change how wide the cushions are.
    expect(rangeNamed(panel, "Cushion width")?.value).toBe("12.00");
    choose(selectWith(panel, "hexagon")!, "square");
    expect(rangeNamed(panel, "Curved seams (%)")).toBeUndefined();
    act(() => button(panel, "More")!.click());
    // Neither a groove's width nor its profile.
    expect(selectWith(panel, "pointed")).toBeUndefined();
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "tufted", spacing: 12, depth: 2, direction: "outward", tuftStyle: "square", tuftSeam: "stitched", tuftSurface: "leather", tuftButton: "round", tuftButtonSurface: "image", image: "spiral" });
    // Without buttons all their settings go.
    choose(selectWith(panel, "faceted")!, "none");
    expect(rangeNamed(panel, "Button width")).toBeUndefined();
    expect(selectWith(panel, "rings")).toBeUndefined();
  });

  it("lays wrinkle paint: raised soft ridges from the start, in space without a projection, their width and arrangement, and hands them to the editor (#2535)", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Wrinkle paint");
    expect(patternField(panel).querySelector("img")?.getAttribute("src")).toBe("assets/editor/surface-patterns/wrinkle.png");
    expect(rangeNamed(panel, "Wrinkle size")?.value).toBe("3.00");
    expect(rangeNamed(panel, "Depth")?.value).toBe("0.40");
    expect(rangeNamed(panel, "Arrangement")?.value).toBe("1");
    expect(card(panel).textContent).toContain("Fine, winding ridges as wrinkle paint leaves them");
    // It lies in space as grain does: no projection to choose, a word on why instead.
    expect(selectWith(panel, "cylinder")).toBeFalsy();
    expect(card(panel).textContent).toContain("Wrinkle paint lies in space like grain");
    type(rangeNamed(panel, "Arrangement")!, "5");
    act(() => button(panel, "More")!.click());
    expect(rangeNamed(panel, "Ridge width (%)")?.value).toBe("40");
    expect(selectWith(panel, "round")?.value).toBe("round");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "wrinkle", spacing: 3, depth: 0.4, width: 0.4, profile: "round", direction: "outward", seed: 5 });
  });

  it("lays a map's contour lines or terraces: raised from the start, the kind with its depth, the arrangement, and hands them to the editor (#1892)", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Topographic");
    expect(patternField(panel).querySelector("img")?.getAttribute("src")).toBe("assets/editor/surface-patterns/topographic.png");
    expect(rangeNamed(panel, "Line distance")?.value).toBe("4.00");
    expect(rangeNamed(panel, "Depth")?.value).toBe("0.40");
    expect(rangeNamed(panel, "Arrangement")?.value).toBe("1");
    expect(selectWith(panel, "terraces")?.value).toBe("lines");
    expect(card(panel).textContent).toContain("The contour lines of a map over rolling land");
    // Terraces come with the depth their eight steps want; back to lines, the lines' depth.
    choose(selectWith(panel, "terraces")!, "terraces");
    expect(rangeNamed(panel, "Depth")?.value).toBe("1.60");
    choose(selectWith(panel, "terraces")!, "lines");
    expect(rangeNamed(panel, "Depth")?.value).toBe("0.40");
    choose(selectWith(panel, "terraces")!, "terraces");
    type(rangeNamed(panel, "Arrangement")!, "7");
    act(() => button(panel, "More")!.click());
    expect(rangeNamed(panel, "Line width (%)")?.value).toBe("30");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "topographic", topoStyle: "terraces", spacing: 4, depth: 1.6, width: 0.3, profile: "round", direction: "outward", seed: 7 });
  });

  it("lays a stone wall: stone size, how different and how round, the joint and the arrangement", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Stone wall");
    expect(rangeNamed(panel, "Stone size")?.value).toBe("8.00");
    expect(rangeNamed(panel, "Size variation (%)")?.value).toBe("50");
    expect(rangeNamed(panel, "Roundness (%)")?.value).toBe("50");
    expect(card(panel).textContent).toContain("0 %: broken stone with sharp edges, 100 %: rounded field stones.");
    expect(rangeNamed(panel, "Joint width")?.value).toBe("0.80");
    expect(rangeNamed(panel, "Arrangement")?.value).toBe("1");
    expect(selectWith(panel, "outward")?.value).toBe("outward");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "stones", spacing: 8, stoneVary: 0.5, stoneRound: 0.5, stoneJoint: 0.8, seed: 1, depth: 0.8, direction: "outward" });
  });

  it("lays squares and triangles with a gap in mm, from the bottom edge if asked, and hands them to the editor", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Squares");
    expect(rangeNamed(panel, "Square size")?.value).toBe("4.00");
    expect(rangeNamed(panel, "Gap")?.value).toBe("2.00");
    expect(selectWith(panel, "outward")?.value).toBe("outward");
    const fromBottom = [...card(panel).querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent === "From the bottom edge")!.querySelector("input")!;
    expect(fromBottom.checked).toBe(false);
    act(() => fromBottom.click());
    // A tile has no width of its own share: no groove width under More, and the profile tells what it makes of a tile.
    act(() => button(panel, "More")!.click());
    expect(rangeNamed(panel, "Groove width (%)")).toBeUndefined();
    expect(card(panel).textContent).toContain("pointed makes pyramids");
    choosePattern(panel, "Triangles");
    expect(rangeNamed(panel, "Triangle size")?.value).toBe("6.00");
    // The checkerboard is the squares' alone (Discussion #2801).
    expect(rangeNamed(panel, "Checkerboard (%)")).toBeUndefined();
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "triangles", spacing: 6, tileGap: 2, tileFromBottom: true, profile: "flat", direction: "outward" });
    // Leaving them gives knurling its own spacing and direction back.
    choosePattern(panel, "Knurling");
    expect(rangeNamed(panel, "Spacing")?.value).toBe("3.00");
    expect(selectWith(panel, "outward")?.value).toBe("inward");
  });

  it("makes a checkerboard of the squares, every other one lower, and hands the share to the editor (Discussion #2801)", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Squares");
    expect(rangeNamed(panel, "Checkerboard (%)")?.value).toBe("0");
    expect(card(panel).textContent).toContain("Every other square, as on a chessboard");
    type(rangeNamed(panel, "Checkerboard (%)")!, "100");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "squares", spacing: 4, tileGap: 2, tileChecker: 1, direction: "outward" });
  });

  it("starts a bark at its tree's size and depth, with the annual rings on the ends", () => {
    const { panel } = mount(cylinder);
    choosePattern(panel, "Bark");
    const tree = selectWith(panel, "birch")!;
    expect(tree.value).toBe("oak");
    expect([...tree.options].map((option) => option.textContent)).toEqual(["Oak", "Pine", "Spruce", "Birch", "Beech"]);
    expect(rangeNamed(panel, "Bark size")?.value).toBe("8.00");
    expect(rangeNamed(panel, "Depth")?.value).toBe("1.50");
    expect(rangeNamed(panel, "Ring width")?.value).toBe("3.00");
    choose(tree, "birch");
    expect(rangeNamed(panel, "Bark size")?.value).toBe("10.00");
    expect(rangeNamed(panel, "Depth")?.value).toBe("0.60");
    // Leaving bark gives knurling its own spacing and depth back.
    choosePattern(panel, "Knurling");
    expect(rangeNamed(panel, "Spacing")?.value).toBe("3.00");
    expect(rangeNamed(panel, "Depth")?.value).toBe("0.60");
  });

  it("lays wood grain by wood, cut and ring width, and hands them to the editor", async () => {
    const { panel, calls } = mount(cylinder);
    choosePattern(panel, "Wood grain");
    const wood = selectWith(panel, "walnut")!;
    expect([...wood.options].map((option) => option.textContent)).toEqual(["Oak", "Ash", "Beech", "Pine", "Walnut"]);
    expect(selectWith(panel, "flatSawn")?.value).toBe("log");
    expect(rangeNamed(panel, "Ring width")?.value).toBe("3.00");
    choose(wood, "pine");
    expect(rangeNamed(panel, "Ring width")?.value).toBe("4.00");
    choose(selectWith(panel, "flatSawn")!, "flatSawn");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "wood", woodType: "pine", woodCut: "flatSawn", ringWidth: 4, topFree: 0, bottomFree: 0 });
  });

  it("shows a textured body's settings, to change or to remove", async () => {
    const grooves = normalizeSurfaceTexture({ pattern: "grooves", spacing: 4, depth: 0.5, angle: 0 });
    const textured = surfaceTexturedShape(cylinder, textureSurfacePositions(surfaceTextureInput(cylinder), grooves, 150_000).positions, grooves)!;
    const { panel, calls } = mount(textured);
    expect(patternShown(panel)).toBe("Grooves");
    expect(rangeNamed(panel, "Spacing")?.value).toBe("4.00");
    await act(async () => button(panel, "Change texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "grooves", spacing: 4, depth: 0.5 });
    act(() => button(panel, "Remove texture")!.click());
    expect(calls.removed).toBe(1);
  });

  it("picks faces in the view: the editor gets the clicks, the card the faces, and only they get the pattern", async () => {
    const { panel, calls, render } = mount(cylinder);
    expect(card(panel).textContent).toContain("The pattern goes on every face.");
    act(() => button(panel, "Pick faces")!.click());
    expect(calls.picks).toEqual([[]]);
    // A click on the top in the view comes back from the editor as the faces picked so far.
    const top: SurfaceTextureFace = { at: [0.5, 1, 0.5], normal: [0, 1, 0] };
    render({ surfaceFacePicking: true, surfacePickedFaces: [top] });
    expect(card(panel).textContent).toContain("Picked faces: 1. Only they get the pattern.");
    expect(button(panel, "Done picking")).toBeDefined();
    // Picked faces say where it goes: the smooth top and bottom and the height band leave the card.
    act(() => button(panel, "More")!.click());
    expect(rangeNamed(panel, "Top smooth to (°)")).toBeUndefined();
    expect(rangeNamed(panel, "Fade in over")).toBeDefined();
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.picks.at(-1)).toBeNull();
    expect(calls.applied[0].faces).toEqual([top]);
    // Every face again: none picked, and picking starts over from none.
    render({ surfaceFacePicking: true, surfacePickedFaces: [top] });
    act(() => button(panel, "Every face again")!.click());
    expect(calls.picks.at(-1)).toEqual([]);
    render({ surfaceFacePicking: false, surfacePickedFaces: null });
    expect(card(panel).textContent).toContain("The pattern goes on every face.");
  });

  it("lets a box be a texture mask, which turns it transparent", () => {
    const box = canonicalizeShape({ ...cylinder, id: "b1", name: "Box", kind: "box" });
    const { panel, calls } = mount(box);
    const mask = [...panel.querySelectorAll<HTMLSelectElement>("select")].find((select) => [...select.options].some((option) => option.value === "exclude"))!;
    expect(mask.value).toBe("none");
    choose(mask, "exclude");
    expect(calls.updates.at(-1)).toEqual({ surfaceTextureMask: "exclude", transparent: true });
  });

  it("puts a second pattern on faces of its own: a tab per layer, its faces asked for, every layer handed to the editor", async () => {
    const { panel, calls, render } = mount(cylinder);
    const tabs = () => [...card(panel).querySelectorAll<HTMLButtonElement>(".surface-layers [role=tab]")];
    const apply = () => button(panel, "Apply texture")!;
    expect(tabs()).toHaveLength(1);
    choosePattern(panel, "Grooves");
    // A new layer asks for its faces at once: picking starts with none.
    act(() => button(panel, "Texture group")!.click());
    expect(tabs().map((tab) => tab.textContent)).toEqual(["1Grooves", "2Knurling"]);
    expect(tabs()[1].getAttribute("aria-selected")).toBe("true");
    expect(calls.picks.at(-1)).toEqual([]);
    render({ surfaceFacePicking: true, surfacePickedFaces: [] });
    expect(card(panel).textContent).toContain("Pick the faces for this texture group");
    expect(card(panel).textContent).toContain("Texture group 2 has no faces yet");
    expect(apply().disabled).toBe(true);
    // The top clicked in the view belongs to the second layer; the first now takes the faces left over.
    const top: SurfaceTextureFace = { at: [0.5, 1, 0.5], normal: [0, 1, 0] };
    render({ surfaceFacePicking: true, surfacePickedFaces: [top] });
    expect(card(panel).textContent).toContain("Picked faces: 1. Only they get the pattern.");
    expect(apply().disabled).toBe(false);
    act(() => tabs()[0].click());
    expect(card(panel).textContent).toContain("The pattern goes on the faces the other texture groups leave free.");
    expect(patternShown(panel)).toBe("Grooves");
    await act(async () => apply().click());
    expect(calls.applied[0]).toMatchObject({ pattern: "grooves", faces: [] });
    expect(calls.layers[0]).toHaveLength(1);
    expect(calls.layers[0][0]).toMatchObject({ pattern: "knurl", faces: [top] });
  });

  it("takes a layer away again, and shows a textured body's layers to change", () => {
    const grooves = normalizeSurfaceTexture({ pattern: "grooves" });
    const knurl = normalizeSurfaceTexture({ pattern: "knurl", faces: [{ at: [0.5, 1, 0.5], normal: [0, 1, 0] }] });
    const textured = surfaceTexturedShape(cylinder, textureSurfacePositions(surfaceTextureInput(cylinder), grooves, 150_000).positions, grooves, Date.now(), [knurl])!;
    const { panel } = mount(textured);
    const tabs = () => [...card(panel).querySelectorAll<HTMLButtonElement>(".surface-layers [role=tab]")];
    expect(tabs().map((tab) => tab.textContent)).toEqual(["1Grooves", "2Knurling"]);
    expect(card(panel).textContent).toContain("Grooves + Knurling");
    act(() => tabs()[1].click());
    expect(card(panel).textContent).toContain("Picked faces: 1. Only they get the pattern.");
    act(() => button(panel, "Remove this texture group")!.click());
    expect(tabs().map((tab) => tab.textContent)).toEqual(["1Grooves"]);
  });

  it("copies a textured body's texture onto another textured body, keeping that one's place and further groups (Discussion #2333)", async () => {
    // The first body carries slates; the second grooves on all but its top, which a knurled group of its own takes.
    const slates = normalizeSurfaceTexture({ pattern: "roof", roofType: "slate", spacing: 7, depth: 0.8 });
    const from = surfaceTexturedShape(cylinder, textureSurfacePositions(surfaceTextureInput(cylinder), slates, 150_000).positions, slates)!;
    const source = mount(from);
    act(() => button(source.panel, "Copy texture")!.click());
    expect(card(source.panel).textContent).toContain("Roof copied.");
    act(() => root?.unmount());
    container?.remove();
    const grooves = normalizeSurfaceTexture({ pattern: "grooves" });
    const knurl = normalizeSurfaceTexture({ pattern: "knurl", faces: [{ at: [0.5, 1, 0.5], normal: [0, 1, 0] }] });
    const other = { ...cylinder, id: "c2" };
    const onto = surfaceTexturedShape(other, textureSurfacePositions(surfaceTextureInput(other), grooves, 150_000).positions, grooves, Date.now(), [knurl])!;
    const { panel, calls } = mount(onto);
    await act(async () => button(panel, "Paste texture")!.click());
    // Made at once with the copied slates; the knurled top stays as it was.
    expect(calls.applied[0]).toMatchObject({ pattern: "roof", roofType: "slate", spacing: 7, depth: 0.8, faces: [] });
    expect(calls.layers[0]).toHaveLength(1);
    expect(calls.layers[0][0]).toMatchObject({ pattern: "knurl" });
    expect(patternShown(panel)).toBe("Roof");
  });

  /** A check box of the card by its words. */
  const check = (panel: HTMLElement, name: string) => [...card(panel).querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent === name)?.querySelector("input");
  const swatch = (panel: HTMLElement) => card(panel).querySelector<HTMLInputElement>(".surface-pattern-color input[type=color]");

  it("makes the pattern a part of its own in a colour of its own (Discussion #1347), raised or cut in", async () => {
    const { panel, calls } = mount(cylinder);
    expect(check(panel, "Pattern as its own part")?.checked).toBe(false);
    expect(swatch(panel)).toBeNull();
    act(() => check(panel, "Pattern as its own part")!.click());
    // Knurling goes into the body: the part fills the cut. It starts white against the orange body.
    expect(card(panel).textContent).toContain("fills the cut up to the surface");
    expect(swatch(panel)?.value).toBe("#ffffff");
    act(() => {
      swatch(panel)!.value = "#33983d";
      swatch(panel)!.dispatchEvent(new Event("change"));
    });
    expect(swatch(panel)?.value).toBe("#33983d");
    // Both ways there is no body under it: it stays one with the body.
    choose(selectWith(panel, "both")!, "both");
    expect(card(panel).textContent).toContain("the pattern stays one with the body");
    choose(selectWith(panel, "both")!, "outward");
    expect(card(panel).textContent).toContain("the body stays as it was");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "knurl", direction: "outward", patternPart: true, patternColor: "#33983d" });
  });

  it("lets the cracks have their gold or the pattern part, one or the other", () => {
    const { panel } = mount(cylinder);
    choosePattern(panel, "Cracks (kintsugi)");
    act(() => check(panel, "Gold filling as a part of its own")!.click());
    expect(check(panel, "Gold filling as a part of its own")?.checked).toBe(true);
    act(() => check(panel, "Pattern as its own part")!.click());
    expect(check(panel, "Pattern as its own part")?.checked).toBe(true);
    expect(check(panel, "Gold filling as a part of its own")?.checked).toBe(false);
    act(() => check(panel, "Gold filling as a part of its own")!.click());
    expect(check(panel, "Pattern as its own part")?.checked).toBe(false);
  });

  it("offers every brick as a body of its own, with bricks as their own part on one layer (Discussion #3023)", async () => {
    const { panel, calls } = mount(cylinder);
    act(() => check(panel, "Pattern as its own part")!.click());
    expect(check(panel, "Loose bricks")).toBeFalsy();
    choosePattern(panel, "Bricks");
    expect(card(panel).textContent).not.toContain("Uneven sizes");
    act(() => button(panel, "More")!.click());
    const unused = ["Direction", "Laid on", "Fade", "Profile", "Detail"];
    for (const field of unused) expect(card(panel).textContent).toContain(field);
    act(() => check(panel, "Loose bricks")!.click());
    // Loose bricks always lie on the flat faces, standing out.
    for (const field of unused) expect(card(panel).textContent).not.toContain(field);
    expect(card(panel).textContent).toContain("Every brick becomes a body of its own");
    expect(card(panel).textContent).toContain("Uneven sizes (%)");
    await act(async () => button(panel, "Apply texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "bricks", patternPart: true, brickLoose: true, brickSizes: 0, brickPlaster: 0 });
    expect(card(panel).textContent).toContain("Plaster over the bricks (%)");
    // As far as the setting goes (95 %): the end of the slider would do nothing.
    expect([...card(panel).querySelectorAll<HTMLInputElement>("input[type=range]")].map((input) => input.max)).toContain("95");
    // The rest of the plaster's settings come with the plaster.
    expect(card(panel).textContent).not.toContain("Size of the bare patches");
  });

  it("shows a body with its pattern part as it was made, to change or to remove", async () => {
    const settings = normalizeSurfaceTexture({ pattern: "grooves", spacing: 4, depth: 0.5, direction: "outward", patternPart: true, patternColor: "#111111" });
    const bundle = surfaceTextureResultShape(cylinder, null, textureSurfacePositions(surfaceTextureInput(cylinder), settings, 150_000), settings, [], "Cylinder – Pattern")!;
    expect(bundle.groupOperation).toBe("bundle");
    const { panel, calls } = mount(bundle);
    expect(patternShown(panel)).toBe("Grooves");
    expect(check(panel, "Pattern as its own part")?.checked).toBe(true);
    expect(swatch(panel)?.value).toBe("#111111");
    await act(async () => button(panel, "Change texture")!.click());
    expect(calls.applied[0]).toMatchObject({ pattern: "grooves", patternPart: true, patternColor: "#111111" });
    act(() => button(panel, "Remove texture")!.click());
    expect(calls.removed).toBe(1);
  }, 30_000);
});
