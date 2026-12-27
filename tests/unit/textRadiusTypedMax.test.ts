// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { curvedTextCircleSegments, syncCurvedTextCircleOverlay } from "@/components/workplane/CurvedTextCircleOverlay";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { MAX_TEXT_RADIUS, MIN_TEXT_RADIUS } from "@/lib/letterSizeLimits";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import {
  createTextGeometry,
  curvedRadius,
  curvedRadiusPatch,
  curvedTextFootprint,
  curvedTextPatch,
} from "@/lib/textGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
let root: Root | null = null;
let host: HTMLElement | null = null;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mount() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  return { host, root };
}

function makeText(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "text-1",
    kind: "text",
    name: "Text",
    color: "#3b82f6",
    width: 60,
    depth: 20,
    height: 4,
    size: 60,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    text: "PATRICK",
    font: "Sans",
    ...overrides,
  };
}

function makeCurved(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base = makeText(overrides);
  return {
    ...base,
    ...curvedTextPatch(base, {
      textCurved: true,
      textRadius: overrides.textRadius ?? 500,
      textSize: overrides.textSize ?? 12,
    }),
  } as WorkplaneShape;
}

function lettersBoxOnPlate(shape: WorkplaneShape): THREE.Box3 {
  const geometry = createTextGeometry(shape);
  geometry.translate(shape.x, shape.elevation ?? 0, shape.z);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!.clone();
  geometry.dispose();
  return box;
}

function findFieldById(container: HTMLElement, id: string) {
  const row = container.querySelector<HTMLLabelElement>(`label.range-property[data-property="${id}"]`);
  if (!row) throw new Error(`Field not found: ${id}`);
  const textInput = row.querySelector<HTMLInputElement>('input[type="text"]');
  const rangeInput = row.querySelector<HTMLInputElement>('input[type="range"]');
  if (!textInput || !rangeInput) throw new Error(`Inputs not found for: ${id}`);
  return { textInput, rangeInput };
}

function commitText(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    input.focus();
  });
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    input.blur();
  });
}

