// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { quaternionForShape } from "@/lib/geometryRotation";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { shapePivotWorld } from "@/lib/rotationPivot";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/*
 * The green turn arrow turns about Y, and the panel's "Rotate Y" counts right-handed (#182): minus the inside turn about
 * z. The number typed at the arrow and the angle shown while it is dragged counted the other way: 0.37 typed at the arrow
 * stood as -0.37 in the panel. The real editor with its real view here; only the graphics card is left out.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const VIEW = { width: 1200, height: 800 };

vi.mock("three", async (original) => {
  const three = await original<typeof import("three")>();
  class WebGLRenderer {
    domElement = document.createElement("canvas");
    constructor() {
      const own: Record<string, unknown> = {
        domElement: this.domElement, shadowMap: {}, info: { render: {}, memory: {}, programs: [] }, capabilities: { getMaxAnisotropy: () => 1, maxTextureSize: 4096 },
        getPixelRatio: () => 1, getSize: (at: { set: (x: number, y: number) => unknown }) => at.set(VIEW.width, VIEW.height), getDrawingBufferSize: (at: { set: (x: number, y: number) => unknown }) => at.set(VIEW.width, VIEW.height),
        getRenderTarget: () => null, getContext: () => ({ getExtension: () => null, isContextLost: () => false, getParameter: () => 0, getContextAttributes: () => ({}) }),
      };
      return new Proxy(this, { get: (_target, key) => (key in own ? own[key as string] : () => undefined), set: (_target, key, value) => { own[key as string] = value; return true; } });
    }
  }
  return { ...three, WebGLRenderer };
});

// The view is the real one; what it is given is kept, to read the bodies as they are.
const seen = vi.hoisted(() => ({ view: null as unknown }));
vi.mock("@/components/WorkplaneViewport", async (original) => {
  const real = await original<typeof import("@/components/WorkplaneViewport")>();
  return { ...real, WorkplaneViewport: (props: Parameters<typeof real.WorkplaneViewport>[0]) => { seen.view = props; return createElement(real.WorkplaneViewport, props); } };
});
const bodies = () => (seen.view as { shapes: WorkplaneShape[] }).shapes;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: VIEW.width, bottom: VIEW.height, ...VIEW, toJSON() {} } as DOMRect);
  for (const [key, value] of [["clientWidth", VIEW.width], ["clientHeight", VIEW.height], ["offsetWidth", VIEW.width], ["offsetHeight", VIEW.height]] as const) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value });
  }
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const wait = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

async function openEditor(parts: Partial<WorkplaneShape>[], { workplane, workspace }: { workplane?: PlacementWorkplane; workspace?: Partial<WorkplaneWorkspaceSettings> } = {}) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
  const made = parts.map((more, index) => canonicalizeShape({ id: `part${index}`, kind: "box", name: "Box", color: "#ff8800", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 30, height: 20, rotation: 0, ...more } as WorkplaneShape));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: made,
    initialHistory: [editorHistoryEntry(made, [], [], workplane ?? horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialPlacementWorkplane: workplane,
    initialWorkspace: { ...DEFAULT_WORKPLANE_WORKSPACE, ...workspace },
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await wait();
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "a", code: "KeyA", ctrlKey: true, bubbles: true, cancelable: true })); });
  await wait(150);
}

const ARROWS = { X: "rotate-left", Y: "rotate-right", Z: "rotate-bottom" } as const;
type Arrow = keyof typeof ARROWS;
const arrow = (name: Arrow) => container!.querySelector<HTMLButtonElement>(`.rotate-handle[data-handle-key="${ARROWS[name]}"]`)!;
/** What the panel says for a turn. */
const field = (name: Arrow) => {
  const header = container!.querySelector<HTMLButtonElement>('.property-card.collapsed > .property-card-header[data-linked-card="rotation"]');
  if (header) act(() => header.click());
  return Number(container!.querySelector<HTMLInputElement>(`.range-property[data-property="rotate${name}"] .range-value-control input`)!.value);
};
const fields = () => (["X", "Y", "Z"] as const).map(field);
/** Opens the box at an arrow and gives the number it starts with. */
const openBox = async (name: Arrow) => {
  await act(async () => arrow(name).click());
  return container!.querySelector<HTMLInputElement>(".rotation-edit input")!.value;
};
const type = async (name: Arrow, value: string | null) => {
  const start = await openBox(name);
  const input = container!.querySelector<HTMLInputElement>(".rotation-edit input")!;
  if (value !== null) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  await act(async () => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
  await wait();
  return start;
};

/** The turn between two states of a body, as an angle about an axis in degrees. */
function turnAbout(before: WorkplaneShape, after: WorkplaneShape, axis: THREE.Vector3) {
  const delta = quaternionForShape(after).multiply(quaternionForShape(before).invert());
  if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
  const angle = THREE.MathUtils.radToDeg(2 * Math.acos(Math.min(1, delta.w)));
  const about = new THREE.Vector3(delta.x, delta.y, delta.z).normalize();
  expect(Math.abs(about.dot(axis)), "it turns about that axis").toBeGreaterThan(0.99999);
  return angle * Math.sign(about.dot(axis));
}
/** Where the user's X, Y and Z point inside: Y runs towards the back, against the inside z. */
const TOWARDS = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 0, -1), Z: new THREE.Vector3(0, 1, 0) };

