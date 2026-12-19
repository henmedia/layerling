// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { act, createElement, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  syncUnselectedPivotsOverlay,
  UnselectedPivotsOverlay,
  type ThreeState,
  type UnselectedPivotsOverlayState,
} from "@/components/workplane/ViewportOverlays";
import { detailShows, FULL_DETAIL, setDetail, setDetailLevel, withDetail } from "@/lib/detailLevel";
import { setLanguage } from "@/lib/i18n";
import { shapePivotFromWorld } from "@/lib/rotationPivot";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  await setLanguage("en", false);
  setDetailLevel("editor", FULL_DETAIL);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "hinge-leaf",
    name: "Box",
    kind: "box",
    color: "#ff9e2c",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 20,
    height: 10,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function mockThreeState(cameraPosition: [number, number, number], lookAt: [number, number, number]): ThreeState {
  const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 2000);
  camera.position.set(...cameraPosition);
  camera.lookAt(...lookAt);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const domElement = document.createElement("canvas");
  domElement.getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 800,
    bottom: 600,
    width: 800,
    height: 600,
    toJSON: () => ({}),
  });

  const renderer = {
    domElement,
    getSize: (target: THREE.Vector2) => target.set(800, 600),
  };

  return { camera, renderer } as unknown as ThreeState;
}

describe("unselected body pivot markers (Discussion #140)", () => {
  it("shows a faint non-interactive marker when deselected, removes it on selection, and hides with notes/referencePoints/presentation", () => {
    const base = box({ id: "body-1", x: 0, z: 0 });
    const withPivot: WorkplaneShape = {
      ...base,
      rotationPivot: shapePivotFromWorld(base, { x: -20, y: 5, z: 0 }),
    };

    const three = mockThreeState([0, 80, 140], [0, 0, 0]);
    let setCalls = 0;

    let syncNow!: (opts: { selectedIds: string[]; notesVisible: boolean; detailRefPoints: boolean; presentationMode: boolean }) => void;

    function Harness() {
      const [overlay, setOverlay] = useState<UnselectedPivotsOverlayState | null>(null);
      const overlayRef = useRef<UnselectedPivotsOverlayState | null>(null);
      const [visible, setVisible] = useState(true);

      syncNow = ({ selectedIds, notesVisible, detailRefPoints, presentationMode }) => {
        const shown = !presentationMode && notesVisible && detailRefPoints;
        setVisible(shown);
        syncUnselectedPivotsOverlay(three, [withPivot], selectedIds, shown, overlayRef, (next) => {
          setCalls += 1;
          setOverlay(next);
        });
      };

      return createElement(
        "div",
        { className: "workplane-plane" },
        visible && overlay && overlay.markers.length > 0
          ? createElement(UnselectedPivotsOverlay, { overlay })
          : null,
      );
    }

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(Harness));
    });

    // 1. Deselected with notes & referencePoints visible -> faint marker renders.
    act(() => {
      syncNow({ selectedIds: [], notesVisible: true, detailRefPoints: true, presentationMode: false });
    });
    const faint = container.querySelector<HTMLElement>(".unselected-pivots-overlay .rotation-pivot-marker.faint");
    expect(faint).not.toBeNull();
    expect(faint!.dataset.shapeId).toBe("body-1");
    expect(faint!.classList.contains("draggable")).toBe(false);
    expect(faint!.getAttribute("title")).toBeNull();
    expect(faint!.style.getPropertyValue("--overlay-x")).toMatch(/px$/);
    expect(faint!.style.getPropertyValue("--overlay-y")).toMatch(/px$/);

    // 2. Unchanged camera / state does not trigger a redundant React state update.
    const callsAfterFirst = setCalls;
    act(() => {
      syncNow({ selectedIds: [], notesVisible: true, detailRefPoints: true, presentationMode: false });
    });
    expect(setCalls).toBe(callsAfterFirst);

    // 3. Selecting the body removes the faint marker (so only the full TransformOverlay marker shows).
    act(() => {
      syncNow({ selectedIds: ["body-1"], notesVisible: true, detailRefPoints: true, presentationMode: false });
    });
    expect(container.querySelector(".rotation-pivot-marker.faint")).toBeNull();

    // 4. Deselecting brings it back; hiding notes hides it.
    act(() => {
      syncNow({ selectedIds: [], notesVisible: true, detailRefPoints: true, presentationMode: false });
    });
    expect(container.querySelector(".rotation-pivot-marker.faint")).not.toBeNull();

    act(() => {
      syncNow({ selectedIds: [], notesVisible: false, detailRefPoints: true, presentationMode: false });
    });
    expect(container.querySelector(".rotation-pivot-marker.faint")).toBeNull();

    // 5. Hiding referencePoints in detail level hides it.
    const detailOff = withDetail("editor", { level: FULL_DETAIL, own: {} }, "referencePoints", false);
    expect(detailShows("editor", detailOff, "referencePoints")).toBe(false);
    act(() => {
      syncNow({ selectedIds: [], notesVisible: true, detailRefPoints: detailShows("editor", detailOff, "referencePoints"), presentationMode: false });
    });
    expect(container.querySelector(".rotation-pivot-marker.faint")).toBeNull();
    setDetail("editor", "referencePoints", true);

    // 6. Presentation mode hides it.
    act(() => {
      syncNow({ selectedIds: [], notesVisible: true, detailRefPoints: true, presentationMode: true });
    });
    expect(container.querySelector(".rotation-pivot-marker.faint")).toBeNull();

    // 7. Behind-the-camera pivot is omitted.
    three.camera.position.set(0, 80, 140);
    three.camera.lookAt(0, 80, 300); // looking away from the origin
    three.camera.updateMatrixWorld();
    act(() => {
      syncNow({ selectedIds: [], notesVisible: true, detailRefPoints: true, presentationMode: false });
    });
    expect(container.querySelector(".rotation-pivot-marker.faint")).toBeNull();
  });

  it("styles the faint marker smaller, translucent, and with pointer-events: none in globals.css", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../../apps/web/src/app/globals.css"), "utf8");
    const faintBlock = css.match(/\.rotation-pivot-marker\.faint\s*\{[^}]*\}/);
    expect(faintBlock).not.toBeNull();
    expect(faintBlock![0]).toContain("pointer-events: none");
    expect(faintBlock![0]).toContain("opacity: 0.45");
    expect(faintBlock![0]).toContain("width: 11px");
  });
});
