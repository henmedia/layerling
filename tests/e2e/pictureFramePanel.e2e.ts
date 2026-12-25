// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The picture frame (Discussion #2448) in the settings panel: its rows follow the outline, the mat and the outer edge,
 * the line under the picture size says what glass and backing are cut to, and every change goes out as the frame's
 * settings with its box fitted to them.
 */
beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function frame(settings: PictureFrameSettings = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const shape = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }) as WorkplaneShape;
  return { ...shape, pictureFrame: { ...shape.pictureFrame, ...settings }, ...pictureFrameNaturalSize({ ...shape.pictureFrame, ...settings }) };
}

function mount(shape: WorkplaneShape, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}, split: { pieces: number | null } | null = null, onSplit?: () => void) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {}, pictureFrameSplit: split, onPictureFrameSplit: onSplit }));
  });
  return container;
}

const rangeNames = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLElement>("label.range-property .range-property-name")].map((name) => name.textContent);
/** The select that offers this choice: the fields have no names of their own, their choices tell them apart. */
const selectWith = (panel: HTMLElement, value: string) => [...panel.querySelectorAll<HTMLSelectElement>("select")].find((select) => [...select.options].some((option) => option.value === value));
const text = (panel: HTMLElement) => panel.textContent ?? "";

function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("The picture frame in the settings panel", () => {
  it("offers the four outlines, nine profiles, five outer edges and the glass", () => {
    const panel = mount(frame());
    expect([...selectWith(panel, "oval")!.options].map((option) => option.textContent)).toEqual(["Rectangle", "Rounded corners", "Arch on top", "Oval or circle"]);
    expect([...selectWith(panel, "ogee")!.options].map((option) => option.value)).toEqual(["flat", "bevel", "rising", "cove", "bead", "ogee", "steps", "astragal", "channel"]);
    expect([...selectWith(panel, "zigzag")!.options].map((option) => option.value)).toEqual(["plain", "waves", "scallops", "pearls", "zigzag"]);
    expect(selectWith(panel, "acrylic1")!.value).toBe("acrylic1");
    expect(selectWith(panel, "A4")!.value).toBe("13x18");
  });

  it("offers a hinge that closes flat only where there is a hinge, and says how far it stands out (Discussion #2883)", () => {
    expect(text(mount(frame()))).not.toContain("Closes flat");
    expect(text(mount(frame({ pictures: "hinge", outline: "oval" })))).not.toContain("Closes flat");
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount(frame({ pictures: "hinge" }), (patch) => patches.push(patch));
    expect(text(panel)).toContain("stands out 3.7 mm at the front");
    const row = [...panel.querySelectorAll<HTMLElement>("label, .property-toggle, .toggle-property")].find((entry) => entry.textContent?.includes("Closes flat"))!;
    const control = row.querySelector<HTMLElement>("input, button") ?? row;
    act(() => control.click());
    expect(patches[0].pictureFrame?.hingeFlat).toBe(false);
    expect(patches[0].height).toBeLessThan(pictureFrameNaturalSize({ pictures: "hinge", hingeFlat: true }).height - 3);
  });

  it("says what glass, mat and backing are cut to and how deep the rabbet is", () => {
    const panel = mount(frame());
    expect(text(panel)).toContain("Glass, mat and backing at most 131 × 181 mm. Visible: 122 × 172 mm. Rabbet depth: 6.2 mm.");
    const matted = mount(frame({ mat: true }));
    expect(text(matted)).toContain("Mat window: 126 × 176 mm.");
  });

  it("shows the corner radius, the mat's rows and the edge's rows only where they are used", () => {
    const plain = rangeNames(mount(frame()));
    expect(plain).not.toContain("Corner radius");
    expect(plain).not.toContain("Mat border");
    expect(plain).not.toContain("Edge depth");
    const rich = rangeNames(mount(frame({ outline: "rounded", mat: true, edge: "pearls" })));
    expect(rich).toEqual(expect.arrayContaining(["Corner radius", "Mat border", "Mat thickness", "Edge depth", "Edge spacing"]));
  });

  it("sends a new profile or picture size as the frame's settings with the box fitted to them", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const shape = frame();
    const panel = mount(shape, (patch) => patches.push(patch));
    choose(selectWith(panel, "bead")!, "bead");
    expect(patches.at(-1)?.pictureFrame?.profile).toBe("bead");
    expect(patches.at(-1)?.height).toBeCloseTo(pictureFrameNaturalSize({ profile: "bead" }).height, 6);
    choose(selectWith(panel, "A4")!, "A4");
    const a4 = patches.at(-1)!;
    expect(a4.pictureFrame).toMatchObject({ artWidth: 210, artHeight: 297 });
    expect(a4.width).toBeCloseTo(pictureFrameNaturalSize({ artWidth: 210, artHeight: 297 }).width, 6);
    expect(a4.depth).toBeGreaterThan(shape.depth!);
  });

  it("swaps portrait and landscape with a button, and the ready sizes follow (Discussion #2980)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const swap = (panel: HTMLElement) => panel.querySelector<HTMLButtonElement>("[data-testid=picture-frame-swap]")!;
    const upright = mount(frame(), (patch) => patches.push(patch));
    expect(swap(upright).textContent).toBe("Swap portrait and landscape");
    act(() => swap(upright).click());
    expect(patches.at(-1)?.pictureFrame).toMatchObject({ artWidth: 180, artHeight: 130 });
    expect(patches.at(-1)!.width!).toBeGreaterThan(patches.at(-1)!.depth!);

    const landscape = mount(frame({ artWidth: 180, artHeight: 130 }), (patch) => patches.push(patch));
    const sizes = selectWith(landscape, "A4")!;
    expect(sizes.value).toBe("13x18");
    expect(sizes.selectedOptions[0].textContent).toBe("18 × 13 cm");
    choose(sizes, "A4");
    expect(patches.at(-1)?.pictureFrame).toMatchObject({ artWidth: 297, artHeight: 210 });

    expect(swap(mount(frame({ artWidth: 200, artHeight: 200 }))).disabled).toBe(true);
  });

  it("offers keyhole hangers, says what fits in them, and says when the moulding has no room (Discussion #2690)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount(frame(), (patch) => patches.push(patch));
    const hangers = selectWith(panel, "center")!;
    expect([...hangers.options].map((option) => option.textContent)).toEqual(["None", "Keyhole in the middle", "Two keyholes"]);
    expect(hangers.value).toBe("none");
    expect(text(panel)).not.toContain("Keyhole slots");
    choose(hangers, "two");
    expect(patches.at(-1)?.pictureFrame?.hangers).toBe("two");
    const two = mount(frame({ hangers: "two" }));
    expect(text(two)).toContain("for a nail or screw with a head up to 8 mm and a shank up to 4 mm");
    expect(text(two)).toMatch(/The two slots are \d+ mm apart\./);
    const narrow = mount(frame({ hangers: "center", profileWidth: 10, overlap: 2 }));
    expect(text(narrow)).toContain("No room for hangers: make the moulding wider or higher.");
  });

  it("offers turn buttons that hold the backing, says how many and how far they reach, and when there is no room (Discussion #2883)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount(frame(), (patch) => patches.push(patch));
    const buttons = selectWith(panel, "one")!;
    expect([...buttons.options].map((option) => option.textContent)).toEqual(["None", "One on each side", "Two on each side"]);
    expect(buttons.value).toBe("none");
    choose(buttons, "one");
    expect(patches.at(-1)?.pictureFrame?.turnButtons).toBe("one");
    const one = mount(frame({ turnButtons: "one" }));
    expect(text(one)).toMatch(/4 turn buttons print in place in pockets on the back\..*it reaches [\d.]+ mm over the backing and holds it\./);
    const narrow = mount(frame({ turnButtons: "one", profileWidth: 12 }));
    expect(text(narrow)).toContain("No room for turn buttons: make the moulding wider or higher.");
  });

  it("offers two pictures side by side or with a hinge, and says how the hinge goes together (Discussion #2883)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount(frame(), (patch) => patches.push(patch));
    const pictures = selectWith(panel, "joined")!;
    expect([...pictures.options].map((option) => option.textContent)).toEqual(["One picture", "Two side by side", "Two with a hinge"]);
    expect(pictures.value).toBe("single");
    choose(pictures, "joined");
    expect(patches.at(-1)?.pictureFrame?.pictures).toBe("joined");
    expect(text(mount(frame({ pictures: "joined" })))).toContain("share one bar in the middle.");
    expect(text(mount(frame({ pictures: "hinge" })))).toMatch(/push \d+ mm of 1\.75 mm filament through each hinge/);
    expect(text(mount(frame({ pictures: "hinge", outline: "oval" })))).toContain("This shape has no straight side for a hinge");
  });

  it("offers Split to fit the printer and says whether the frame fits whole or how many pieces it takes", () => {
    let opened = 0;
    const button = (panel: HTMLElement) => panel.querySelector<HTMLButtonElement>("[data-testid=picture-frame-split]");
    const hint = (panel: HTMLElement) => panel.querySelector("[data-testid=picture-frame-split-hint]")?.textContent;
    const six = mount(frame(), () => {}, { pieces: 6 }, () => { opened += 1; });
    expect(button(six)?.textContent).toBe("Split to fit the printer");
    expect(hint(six)).toBe("Split, in “Fit printer”, cuts the frame into 6 pieces that fit the plate and are joined with connectors.");
    act(() => button(six)!.click());
    expect(opened).toBe(1);
    expect(hint(mount(frame(), () => {}, { pieces: 1 }, () => {}))).toBe("The frame fits the plate whole.");
    expect(hint(mount(frame(), () => {}, { pieces: null }, () => {}))).toBe("Split, in “Fit printer”, cuts the frame into pieces that fit the plate and are joined with connectors.");
    // Without the editor's handler (a locked frame, the history view) there is neither line nor button.
    const none = mount(frame());
    expect(button(none)).toBeNull();
    expect(hint(none)).toBeUndefined();
  });

  it("says at the three sizes on top that they only stretch the frame, openly once it is stretched (Discussion #2980)", () => {
    const line = "The outside size of the whole frame.";
    const lines = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLElement>(".property-hint")].filter((hint) => hint.textContent?.startsWith(line));
    const open = (panel: HTMLElement) => lines(panel).map((hint) => !hint.hidden);
    const own = frame();
    const panel = mount(own);
    expect(lines(panel)[0].textContent).toContain("use “Picture width” and “Picture height” below");
    expect(open(panel)).toEqual([false, false, false]);
    // One line is enough: the first stretched size shows it, the others keep it behind their i.
    expect(open(mount({ ...own, depth: own.depth! + 20 }))).toEqual([true, false, false]);
    expect(open(mount({ ...own, width: own.width! + 20, height: own.height + 5 }))).toEqual([false, true, false]);
    expect(open(mount({ ...own, height: own.height + 5 }))).toEqual([false, false, true]);
    // Rounding is not a stretch, and neither is another picture size, which builds the frame anew.
    expect(open(mount({ ...own, depth: own.depth! + 0.01 }))).toEqual([false, false, false]);
    expect(open(mount(frame({ artWidth: 297, artHeight: 210, hangers: "two", edge: "waves" })))).toEqual([false, false, false]);
  });
});