/** Drags an arrow by some pixels, with wheel notches while it is held, and gives the angle shown at each step. */
async function drag(name: Arrow, by: [number, number], notches = 0, shiftKey = false) {
  const handle = arrow(name);
  const at = { x: parseFloat(handle.style.getPropertyValue("--overlay-x")), y: parseFloat(handle.style.getPropertyValue("--overlay-y")) };
  const send = (type: string, x: number, y: number, buttons: number) => act(async () => {
    arrow(name).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons, clientX: x, clientY: y, shiftKey }));
  });
  const label = () => Number(container!.querySelector(".rotation-readout")!.textContent!.replace("°", ""));
  await send("pointerdown", at.x, at.y, 1);
  const pressed = label();
  await send("pointermove", at.x + by[0] / 2, at.y + by[1] / 2, 1);
  await send("pointermove", at.x + by[0], at.y + by[1], 1);
  const pulled = label();
  for (let notch = 0; notch < notches; notch += 1) {
    await act(async () => { container!.querySelector("canvas")!.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -100, clientX: at.x + by[0], clientY: at.y + by[1] })); });
  }
  const wheeled = label();
  await send("pointerup", at.x + by[0], at.y + by[1], 0);
  await wait();
  return { pressed, pulled, wheeled };
}

const SIDE_FACE: PlacementWorkplane = { ...horizontalPlacementWorkplane(), origin: { x: 20, y: 10, z: 0 }, normal: { x: 1, y: 0, z: 0 }, xAxis: { x: 0, y: 0, z: -1 }, zAxis: { x: 0, y: -1, z: 0 } };