describe("curved text arc radius up to 5000 mm (Discussion #3117)", () => {
  it("keeps 900 and 5000 mm and clamps 6000 mm to 5000 mm", () => {
    expect(MIN_TEXT_RADIUS).toBe(5);
    expect(MAX_TEXT_RADIUS).toBe(5000);
    expect(curvedRadius(makeText({ textRadius: 900 }))).toBe(900);
    expect(curvedRadius(makeText({ textRadius: 5000 }))).toBe(5000);
    expect(curvedRadius(makeText({ textRadius: 6000 }))).toBe(5000);
  });

  it("keeps the letters in place and the box sized to the letters when radius goes from 500 to 2000 mm", () => {
    for (const textInward of [false, true]) {
      const at500 = makeCurved({ textRadius: 500, textSize: 12, textInward });
      const beforeBox = lettersBoxOnPlate(at500);
      const beforeMidX = (beforeBox.min.x + beforeBox.max.x) / 2;
      const beforeMidZ = (beforeBox.min.z + beforeBox.max.z) / 2;

      const patch = curvedRadiusPatch(at500, 2000);
      const nextBase = { ...at500, ...patch } as WorkplaneShape;
      const footprint = curvedTextFootprint(nextBase);
      const at2000: WorkplaneShape = {
        ...nextBase,
        width: footprint.width,
        depth: footprint.depth,
        size: Math.max(footprint.width, footprint.depth),
      };

      expect(at2000.textRadius).toBe(2000);
      expect(at2000.textArcTight).toBe(true);
      // Box stays the size of the letters, not 2 * 2000 mm.
      expect(at2000.width).toBeGreaterThan(40);
      expect(at2000.width).toBeLessThan(120);
      expect(at2000.depth).toBeGreaterThan(8);
      expect(at2000.depth).toBeLessThan(25);

      const afterBox = lettersBoxOnPlate(at2000);
      const afterMidX = (afterBox.min.x + afterBox.max.x) / 2;
      const afterMidZ = (afterBox.min.z + afterBox.max.z) / 2;
      expect(afterMidX).toBeCloseTo(beforeMidX, 1);
      // The baseline anchor at the middle letter stays fixed; the letters' box shifts by at most the change in sagitta (~1.5 mm).
      expect(Math.abs(afterMidZ - beforeMidZ)).toBeLessThan(2);
    }
  });

  it("keeps the textRadius slider at 5..500 mm while allowing typed values up to 5000 mm in mm and inches", () => {
    const shape = makeCurved({ textRadius: 1000, textSize: 12 });
    const onUpdate = vi.fn();
    const { host: container, root: mounted } = mount();

    // Millimetres
    act(() => {
      mounted.render(
        createElement(ShapeInspector, {
          shape,
          snap: 1,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate,
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
        }),
      );
    });

    const mmField = findFieldById(container, "textRadius");
    expect(Number(mmField.rangeInput.min)).toBe(5);
    expect(Number(mmField.rangeInput.max)).toBe(500);

    // Focus and blur without editing must not snap 1000 back to 500.
    act(() => { mmField.textInput.focus(); });
    act(() => { mmField.textInput.blur(); });
    expect(onUpdate).not.toHaveBeenCalled();

    commitText(mmField.textInput, "2000");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0].textRadius).toBe(2000);

    onUpdate.mockClear();
    commitText(mmField.textInput, "5000");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0].textRadius).toBe(5000);

    onUpdate.mockClear();
    commitText(mmField.textInput, "6000");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0].textRadius).toBe(5000);

    // Inches: user was stuck at 19 11/16 in (~500 mm); typing 40 in (= 1016 mm) must work.
    onUpdate.mockClear();
    act(() => {
      mounted.render(
        createElement(ShapeInspector, {
          shape: makeCurved({ textRadius: 500, textSize: 12 }),
          snap: 1,
          snapOpen: false,
          workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial" },
          onUpdate,
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
        }),
      );
    });

    const inField = findFieldById(container, "textRadius");
    expect(Number(inField.rangeInput.max)).toBeCloseTo(500 / 25.4, 2);

    commitText(inField.textInput, "40");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0].textRadius).toBeCloseTo(40 * 25.4, 2);

    onUpdate.mockClear();
    commitText(inField.textInput, "250");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0].textRadius).toBe(5000);
  });

  it("cuts curved text at 2000 mm cleanly into a plate", () => {
    const text = makeCurved({ textRadius: 2000, textSize: 12, height: 4, elevation: 1 });
    const plate: WorkplaneShape = {
      id: "plate-1",
      kind: "box",
      name: "Plate",
      color: "#cbd5e1",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 120,
      depth: 40,
      height: 4,
      size: 120,
    };

    const plateSolid = shapeToManifoldSolid(runtime, plate, [])!;
    const textSolid = shapeToManifoldSolid(runtime, text, [])!;
    expect(plateSolid.status()).toBe("NoError");
    expect(textSolid.status()).toBe("NoError");
    const plateVolume = plateSolid.volume();
    const textVolume = textSolid.volume();
    expect(textVolume).toBeGreaterThan(100);

    const cut = plateSolid.subtract(textSolid);
    expect(cut.status()).toBe("NoError");
    expect(cut.volume()).toBeLessThan(plateVolume - textVolume * 0.5);
    expect(cut.volume()).toBeGreaterThan(plateVolume - textVolume * 1.1);
    [plateSolid, textSolid, cut].forEach((solid) => solid.delete());
  });

  it("preserves textRadius up to 5000 mm in saved shape defaults and .lyl round-trips", async () => {
    expect(normalizeShapeCustomizations({ text: { textRadius: 2000 } }).text?.textRadius).toBe(2000);
    expect(normalizeShapeCustomizations({ text: { textRadius: 5000 } }).text?.textRadius).toBe(5000);
    expect(normalizeShapeCustomizations({ text: { textRadius: 6000 } }).text?.textRadius).toBe(5000);

    const curved2000 = makeCurved({ id: "c2000", textRadius: 2000, textSize: 12 });
    const bytes = await exportLylProject({
      projectName: "Large Arc Radius",
      shapes: [curved2000],
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: 1,
    });
    const restored = await importLylProject(bytes);
    const shape = restored.shapes.find((s) => s.id === "c2000")!;
    expect(shape.textRadius).toBe(2000);
    expect(shape.textArcTight).toBe(true);
    expect(shape.depth).toBeLessThan(30);
  });

  it("keeps helper circle segments at 128 for small radii and within 0.1 mm sagitta at 5000 mm", () => {
    expect(curvedTextCircleSegments(5)).toBe(128);
    expect(curvedTextCircleSegments(30)).toBe(128);
    expect(curvedTextCircleSegments(300)).toBe(128);

    const segmentsAt5000 = curvedTextCircleSegments(5000);
    expect(segmentsAt5000).toBeGreaterThan(128);
    expect(segmentsAt5000).toBeLessThanOrEqual(2048);
    const sagittaAt5000 = 5000 * (1 - Math.cos(Math.PI / segmentsAt5000));
    expect(sagittaAt5000).toBeLessThanOrEqual(0.1);

    // Verify actual overlay geometry built for a 5000 mm curved text.
    const scene = new THREE.Scene();
    const state = { scene, needsRender: false } as unknown as ThreeState;
    const shape5000 = makeCurved({ textRadius: 5000, textSize: 12 });
    syncCurvedTextCircleOverlay(state, shape5000);

    const group = scene.getObjectByName("CurvedTextCircle") as THREE.Group;
    expect(group).toBeTruthy();
    const ring = group.children[0] as THREE.LineLoop;
    const pos = ring.geometry.getAttribute("position");
    expect(pos.count).toBe(segmentsAt5000);

    // Check chord midpoint distance to true circle on actual vertices.
    const x0 = pos.getX(0);
    const z0 = pos.getZ(0);
    const x1 = pos.getX(1);
    const z1 = pos.getZ(1);
    const midDist = Math.hypot((x0 + x1) / 2, (z0 + z1) / 2);
    expect(5000 - midDist).toBeLessThanOrEqual(0.1);

    syncCurvedTextCircleOverlay(state, null);
  });
});
