// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import manifoldModule from "manifold-3d";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ledsPerMetre, LightLettersPanel, type LightLettersSelection } from "@/components/workplane/LightLettersPanel";
import { LIGHT_LETTERS_DEFAULTS, normalizeLightLettersSettings, type LightLetterForm, type LightLettersRecord, type LightLettersSettings, type LightOutline } from "@/lib/lightLetters";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { formatLengthWithUnit, leastLengthShown } from "@/lib/measurementUnits";
import { setPrinterPlay } from "@/lib/printerPlay";
import { SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibraryData";
import { displayShapeName, displayShapeNameIn, libraryShapeAssets, lightLettersAsset, tubeHolderAsset } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/* The light letters window: what it shows of the sign, what it says about the LED strip, and what it hands over. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// jsdom lays nothing out and cannot scroll to an entry of a list.
Element.prototype.scrollIntoView ??= () => {};

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<typeof import("@/lib/editorMeshCore")>()), getManifoldRuntime: () => kernel.runtime }));

const cleanups: Array<() => void> = [];
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
  await loadTextFonts();
});
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  setPrinterPlay(null);
});

type Create = (settings: LightLettersSettings, outline: LightOutline | null, bodyId: string | null, onProgress: (done: number, total: number) => void) => Promise<string | void>;
const TRIANGLE: LightOutline = { rings: [[[0, -30], [30, 30], [-30, 30]]] };

function mount(given: { form?: LightLetterForm; create?: Create; record?: LightLettersRecord; selection?: LightLettersSelection | null; take?: (id: string) => Promise<LightOutline>; workspace?: Partial<WorkplaneWorkspaceSettings> } = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const create = vi.fn<Create>(given.create ?? (async () => "sign-1"));
  const render = (selection = given.selection ?? null) => act(() => root.render(createElement(LightLettersPanel, {
    workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, ...given.workspace },
    form: given.form,
    editing: given.record ? { id: "sign", record: given.record } : null,
    selection,
    onTakeSelection: given.take ?? (async () => TRIANGLE),
    onClose: () => {},
    onCreate: create,
  })));
  render();
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, create, render };
}

const find = <T extends Element = HTMLElement>(host: HTMLElement, id: string) => host.querySelector<T & HTMLElement>(`[data-testid="light-letters-${id}"]`);
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 180)); });
const click = async (host: HTMLElement, id: string) => {
  await act(async () => { find(host, id)!.click(); });
  await settle();
};
const type = async (host: HTMLElement, value: string) => {
  const area = find<HTMLTextAreaElement>(host, "text")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(area, value);
    area.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle();
};
const path = (host: HTMLElement, name: string) => host.querySelector(`.light-letters-${name}`)!.getAttribute("d")!;
const note = (host: HTMLElement, id: string) => find(host, `note-${id}`)?.textContent ?? null;

describe("the light letters window", () => {
  it("draws the sign as it will be made, and hands over its settings", async () => {
    const { host, create } = mount();
    await settle();
    expect(path(host, "wall").match(/M/g)).toHaveLength(6);
    expect(path(host, "narrow")).toBe("");
    expect(note(host, "size")).toContain("8 parts");
    expect(note(host, "light")).toContain("50 LEDs");
    await type(host, "Pub");
    expect(note(host, "size")).toContain("6 parts");
    await click(host, "cover-in");
    await click(host, "base-bar");
    expect(note(host, "size")).toContain("4 parts");
    await click(host, "ok");
    const [settings, outline, body] = create.mock.calls[0];
    expect(settings).toEqual({ ...LIGHT_LETTERS_DEFAULTS, text: "Pub", cover: "in", base: "bar" });
    expect([outline, body]).toEqual([null, null]);
  });

  it("names the letters the strip is too wide for, and the height from which on it fits", async () => {
    const { host } = mount();
    await type(host, "Oi%");
    await click(host, "strip-12");
    expect(note(host, "narrow")).toMatch(/%.*\d+ mm on\.$/);
    expect(path(host, "narrow")).not.toBe("");
    await click(host, "place-wall");
    expect(note(host, "narrow")).toBeNull();
    expect(note(host, "light")).toBeNull();
    // A flat strip only has a place to show.
    expect(find(host, "guide-mark")).toBeNull();
  });

  it("cannot make a sign without letters, and says so", async () => {
    const { host } = mount();
    await type(host, "   ");
    expect(find<HTMLButtonElement>(host, "ok")!.disabled).toBe(true);
    expect(host.querySelector("[role=alert]")!.textContent).toBe("Type at least one letter");
    await type(host, "A");
    expect(host.querySelector("[role=alert]")).toBeNull();
    expect(find<HTMLButtonElement>(host, "ok")!.disabled).toBe(false);
  });

  it("offers a width of one's own for the strip only when it is asked for", async () => {
    const { host } = mount();
    await settle();
    const labels = () => [...host.querySelectorAll(".light-letters-panel label, .light-letters-panel .edge-modifier-field")].map((field) => field.textContent);
    const before = labels().filter((label) => label?.startsWith("Strip width")).length;
    await click(host, "strip-own");
    expect(labels().filter((label) => label?.startsWith("Strip width")).length).toBeGreaterThan(before);
    // A sign made with an odd width opens with the field.
    const { host: again } = mount({ record: { settings: normalizeLightLettersSettings({ strip: 7 }) } });
    await settle();
    expect(find(again, "strip-own")!.getAttribute("aria-checked")).toBe("true");
  });

  it("takes the outline of the selected body, and that body's own height", async () => {
    const { host, create, render } = mount();
    await click(host, "source-outline");
    expect(find<HTMLButtonElement>(host, "selection")!.disabled).toBe(true);
    expect(host.querySelector("[role=alert]")!.textContent).toBe("Choose a body or a drawing for the outline");
    render({ id: "heart-1", name: "Heart" });
    await click(host, "selection");
    expect(path(host, "wall").match(/M/g)).toHaveLength(1);
    await click(host, "ok");
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ source: "outline", height: 60 }), TRIANGLE, "heart-1", expect.any(Function), expect.objectContaining({ problem: null }));
  });

  it("stays where it is when a sign that is there takes another outline, and says no other", async () => {
    const { host } = mount({ record: { settings: normalizeLightLettersSettings({ source: "outline", height: 60 }), outline: TRIANGLE }, selection: { id: "heart", name: "Heart" } });
    await settle();
    expect(find(host, "selection")!.textContent).toContain("Outline: Heart");
    expect(find(host, "selection")!.textContent).not.toContain("place");
  });

  it("says that a cover in a thin wall has no ledge, in inches with a wall that is enough", async () => {
    const thin = normalizeLightLettersSettings({ text: "I", cover: "in", wall: 0.8, clearance: 0.2 });
    const { host } = mount({ record: { settings: thin } });
    await settle();
    expect(note(host, "ledge")).toContain("1.2 mm");
    const inches = mount({ record: { settings: thin }, workspace: { units: "Imperial", scale: "1:1 (inches)" } });
    await settle();
    expect(note(inches.host, "ledge")).toContain("1/16 in");
    // What is written down is enough when it is typed in: 12 mm are a hair more than 15/32 in.
    for (const inchFormat of ["fraction", "decimal"] as const) {
      const workspace = { units: "Imperial", scale: "1:1 (inches)", inchFormat };
      for (const least of [1.2, 12, 13.5, 137]) {
        const text = formatLengthWithUnit(leastLengthShown(least, workspace), { ...workspace, accuracy: 2 }).replace(" in", "");
        const typed = text.split(" ").reduce((sum, one) => sum + (one.includes("/") ? Number(one.split("/")[0]) / Number(one.split("/")[1]) : Number(one)), 0) * 25.4;
        expect(typed, `${least} ${text}`).toBeGreaterThanOrEqual(least - 1e-6);
        expect(typed, `${least} ${text}`).toBeLessThan(least + 0.5);
      }
    }
    expect(leastLengthShown(12, DEFAULT_WORKPLANE_WORKSPACE)).toBe(12);
    await click(host, "cover-on");
    expect(note(host, "ledge")).toBeNull();
  });

  it("says so when a body has no outline, and keeps the sign as it was", async () => {
    const { host } = mount({ selection: { id: "x", name: "X" }, take: async () => { throw new Error("No closed outline was found in it"); } });
    await click(host, "source-outline");
    await click(host, "selection");
    expect(host.querySelector("[role=alert]")!.textContent).toBe("No closed outline was found in it");
    await click(host, "source-text");
    expect(path(host, "wall").match(/M/g)).toHaveLength(6);
  });

  it("opens with the settings of the sign it is opened for", async () => {
    const record = { settings: normalizeLightLettersSettings({ source: "outline", height: 80, cover: "in", strip: 10 }), outline: TRIANGLE };
    const { host, create } = mount({ record });
    await settle();
    expect(find(host, "source-outline")!.getAttribute("aria-checked")).toBe("true");
    expect(find(host, "cover-in")!.getAttribute("aria-checked")).toBe("true");
    expect(find(host, "ok")!.textContent).toBe("Make them anew");
    await click(host, "ok");
    // Not from a body in the design: nothing there makes room for it.
    expect(create).toHaveBeenCalledWith(record.settings, TRIANGLE, null, expect.any(Function), expect.objectContaining({ problem: null }));
  });

  it("counts the parts while they are built, and shows why a sign could not be made", async () => {
    let tell: (done: number, total: number) => void = () => {};
    let fail: (reason: Error) => void = () => {};
    const { host } = mount({ create: (_settings, _outline, _body, onProgress) => new Promise((_, reject) => { tell = onProgress; fail = reject; }) });
    await settle();
    await click(host, "ok");
    await act(async () => tell(2, 8));
    expect(find(host, "ok")!.textContent).toBe("Building part 3 of 8 …");
    expect(find<HTMLButtonElement>(host, "ok")!.disabled).toBe(true);
    expect(find<HTMLTextAreaElement>(host, "text")!.disabled).toBe(true);
    await act(async () => fail(new Error("The sign could not be built")));
    expect(host.querySelector("[role=alert]")!.textContent).toBe("The sign could not be built");
    expect(find<HTMLButtonElement>(host, "ok")!.disabled).toBe(false);
  });

  it("starts from the printer's play where it is measured", async () => {
    setPrinterPlay(0.3);
    const { host, create } = mount();
    await settle();
    expect(host.textContent).toContain("From your fit test");
    await click(host, "ok");
    expect(create.mock.calls[0][0].clearance).toBe(0.3);
  });

  it("warns of a part larger than the print bed, and writes lengths in the unit of the design", async () => {
    const { host } = mount({ workspace: { width: 200, depth: 200 } });
    await settle();
    expect(note(host, "plate")).toBeNull();
    await click(host, "base-plate");
    expect(note(host, "plate")).toContain("200 mm × 200 mm");
    const inches = mount({ workspace: { units: "Imperial", scale: "1:1 (inches)" } });
    await settle();
    expect(note(inches.host, "size")).toMatch(/\bin\b/);
    // The strip's own width stays what is printed on its reel.
    expect(find(inches.host, "strip-10")!.textContent).toBe("10 mm");
  });

  const press = async (host: HTMLElement, id: string, key: string, shiftKey = false) => {
    await act(async () => { find(host, id)!.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true })); });
    await settle();
  };
  const handles = (host: HTMLElement, kind: string) => [...host.querySelectorAll<SVGCircleElement>(`[data-testid^="light-letters-handle-${kind}-"]`)];
  const made = async (view: ReturnType<typeof mount>) => {
    await click(view.host, "ok");
    return view.create.mock.calls.at(-1)![0];
  };

  it("moves the cable where it is wanted, adds and takes away holes, and leaves all to the sign again", async () => {
    const view = mount();
    const { host } = view;
    await settle();
    await type(host, "HI");
    const [cable] = handles(host, "cable");
    const before = Number(cable.getAttribute("cx"));
    await press(host, cable.dataset.testid!.replace("light-letters-", ""), "ArrowRight");
    expect(Number(handles(host, "cable")[0].getAttribute("cx"))).toBeCloseTo(before + 1, 0);
    await click(host, "add-cable");
    expect(handles(host, "cable")).toHaveLength(2);
    expect((await made(view)).places).toEqual([expect.objectContaining({ kind: "cable", letter: 0 }), expect.objectContaining({ kind: "cable", letter: 1 })]);
    await click(host, "add-mount");
    expect(find(host, "mount-screws")!.getAttribute("aria-checked")).toBe("true");
    expect(handles(host, "mount")).toHaveLength(1);
    await press(host, handles(host, "cable")[1].dataset.testid!.replace("light-letters-", ""), "Delete");
    expect(handles(host, "cable")).toHaveLength(1);
    await press(host, handles(host, "cable")[0].dataset.testid!.replace("light-letters-", ""), "Delete");
    expect(find(host, "cable-none")!.getAttribute("aria-checked")).toBe("true");
    await click(host, "places-reset");
    expect((await made(view)).places).toEqual([]);
  });

  it("lets a dot be dragged onto a wall, where the cable comes out through it", async () => {
    vi.stubGlobal("DOMPoint", class { constructor(public x: number, public y: number) {} matrixTransform() { return this; } });
    cleanups.push(() => vi.unstubAllGlobals());
    const { host } = mount();
    await settle();
    await type(host, "I");
    expect(path(host, "opening")).toBe("");
    const [dot] = handles(host, "cable");
    Object.assign(dot, { setPointerCapture: () => {} });
    Object.assign(dot.ownerSVGElement!, { getScreenCTM: () => ({ inverse: () => null }) });
    const send = (type: string, x: number, y: number) => act(async () => { dot.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true })); });
    await send("pointerdown", 0, 0);
    await send("pointermove", Number(dot.getAttribute("cx")), 1000);
    await send("pointerup", 0, 0);
    await settle();
    expect(path(host, "opening")).not.toBe("");
  });

  it("gives each dot a wide zone for a finger, below all the dots, that moves the dot and hands it the keys", async () => {
    vi.stubGlobal("DOMPoint", class { constructor(public x: number, public y: number) {} matrixTransform() { return this; } });
    cleanups.push(() => vi.unstubAllGlobals());
    const { host } = mount();
    await settle();
    await type(host, "HI");
    await click(host, "add-cable");
    const dots = handles(host, "cable");
    const zones = [...dots[0].ownerSVGElement!.querySelectorAll<SVGCircleElement>(".light-letters-reach")];
    expect(zones).toHaveLength(dots.length);
    expect(Number(zones[1].getAttribute("r"))).toBeGreaterThanOrEqual(2.5 * Number(dots[1].getAttribute("r")));
    expect(zones.every((zone) => dots.every((dot) => zone.compareDocumentPosition(dot) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    const before = Number(dots[1].getAttribute("cx"));
    Object.assign(zones[1], { setPointerCapture: () => {} });
    Object.assign(zones[1].ownerSVGElement!, { getScreenCTM: () => ({ inverse: () => null }) });
    const send = (kind: string, x: number, y: number) => act(async () => { zones[1].dispatchEvent(new MouseEvent(kind, { clientX: x, clientY: y, bubbles: true, cancelable: true })); });
    await send("pointerdown", before, Number(dots[1].getAttribute("cy")));
    expect(document.activeElement).toBe(handles(host, "cable")[1]);
    await send("pointermove", before + 2, Number(dots[1].getAttribute("cy")));
    await send("pointerup", 0, 0);
    await settle();
    expect(Number(handles(host, "cable")[1].getAttribute("cx"))).not.toBeCloseTo(before, 1);
  });

  it("stands a sign on sockets, shown from above, with their screws and their way out", async () => {
    const view = mount();
    const { host } = view;
    await settle();
    await type(host, "HI");
    expect(find(host, "stand-picture")).toBeNull();
    await click(host, "stand-linked");
    // The cable leaves through the socket now, not through the back of the first letter.
    expect(find(host, "cable-none")!.getAttribute("aria-checked")).toBe("true");
    expect(find(host, "stand-picture")!.querySelectorAll("rect")).toHaveLength(2);
    expect(handles(host, "standCable")).toHaveLength(1);
    expect(handles(host, "standScrew")).toHaveLength(0);
    await click(host, "stand-screws");
    expect(handles(host, "standScrew").length).toBeGreaterThan(1);
    await press(host, handles(host, "standScrew")[0].dataset.testid!.replace("light-letters-", ""), "ArrowRight", true);
    expect((await made(view)).places.filter(({ kind }) => kind === "standScrew")).toHaveLength(handles(host, "standScrew").length);
    // Another kind of socket starts with places of its own.
    await click(host, "stand-whole");
    expect(find(host, "stand-picture")!.querySelectorAll("rect")).toHaveLength(1);
    expect(await made(view)).toMatchObject({ stand: "whole", standScrews: true, places: [] });
  });

  it("works out how close LEDs have to follow each other for an even light", () => {
    expect([ledsPerMetre(20), ledsPerMetre(16.6), ledsPerMetre(8), ledsPerMetre(0)]).toEqual([50, 65, 125, 1000]);
  });
});

describe("the window for an LED tube holder", () => {
  const LINE: LightOutline = { rings: [], lines: [[[-60, 0], [0, 40], [60, 0]]] };

  it("opens from the library with an open channel along an outline, and hands over its settings", async () => {
    const { host, create } = mount({ form: "channel", selection: { id: "line-1", name: "Sketch" }, take: async () => LINE });
    await settle();
    expect(find(host, "form-channel")!.getAttribute("aria-checked")).toBe("true");
    expect(find(host, "source-outline")!.getAttribute("aria-checked")).toBe("true");
    // Neither a cover nor a strip has anything to be set.
    expect(find(host, "cover-on")).toBeNull();
    expect(find(host, "strip-8")).toBeNull();
    await click(host, "selection");
    expect(path(host, "tube").match(/M/g)).toHaveLength(1);
    expect(path(host, "tight")).toBe("");
    expect(note(host, "tubes")).toMatch(/1.*\d+ mm/);
    await click(host, "ok");
    const [settings, outline] = create.mock.calls[0];
    expect(settings).toMatchObject({ form: "channel", way: "outline", source: "outline", cable: "every", through: "none", layout: "assembled", height: 120 });
    expect(outline).toEqual(LINE);
  });

  it("offers a cable from letter to letter, and no strip, which it has not", async () => {
    const housing = mount({ record: { settings: normalizeLightLettersSettings({ text: "HI", through: "strip" }) } });
    expect(find(housing.host, "through-strip")!.getAttribute("aria-checked")).toBe("true");
    const { host } = mount({ record: { settings: normalizeLightLettersSettings({ text: "HI", form: "channel", through: "strip" }) } });
    expect(find(host, "through-strip")).toBeNull();
    expect(find(host, "through-cable")!.getAttribute("aria-checked")).toBe("true");
  });

  it("names the letters the tube is too tight for, and is satisfied by a cut in the corners", async () => {
    const { host } = mount({ form: "channel" });
    await click(host, "source-text");
    await type(host, "E");
    await click(host, "way-outline");
    expect(note(host, "narrow")).toMatch(/E.*\d+ mm/);
    expect(path(host, "tight")).not.toBe("");
    await click(host, "corners-cut");
    expect(note(host, "narrow")).toBeNull();
    expect(path(host, "tight")).toBe("");
    expect(note(host, "pieces")).not.toBeNull();
  });

  it("goes from housing to channel and back, each with the way out for the wires it starts with", async () => {
    const { host, create } = mount();
    await click(host, "form-channel");
    expect(find(host, "cable-every")!.getAttribute("aria-checked")).toBe("true");
    await click(host, "tube-8");
    await click(host, "form-box");
    expect(find(host, "cable-first")!.getAttribute("aria-checked")).toBe("true");
    await click(host, "ok");
    expect(create.mock.calls[0][0]).toEqual({ ...LIGHT_LETTERS_DEFAULTS, tube: 8, tubeHeight: 16 });
  });

  it("says that a housing needs more than lines", async () => {
    const { host } = mount({ form: "channel", selection: { id: "line-1", name: "Sketch" }, take: async () => LINE });
    await click(host, "selection");
    expect(find<HTMLButtonElement>(host, "ok")!.disabled).toBe(false);
    await click(host, "form-box");
    expect(find<HTMLButtonElement>(host, "ok")!.disabled).toBe(true);
    expect(host.querySelector("[role=alert]")!.textContent).toContain("only lines");
  });

  it("stands in the library beside the light letters, found by neon and by tube", () => {
    expect(libraryShapeAssets.indexOf(tubeHolderAsset)).toBe(libraryShapeAssets.indexOf(lightLettersAsset) + 1);
    expect(SHAPE_KEYWORDS.tubeHolder).toEqual(expect.arrayContaining(["neon flex", "led schlauch"]));
    const named = (name: string) => displayShapeNameIn("de", { name, kind: "mesh" } as WorkplaneShape);
    expect([named("LED tube holder"), named("Channel O")]).toEqual(["LED-Schlauch-Halterung", "Rinne O"]);
  });
});

describe("light letters in the library", () => {
  it("have parts whose names are stored in English and read in every language", () => {
    const part = (name: string, nameTyped?: boolean) => ({ name, kind: "mesh", nameTyped }) as WorkplaneShape;
    expect(["Housing O", "Cover ä", "Front 12", "Wall U", "Back"].map((name) => displayShapeNameIn("de", part(name)))).toEqual(["Gehäuse O", "Abdeckung ä", "Vorderteil 12", "Wand U", "Rückwand"]);
    expect(displayShapeNameIn("en", part("Housing O"))).toBe("Housing O");
    // What somebody called a body themselves, or a part of a cupboard, stays.
    expect(displayShapeNameIn("de", part("Cover A", true))).toBe("Cover A");
    expect(displayShapeNameIn("de", part("Front door"))).toBe("Front door");
  });

  it("let an Escape on the closed font list through to the window, and keep one that closes the list", async () => {
    const { host } = mount();
    await settle();
    const button = host.querySelector<HTMLButtonElement>(".font-picker-button")!;
    const reached: boolean[] = [];
    const listen = () => reached.push(true);
    window.addEventListener("keydown", listen);
    const escape = () => act(async () => { button.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    try {
      await escape();
      expect(reached).toHaveLength(1);
      await act(async () => button.click());
      expect(document.querySelector("[role=listbox]")).not.toBeNull();
      await escape();
      expect(document.querySelector("[role=listbox]")).toBeNull();
      expect(reached).toHaveLength(1);
    } finally {
      window.removeEventListener("keydown", listen);
    }
  });

  it("let Escape close the window for one's own fonts first, and a window opened anew stop what was being built", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain(": lightLettersPanelOpen ? () => setLightLettersPanelOpen(false)");
    expect(editor).toMatch(/const openLightLetters = useCallback\([\s\S]{0,500}?lightLettersAbortRef\.current\?\.abort\(\);/);
  });

  it("stand with the texts and tags, and their parts go by their names", () => {
    expect(libraryShapeAssets).toContain(lightLettersAsset);
    expect(SHAPE_LIBRARY_SECTIONS.filter((section) => section.shapes.includes("lightLetters")).map(({ id }) => id)).toEqual(["lettering"]);
    expect(SHAPE_KEYWORDS.lightLetters).toEqual(expect.arrayContaining(["channel letters", "led strip", "leuchtschrift"]));
    expect(displayShapeName({ name: "Light letters", kind: "mesh" } as WorkplaneShape)).toBe("Light letters");
  });
});
