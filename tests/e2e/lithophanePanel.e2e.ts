// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { setLanguage } from "@/lib/i18n";
import { normalizeShadePhotos, type ShadePhotos } from "@/lib/lithophane/shade";
import { normalizeLithophaneSettings, type LithophaneSettings } from "@/lib/lithophane/settings";
import type { LithophaneStandSettings } from "@/lib/lithophane/stand";
import { lampshadeAsset, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeVaseSettings, type VaseSettings } from "@/lib/vaseSettings";
import { vaseShapePatch } from "@/lib/vaseShape";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, type WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * The panel of a lithophane and its stand (Discussion #2976) in a real page: the photo card with its picture and
 * buttons, a photo loaded, dropped and refused, the rows each form has, and the parts that go with it. And the card
 * that puts photos into a lampshade's wall.
 */

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let shown: WorkplaneShape;
let updates: Partial<WorkplaneShape>[] = [];
let props: Record<string, unknown> = {};

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});
beforeEach(async () => {
  updates = [];
  props = {};
  await setLanguage("en", false);
});
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const start = (kind: "lithophane" | "lithophaneStand", patch: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!), id: "one", ...patch } as WorkplaneShape);

/** Shows the panel for `shape`; every change it sends is put on the shape and shown again, as the editor does. */
function show(shape: WorkplaneShape, more: Record<string, unknown> = {}) {
  shown = shape;
  props = { ...props, ...more };
  if (!root) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape: shown,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE as WorkplaneWorkspaceSettings,
      onUpdate: (patch: Partial<WorkplaneShape>) => {
        updates.push(patch);
        queueMicrotask(() => show(canonicalizeShape({ ...shown, ...patch } as WorkplaneShape)));
      },
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      ...props,
    } as never));
  });
  return container!;
}
const el = <T extends Element = HTMLElement>(selector: string) => container!.querySelector<T>(selector);
const byId = <T extends Element = HTMLElement>(id: string) => el<T>(`[data-testid="${id}"]`);
const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))));
const button = (text: string) => Array.from(container!.querySelectorAll("button")).find((entry) => entry.textContent?.trim() === text)!;
const click = async (target: Element) => {
  act(() => target.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  await settle();
};
/** The number field of a row, found by the slider beside it. */
const field = (text: string) => {
  let row: Element | null = Array.from(container!.querySelectorAll('input[type="range"]')).find((entry) => entry.getAttribute("aria-label") === text) ?? null;
  while (row && !row.querySelector('input[type="text"]')) row = row.parentElement;
  return row?.querySelector<HTMLInputElement>('input[type="text"]') ?? null;
};
const type = async (text: string, value: string) => {
  const input = field(text)!;
  act(() => {
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.blur();
  });
  await settle();
};
const settings = () => normalizeLithophaneSettings(shown.lithophane);

/** What a browser does with a picture file, which jsdom does not: every file is a grey picture of `width` x `height`. */
function readsPictures(width: number, height: number) {
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:photo", revokeObjectURL: () => {} }));
  vi.stubGlobal("Image", class {
    src = "";
    naturalWidth = width;
    naturalHeight = height;
    decode = async () => {};
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => ({
    drawImage: () => {},
    getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: () => {},
  })) as never);
}
async function choose(file: File) {
  const input = byId<HTMLInputElement>("lithophane-file")!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  act(() => input.dispatchEvent(new Event("change", { bubbles: true })));
  await settle();
}
const jpg = new File(["a"], "cat.jpg", { type: "image/jpeg" });

describe("the lithophane's panel (Discussion #2976)", () => {
  it("shows the sample picture, how large the mesh is and how to print it", () => {
    show(start("lithophane"));
    expect(byId("lithophane-preview")).not.toBeNull();
    expect(container!.textContent).toContain("This is a sample picture.");
    expect(byId("lithophane-size-hint")!.textContent).toMatch(/^Picture 114 × 85\.5 mm, [\d,]+ triangles\.$/);
    expect(byId("lithophane-print-hint")!.textContent).toContain("Print it standing");
    expect(byId("lithophane-print-hint")!.textContent).not.toContain("LED");
  });

  it("takes a photo from a file and makes the plate fit it, whole and upright, the rest as it was set", async () => {
    readsPictures(3000, 4000);
    show(start("lithophane", { lithophane: { zoom: 200, turn: 90, mirror: true, shiftX: 40, brightness: 15 } }));
    await choose(jpg);
    expect(settings().photo).toMatchObject({ width: 768, height: 1024 });
    expect(settings()).toMatchObject({ zoom: 100, turn: 0, mirror: false, shiftX: 0, brightness: 15 });
    expect(updates).toHaveLength(1);
    expect(container!.textContent).not.toContain("This is a sample picture.");
  });

  it("takes a photo dropped on the picture, and keeps the drop from the editor behind it", async () => {
    readsPictures(400, 400);
    show(start("lithophane"));
    const drop = Object.assign(new Event("drop", { bubbles: true, cancelable: true }), { dataTransfer: { types: ["Files"], files: [new File(["x"], "notes.txt", { type: "text/plain" }), jpg] } });
    const outside = vi.fn();
    container!.parentElement!.addEventListener("drop", outside, { once: true });
    act(() => void el(".lithophane-preview")!.dispatchEvent(drop));
    await settle();
    expect(settings().photo).toMatchObject({ width: 400, height: 400 });
    expect(drop.defaultPrevented).toBe(true);
    expect(shown.width).toBeCloseTo(shown.height, 6);
  });

  it("says so when a file is no picture and leaves everything as it was", async () => {
    show(start("lithophane"));
    await choose(new File(["x"], "notes.txt", { type: "text/plain" }));
    expect(el('[role="alert"]')!.textContent).toContain("could not be read");
    expect(updates).toHaveLength(0);
    // Another body selected: the message was about the one before.
    show(start("lithophane", { id: "two" }));
    expect(el('[role="alert"]')).toBeNull();
  });

  it("does not put a photo into another body that was selected while it was read, nor into a locked one", async () => {
    readsPictures(400, 300);
    let ready: () => void = () => {};
    const wait = new Promise<void>((resolve) => { ready = resolve; });
    vi.stubGlobal("Image", class { src = ""; naturalWidth = 400; naturalHeight = 300; decode = () => wait; });
    show(start("lithophane"));
    await choose(jpg);
    show(start("lithophane", { id: "two" }));
    ready();
    await settle();
    expect(updates).toHaveLength(0);
    show(start("lithophane", { id: "two", locked: true }));
    expect(button("Choose a photo…").disabled).toBe(true);
    expect(button("Mirror").disabled).toBe(true);
  });

  it("turns, mirrors and inverts with the buttons", async () => {
    show(start("lithophane"));
    const { width, height } = shown;
    await click(button("Turn by 90°"));
    expect(settings().turn).toBe(90);
    expect(shown.height).toBeCloseTo(width!, 6);
    expect(shown.width).toBeCloseTo(height, 6);
    await click(button("Mirror"));
    expect(settings().mirror).toBe(true);
    expect(button("Mirror").getAttribute("aria-pressed")).toBe("true");
    await click(button("Negative"));
    expect(settings().invert).toBe(true);
  });

  it("has the rows its form needs and no others", async () => {
    show(start("lithophane"));
    for (const label of ["Width", "Height", "Border", "Border thickness"]) expect(field(label), label).not.toBeNull();
    for (const label of ["Bend", "Photos around", "Strip between photos", "Diameter"]) expect(field(label), label).toBeNull();
    await click(button("Curved"));
    expect(field("Bend")).not.toBeNull();
    expect(byId("lithophane-add-stand")).toBeNull();
    await click(button("Round lamp"));
    expect(settings()).toMatchObject({ form: "lamp", count: 2 });
    expect(Number(field("Diameter")!.value)).toBe(80);
    expect(field("Width")).toBeNull();
    expect(byId("lithophane-print-hint")!.textContent).toContain("Use LED light only");
    await click(button("Lantern"));
    expect(settings()).toMatchObject({ form: "lantern", count: 4 });
    expect(field("Corner radius")).not.toBeNull();
  });

  it("offers to show the whole photo again once a size cuts it off", async () => {
    show(start("lithophane"));
    expect(byId("lithophane-whole-photo")).toBeNull();
    show(start("lithophane", { width: 100, height: 100 }));
    expect(container!.textContent).toContain("Part of the photo is cut off at this size.");
    await click(byId("lithophane-whole-photo")!);
    expect(shown).toMatchObject({ width: 100, height: 76.5 });
    expect(byId("lithophane-whole-photo")).toBeNull();
  });

  it("keeps typed values in their limits", async () => {
    show(start("lithophane"));
    await type("Border", "-5");
    expect(settings().border).toBe(0);
    // Without a border there is none whose thickness could be set.
    expect(field("Border thickness")).toBeNull();
    await type("Border", "999");
    expect(settings().border).toBe(40);
    const before = updates.length;
    await type("Border", "");
    expect(updates).toHaveLength(before);
  });

  it("shows lengths in inches when the design is in inches", () => {
    show(start("lithophane"), { workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial" } });
    expect(byId("lithophane-size-hint")!.textContent).toContain("Picture 4 31/64 × 3 23/64 in, ");
  });

  it("asks the editor for the stand, the base and the frame", async () => {
    const onLithophaneCompanion = vi.fn();
    show(start("lithophane"), { onLithophaneCompanion });
    await click(byId("lithophane-add-stand")!);
    await click(byId("lithophane-add-frame")!);
    expect(onLithophaneCompanion.mock.calls).toEqual([["stand"], ["frame"]]);
    show(start("lithophane", { lithophane: { form: "lamp" }, width: 80, height: 100 }));
    expect(byId("lithophane-add-stand")!.textContent).toBe("Add a lamp base");
    expect(byId("lithophane-add-frame")).toBeNull();
  });
});

describe("the panel of a lithophane's stand", () => {
  it("has a leaning slot as a bar, and a light and the lamp's size as a base", async () => {
    show(start("lithophaneStand"));
    expect(field("Lean back")).not.toBeNull();
    const pick = async (id: string, value: string) => {
      const select = Array.from(container!.querySelectorAll("select")).find((entry) => Array.from(entry.options).some((option) => option.value === value))!;
      expect(select, id).toBeDefined();
      act(() => {
        select.value = value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await settle();
    };
    await pick("form", "round");
    expect((shown.lithophaneStand as LithophaneStandSettings).form).toBe("round");
    expect(field("Lean back")).toBeNull();
    expect(container!.textContent).toContain("80 mm");
    await pick("light", "e27");
    expect(shown.height).toBe(36);
    await pick("light", "own");
    expect(field("Pocket diameter")).not.toBeNull();
    await type("Pocket diameter", "200");
    expect(container!.textContent).toContain("This light does not fit into the lamp");
  });
});

describe("the photos on a lampshade", () => {
  const lampshade = (photoWall: Record<string, unknown> | null = null, vase: Partial<VaseSettings> = {}, patch: Partial<WorkplaneShape> = {}) => {
    const made = makeShapeFromAsset(lampshadeAsset);
    const settings = normalizeVaseSettings({ ...normalizeVaseSettings(made.vase), quality: "entwurf", ...vase, photoWall });
    return canonicalizeShape({ ...made, id: "lamp", ...vaseShapePatch({ width: made.width!, depth: made.depth!, height: made.height }, settings), ...patch } as WorkplaneShape);
  };
  const photos = () => normalizeShadePhotos((shown.vase as Partial<VaseSettings>).photoWall) as ShadePhotos;
  const put = async (file: File) => {
    const input = byId<HTMLInputElement>("shade-file")!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    act(() => input.dispatchEvent(new Event("change", { bubbles: true })));
    await settle();
  };
  const pick = async (value: string) => {
    const select = Array.from(container!.querySelectorAll("select")).find((entry) => Array.from(entry.options).some((option) => option.value === value))!;
    act(() => {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();
  };

  it("have a card on a lampshade only", () => {
    show(lampshade());
    expect(byId("shade-photos-card")).not.toBeNull();
    show(canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "vase")!), id: "vase" } as WorkplaneShape));
    expect(byId("shade-photos-card")).toBeNull();
  });

  it("start with one photo as large as fits well, and go again with one click", async () => {
    readsPictures(600, 800);
    show(lampshade());
    await put(jpg);
    expect(photos().photos).toHaveLength(1);
    expect(photos().photos[0].photo).toMatchObject({ width: 600, height: 800 });
    expect(photos().width / photos().height).toBeCloseTo(0.75, 1);
    expect(updates).toHaveLength(1);
    expect(byId("shade-print-hint")!.textContent).toContain("not in vase mode");
    // The shade of the library hangs: its photos stand on their heads as it is printed.
    expect(container!.textContent).toContain("they stand on their heads");
    await click(byId("shade-off")!);
    expect(photos()).toBeNull();
    expect(byId("shade-start")).not.toBeNull();
  });

  it("take more photos, each with settings of its own, and there is a place for each", async () => {
    readsPictures(400, 300);
    show(lampshade({ count: 2, width: 80, height: 60 }));
    await put(jpg);
    await put(jpg);
    expect(photos()).toMatchObject({ count: 3 });
    expect(photos().photos).toHaveLength(3);
    // The one just added is the one shown: its buttons are for it alone.
    await click(button("Negative"));
    expect(photos().photos.map(({ invert }) => invert)).toEqual([false, false, true]);
    await click(el('[aria-label="Photo 1"]')!);
    await click(button("Mirror"));
    expect(photos().photos.map(({ mirror }) => mirror)).toEqual([true, false, false]);
    await click(el('[aria-label="Photo 3"]')!);
    await click(byId("shade-remove-photo")!);
    expect(photos().photos.map(({ invert }) => invert)).toEqual([false, false]);
  });

  it("follow the first photo's proportions when it is turned, so none of it is cut off", async () => {
    show(lampshade({ width: 80, height: 60 }));
    await click(button("Turn by 90°"));
    expect(photos().height).toBe(60);
    expect(photos().width).toBeCloseTo(45, 6);
  });

  it("have the rows of their arrangement, and say when there is less room than asked", async () => {
    show(lampshade({ width: 40, height: 30 }));
    expect(field("Picture width")).not.toBeNull();
    expect(field("Strip between photos")).toBeNull();
    expect(container!.textContent).not.toContain("There is only room for");
    await type("Pictures around", "12");
    await type("Picture width", "100");
    expect(photos()).toMatchObject({ count: 12, width: 100 });
    expect(container!.textContent).toMatch(/There is only room for \d+ × \d+ mm here\./);
    expect(byId("shade-no-room")).toBeNull();
    // Pictures so wide and low that nothing would be left of them: the wall stays plain, and the card says so.
    await type("Picture width", "300");
    expect(container!.textContent).not.toContain("There is only room for");
    expect(byId("shade-no-room")!.textContent).toContain("There is no room for the photos like this");
    await click(byId("shade-fit")!);
    expect(byId("shade-no-room")).toBeNull();
    expect(container!.textContent).not.toContain("There is only room for");
    await pick("around");
    expect(field("Picture width")).toBeNull();
    expect(field("Strip between photos")).not.toBeNull();
    await type("Strip between photos", "-4");
    expect(photos().gap).toBe(0);
    expect(byId("shade-fit")).toBeNull();
  });

  it("say how far apart the points are where they are too many for the shade's detail", async () => {
    show(lampshade({ detail: 0.4 }));
    await click(button("More"));
    expect(field("Point spacing")).not.toBeNull();
    expect(container!.textContent).toMatch(/the points are \d\.\d+ mm apart/);
    show(lampshade({ detail: 1, width: 40, height: 30 }, {}, { id: "coarse" }));
    expect(container!.textContent).not.toContain("the points are");
  });

  it("switch their light in the view off and on again, and leave it off when a photo changes", async () => {
    show(lampshade({}));
    const light = () => Array.from(container!.querySelectorAll<HTMLInputElement>('input[role="switch"]')).find((entry) => entry.closest("label, .property-row, .property-toggle")?.textContent?.includes("Light on in the view"))!;
    const on = () => light().checked;
    expect([on(), photos().glow]).toEqual([true, true]);
    await click(light());
    expect([on(), photos().glow]).toEqual([false, false]);
    await click(button("Turn by 90°"));
    expect([on(), photos().glow]).toEqual([false, false]);
    await click(byId("shade-fit")!);
    expect(photos().glow).toBe(false);
    await click(light());
    expect([on(), photos().glow]).toEqual([true, true]);
  });

  it("say when the shade is stretched, and when a photo has no place", async () => {
    show(lampshade({ photos: [{}, {}], count: 2 }));
    expect(byId("shade-stretched")).toBeNull();
    expect(container!.textContent).not.toContain("Not every photo has a place");
    await type("Pictures around", "1");
    expect(container!.textContent).toContain("Not every photo has a place yet");
    const { width } = shown;
    show(lampshade({}, {}, { id: "oval", width: width! * 0.6 }));
    expect(byId("shade-stretched")!.textContent).toContain("at most 300 mm wide and 400 mm high");
  });

  it("start with one photo in front on a lamp for the wall", async () => {
    show(lampshade(null, { lamp: "wand" }));
    await click(byId("shade-sample")!);
    expect(photos()).toMatchObject({ count: 1 });
  });

  it("say why there are none on a wall with holes", () => {
    show(lampshade({}, { cutout: "waben" }));
    expect(byId("shade-blocked")!.textContent).toContain("Open wall");
    show(lampshade(null, { cutout: "waben" }, { id: "two" }));
    expect((byId("shade-start") as HTMLButtonElement).disabled).toBe(true);
  });

  it("do not go onto another lamp that was selected while a photo was read, nor onto a locked one", async () => {
    readsPictures(400, 300);
    let ready: () => void = () => {};
    const wait = new Promise<void>((resolve) => { ready = resolve; });
    vi.stubGlobal("Image", class { src = ""; naturalWidth = 400; naturalHeight = 300; decode = () => wait; });
    show(lampshade());
    await put(jpg);
    show(lampshade(null, {}, { id: "two" }));
    ready();
    await settle();
    expect(updates).toHaveLength(0);
    show(lampshade({}, {}, { id: "two", locked: true }));
    expect((byId("shade-add") as HTMLButtonElement).disabled).toBe(true);
    expect((byId("shade-off") as HTMLButtonElement).disabled).toBe(true);
  });
});