describe("a number typed at a turn arrow is what the panel shows", () => {
  for (const [name, start] of [["a box", {}], ["a mirrored box", { mirrorX: true }], ["a cone mirrored front to back", { kind: "cone", mirrorZ: true }]] as const) {
    it(`${name}: each of the three arrows`, async () => {
      for (const at of ["X", "Y", "Z"] as const) {
        await openEditor([start as Partial<WorkplaneShape>]);
        expect(await type(at, "0.37"), at).toBe("0");
        expect(fields(), at).toEqual((["X", "Y", "Z"] as const).map((other) => (other === at ? 0.37 : 0)));
        // The box opens on what is there, a second number replaces it, and the same number again changes nothing.
        expect(await type(at, "-50"), at).toBe("0.37");
        expect(field(at), at).toBe(-50);
        const before = bodies()[0];
        expect(await type(at, null), at).toBe("-50");
        expect(bodies()[0], at).toBe(before);
        await act(async () => root!.unmount());
        container!.remove();
      }
    });
  }

  it.each([[{ rotationZ: 315 }, "Y", "45"], [{ rotationZ: 180 }, "Y", "180"], [{ rotationZ: 359.63 }, "Y", "0.37"], [{ rotationX: 315 }, "X", "-45"], [{ rotation: 200 }, "Z", "-160"]] as const)("the box starts with the panel's number and leaves it: %j", async (start, at, shown) => {
    await openEditor([start]);
    const before = bodies()[0];
    expect(field(at)).toBe(Number(shown));
    expect(await type(at, null)).toBe(shown);
    expect(bodies()[0]).toBe(before);
    expect(field(at)).toBe(Number(shown));
  });

  it("a body turned about another axis is turned by the number, the panel's Y going up by it", async () => {
    await openEditor([{ rotation: 30 }]);
    expect(await type("Y", "10")).toBe("0");
    expect(fields()).toEqual([0, 10, 30]);
    expect(await type("Y", "10")).toBe("0");
    expect(fields()).toEqual([0, 20, 30]);
  });

  it("round the body's own pivot", async () => {
    await openEditor([{ rotationPivot: [0.5, -0.5, 0.5] }]);
    const pivot = shapePivotWorld(bodies()[0])!;
    await type("Y", "30");
    expect(fields()).toEqual([0, 30, 0]);
    const after = shapePivotWorld(bodies()[0])!;
    expect(Math.hypot(after.x - pivot.x, after.y - pivot.y, after.z - pivot.z)).toBeLessThan(0.002);
  });

  it("a group", async () => {
    await openEditor([{ kind: "group", groupedShapes: [{ id: "a", kind: "box", name: "A", color: "#ff8800", x: -10, z: 0, elevation: 0, size: 20, width: 20, depth: 30, height: 20, rotation: 0 }, { id: "b", kind: "box", name: "B", color: "#ff8800", x: 10, z: 0, elevation: 0, size: 20, width: 20, depth: 30, height: 10, rotation: 0 }] } as unknown as Partial<WorkplaneShape>]);
    await type("Y", "12");
    expect(fields()).toEqual([0, 12, 0]);
  });

  it("several bodies turn together by the number, right-handed about each axis", async () => {
    for (const at of ["X", "Y", "Z"] as const) {
      await openEditor([{ x: -40 }, { x: 40, rotation: 30 }]);
      const before = bodies();
      expect(await type(at, "25")).toBe("0");
      for (const index of [0, 1]) expect(turnAbout(before[index], bodies()[index], TOWARDS[at]), `${at} ${index}`).toBeCloseTo(25, 1);
      await act(async () => root!.unmount());
      container!.remove();
    }
  });

  it("arrows that stay with the plate, on a turned body", async () => {
    for (const at of ["X", "Y", "Z"] as const) {
      await openEditor([{ rotation: 90 }], { workspace: { rotationArrowsOnPlate: true } });
      const before = bodies()[0];
      expect(await type(at, "25")).toBe("0");
      expect(turnAbout(before, bodies()[0], TOWARDS[at]), at).toBeCloseTo(25, 1);
      await act(async () => root!.unmount());
      container!.remove();
    }
  });

  it("on a workplane on a side face, about that workplane's own directions", async () => {
    for (const [at, axis] of [["X", new THREE.Vector3(0, 0, -1)], ["Y", new THREE.Vector3(0, 1, 0)], ["Z", new THREE.Vector3(1, 0, 0)]] as const) {
      await openEditor([{}], { workplane: SIDE_FACE });
      const before = bodies()[0];
      expect(await type(at, "25")).toBe("0");
      expect(turnAbout(before, bodies()[0], axis), at).toBeCloseTo(25, 1);
      await act(async () => root!.unmount());
      container!.remove();
    }
  });
});

describe("the angle shown at a turn arrow while it is dragged", () => {
  it.each([[60, 40], [-70, -30], [300, 160]] as const)("is what the panel shows, with the mouse wheel's steps, for a pull of %i, %i", async (x, y) => {
    for (const at of ["X", "Y", "Z"] as const) {
      await openEditor([{}]);
      const { pressed, pulled, wheeled } = await drag(at, [x, y], 3);
      expect(pressed, at).toBe(0);
      expect(pulled, at).not.toBe(0);
      expect(wheeled, `${at}: a notch up adds`).toBeCloseTo(pulled + 0.3, 6);
      expect(field(at), at).toBeCloseTo(wheeled > 180 ? wheeled - 360 : wheeled <= -180 ? wheeled + 360 : wheeled, 6);
      await act(async () => root!.unmount());
      container!.remove();
    }
  });

  it("starts with the panel's angle when the arrow is pressed", async () => {
    await openEditor([{ rotationZ: 330 }]);
    const { pressed } = await drag("Y", [80, 40]);
    expect(pressed).toBe(30);
  });

  it("turns the body the same way as ever: the arrow follows the pointer", async () => {
    // Read on 1.213.0: only the number changed its sign, not the turn.
    await openEditor([{}]);
    await drag("Y", [60, 40]);
    expect(bodies()[0].rotationZ).toBe(315);
  });
});
