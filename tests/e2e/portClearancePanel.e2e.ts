// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { PORT_PRESETS, portPresetSize } from "@/lib/portGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * A port opening's settings: Micro-HDMI in the socket list, and Extra clearance, which grows the opening on every
 * side so the board slides into a printed box; the socket stays chosen in the list.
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

function mount(fields: Partial<WorkplaneShape>, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}, onPortPresetWithScrewHoles?: (patch: Partial<WorkplaneShape>) => void) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "port")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {}, onPortPresetWithScrewHoles }));
  });
  return container;
}

const rowNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((row) => row.querySelector(".range-property-name")?.textContent === name);
const field = (panel: HTMLElement, name: string) => rowNamed(panel, name)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
const selectNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.select-property")].find((row) => row.querySelector("span")?.textContent === name)?.querySelector("select");

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

const micro = PORT_PRESETS.microHdmi;

describe("a port opening's Micro-HDMI and extra clearance", () => {
  it("offers Micro-HDMI after Mini-HDMI and sets its opening", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    const list = selectNamed(panel, "Socket")!;
    const labels = [...list.options].map((option) => option.textContent);
    expect(labels.indexOf("Micro-HDMI")).toBe(labels.indexOf("Mini-HDMI") + 1);
    choose(list, "microHdmi");
    expect(patches.at(-1)).toMatchObject({ width: micro.width, height: micro.height, cornerFillet: micro.corner, portProfile: "microHdmi" });
  });

  it("starts at no extra clearance, so an opening is the socket's own", () => {
    expect(field(mount({}), "Extra clearance").value).toBe("0.00");
  });

  it("grows the opening on every side and keeps its middle, and the socket stays chosen", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({ width: micro.width, height: micro.height, cornerFillet: micro.corner, portProfile: "microHdmi", elevation: 10 }, (patch) => patches.push(patch));
    type(field(panel, "Extra clearance"), "0.3");
    const patch = patches.at(-1)!;
    expect(patch.width).toBeCloseTo(micro.width + 0.6, 9);
    expect(patch.height).toBeCloseTo(micro.height + 0.6, 9);
    expect(patch.cornerFillet).toBeCloseTo(micro.corner + 0.3, 9);
    expect(patch.elevation).toBeCloseTo(10 - 0.3, 9);
    expect(patch.portClearance).toBe(0.3);
    const grown = portPresetSize("microHdmi", 0.3);
    const again = mount({ width: grown.width, height: grown.height, cornerFillet: grown.corner, portProfile: "microHdmi", portClearance: 0.3 });
    expect(selectNamed(again, "Socket")!.value).toBe("microHdmi");
  });

  it("takes a socket chosen later with the clearance set", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const grown = portPresetSize("usbC", 0.5);
    const panel = mount({ width: grown.width, height: grown.height, cornerFillet: grown.corner, portClearance: 0.5 }, (patch) => patches.push(patch));
    choose(selectNamed(panel, "Socket")!, "hdmi");
    expect(patches.at(-1)).toMatchObject({ width: 16.7, height: 7.2, portProfile: "hdmi" });
    expect(patches.at(-1)!.cornerFillet).toBeCloseTo(0.8, 9);
  });

describe("the plugs and the serial port in the socket list", () => {
  it("lists XT30, XT60, MT60, MPX and D-Sub 9 after the audio and front-panel sockets and sets their outline", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    const list = selectNamed(panel, "Socket")!;
    const values = [...list.options].map((option) => option.value);
    // After RJ45 come the audio and front-panel sockets (#2950), then the plugs and the serial port.
    expect(values.slice(values.indexOf("rj45") + 1, values.indexOf("rj45") + 8)).toEqual(["audioJack35", "rca", "toslink", "button12", "button16", "button19", "button22"]);
    expect(values.slice(values.indexOf("button22") + 1, values.indexOf("button22") + 6)).toEqual(["xt30", "xt60", "mt60", "mpx", "dsub9"]);
    expect([...list.options].find((option) => option.value === "dsub9")!.textContent).toBe("D-Sub 9 (serial port, RS-232/RS-485)");
    choose(list, "dsub9");
    expect(patches.at(-1)).toMatchObject({ width: 19.74, height: 11.18, cornerFillet: 0.5, portProfile: "dsub9" });
  });

  it("hands D-Sub 9 to the editor to group with its screw holes, the other sockets not", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const grouped: Partial<WorkplaneShape>[] = [];
    const panel = mount({}, (patch) => patches.push(patch), (patch) => grouped.push(patch));
    const list = selectNamed(panel, "Socket")!;
    choose(list, "dsub9");
    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toMatchObject({ width: 19.74, height: 11.18, cornerFillet: 0.5, portProfile: "dsub9" });
    expect(patches).toHaveLength(0);
    choose(list, "xt60");
    expect(grouped).toHaveLength(1);
    expect(patches.at(-1)).toMatchObject({ portProfile: "xt60" });
  });
});

});
