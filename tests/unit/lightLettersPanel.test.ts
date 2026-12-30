// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ledsPerMetre, LightLettersPanel, type LightLettersSelection } from "@/components/workplane/LightLettersPanel";
import { LIGHT_LETTERS_DEFAULTS, normalizeLightLettersSettings, type LightLettersRecord, type LightLettersSettings, type LightOutline } from "@/lib/lightLetters";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { setPrinterPlay } from "@/lib/printerPlay";
import { SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibraryData";
import { displayShapeName, libraryShapeAssets, lightLettersAsset } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/* The light letters window: what it shows of the sign, what it says about the LED strip, and what it hands over. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

function mount(given: { create?: Create; record?: LightLettersRecord; selection?: LightLettersSelection | null; take?: (id: string) => Promise<LightOutline>; workspace?: Partial<WorkplaneWorkspaceSettings> } = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const create = vi.fn<Create>(given.create ?? (async () => "sign-1"));
  const render = (selection = given.selection ?? null) => act(() => root.render(createElement(LightLettersPanel, {
    workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, ...given.workspace },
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
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ source: "outline", height: 60 }), TRIANGLE, "heart-1", expect.any(Function));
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
    expect(create).toHaveBeenCalledWith(record.settings, TRIANGLE, null, expect.any(Function));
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
  });

  it("works out how close LEDs have to follow each other for an even light", () => {
    expect([ledsPerMetre(20), ledsPerMetre(16.6), ledsPerMetre(8), ledsPerMetre(0)]).toEqual([50, 65, 125, 1000]);
  });
});

describe("light letters in the library", () => {
  it("stand with the texts and tags, and their parts go by their names", () => {
    expect(libraryShapeAssets).toContain(lightLettersAsset);
    expect(SHAPE_LIBRARY_SECTIONS.filter((section) => section.shapes.includes("lightLetters")).map(({ id }) => id)).toEqual(["lettering"]);
    expect(SHAPE_KEYWORDS.lightLetters).toEqual(expect.arrayContaining(["channel letters", "led strip", "leuchtschrift"]));
    expect(displayShapeName({ name: "Light letters", kind: "mesh" } as WorkplaneShape)).toBe("Light letters");
  });
});
