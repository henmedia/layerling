// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LetterSizeTag, LETTER_SIZE_TAG_HALF_HEIGHT } from "@/components/workplane/LetterSizeTag";
import { TransformOverlay, type TransformOverlayState } from "@/components/workplane/TransformOverlay";
import { letterSizeTagPoint } from "@/lib/rotateArrowSpacing";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emptyOverlayState(overrides: Partial<TransformOverlayState> = {}): TransformOverlayState {
  return {
    width: 800,
    height: 600,
    handles: [
      { key: "corner-0", kind: "scale", x: 350, y: 540, cursor: "nwse-resize" },
      { key: "corner-1", kind: "scale", x: 450, y: 540, cursor: "nesw-resize" },
    ],
    rotateHandles: [],
    slideHandles: [],
    guides: [],
    dimensions: {},
    alwaysVisibleDimensionKeys: [],
    pinnedDimensionKeys: [],
    rotationWheel: null,
    rotationWheels: { x: null, y: null, z: null },
    rotationPlanes: { x: null, y: null, z: null },
    pivotMarker: null,
    boreMark: null,
    sizeFields: ["width", "depth", "height"],
    ...overrides,
  };
}

describe("audit gp38-05: LetterSizeTag placement and lock safety", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("clears obstacles after top clamping, searches upward when bottom-clamped, and handles mixed obstacle heights", () => {
    const area = { left: 0, right: 800, top: 20, bottom: 300 };
    // Start above top edge with an obstacle right below the top edge: clamping down must still clear the obstacle.
    const topPlaced = letterSizeTagPoint({ x: 400, y: -10 }, 80, 14, [{ x: 400, y: 40, halfWidth: 48, halfHeight: 16 }], area);
    expect(topPlaced.y - 14).toBeGreaterThanOrEqual(area.top);
    expect(Math.abs(topPlaced.y - 40)).toBeGreaterThanOrEqual(14 + 16 - 1e-6);

    // Start near bottom edge where pushing down would overflow: must move upward above the obstacle instead of clamping onto it.
    const bottomPlaced = letterSizeTagPoint({ x: 400, y: 270 }, 80, 14, [{ x: 400, y: 278, halfWidth: 48, halfHeight: 16 }], area);
    expect(bottomPlaced.y + 14).toBeLessThanOrEqual(area.bottom);
    expect(bottomPlaced.y - 14).toBeGreaterThanOrEqual(area.top);
    expect(Math.abs(bottomPlaced.y - 278)).toBeGreaterThanOrEqual(14 + 16 - 1e-6);

    // Mixed obstacle heights (dimension mark halfHeight=16 + rotate handle halfHeight=28) near bottom: clear of both.
    const mixed = letterSizeTagPoint(
      { x: 400, y: 250 },
      80,
      14,
      [
        { x: 400, y: 270, halfWidth: 48, halfHeight: 16 },
        { x: 400, y: 262, halfWidth: 28, halfHeight: 28 },
      ],
      area,
    );
    expect(Math.abs(mixed.y - 270)).toBeGreaterThanOrEqual(14 + 16 - 1e-6);
    expect(Math.abs(mixed.y - 262)).toBeGreaterThanOrEqual(14 + 28 - 1e-6);

    // Seeded random placement check: whenever there is ample vertical room, the placed tag stays inside area and avoids obstacles.
    const rng = mulberry32(380511);
    for (let i = 0; i < 120; i += 1) {
      const a = { left: 20, right: 780, top: 20, bottom: 520 };
      const halfW = 50 + rng() * 80;
      const halfH = LETTER_SIZE_TAG_HALF_HEIGHT;
      const start = { x: rng() * 800, y: -30 + rng() * 580 };
      const obstacles = Array.from({ length: 4 }, (_, idx) => ({
        x: 50 + rng() * 700,
        y: 60 + rng() * 400,
        halfWidth: idx % 2 === 0 ? 48 : 28,
        halfHeight: idx % 2 === 0 ? 16 : 28,
      }));
      const pt = letterSizeTagPoint(start, halfW, halfH, obstacles, a);
      expect(pt.x - halfW).toBeGreaterThanOrEqual(a.left - 1e-6);
      expect(pt.x + halfW).toBeLessThanOrEqual(a.right + 1e-6);
      expect(pt.y - halfH).toBeGreaterThanOrEqual(a.top - 1e-6);
      expect(pt.y + halfH).toBeLessThanOrEqual(a.bottom + 1e-6);
      for (const obs of obstacles) {
        const xOverlap = Math.abs(obs.x - pt.x) < halfW + obs.halfWidth - 1e-6;
        const yOverlap = Math.abs(obs.y - pt.y) < halfH + obs.halfHeight - 1e-6;
        expect(xOverlap && yOverlap).toBe(false);
      }
    }
  });

  it("places LetterSizeTag clear of clamped dimension marks and angleBadge inside TransformOverlay", () => {
    const box = emptyOverlayState({
      width: 800,
      height: 600,
      handles: [
        { key: "corner-0", kind: "scale", x: 350, y: 540, cursor: "nwse-resize" },
        { key: "corner-1", kind: "scale", x: 450, y: 540, cursor: "nesw-resize" },
      ],
      // Raw labelY=640 is below the 600px viewport so overlayPoint clamps the mark to y=584.
      dimensions: {
        width: [{ key: "w", axis: "width", label: "40.0", labelX: 400, labelY: 640, startX: 350, startY: 540, endX: 450, endY: 540 }],
      },
      alwaysVisibleDimensionKeys: ["width"],
    });
    act(() => {
      root.render(
        createElement(TransformOverlay, {
          box,
          measureKey: null,
          editingDimension: null,
          editingCorner: null,
          editingRotation: null,
          rotationReadout: null,
          angleBadge: "X 0° · Y 0° · Z 15°",
          letterSize: { shapeId: "t1", label: "14.2", onCommit: vi.fn() },
          showRotationWheel: false,
          hideSelectionChrome: false,
          hideDimensionMarks: false,
          rotationWheelAxis: "y",
          pinnedRotationWheelView: null,
          onBeginCameraDrag: vi.fn(),
          onCameraWheel: vi.fn(),
          onBeginTransform: vi.fn(),
          onMoveTransform: vi.fn(),
          onFinishTransform: vi.fn(),
          onHoverMeasure: vi.fn(),
          onPinMeasure: vi.fn(),
          onBeginDimensionEdit: vi.fn(),
          onBeginLiftEdit: vi.fn(),
          onBeginCornerEdit: vi.fn(),
          onEditingCornerChange: vi.fn(),
          onCommitCornerEdit: vi.fn(),
          onCancelCornerEdit: vi.fn(),
          onEditingDimensionChange: vi.fn(),
          onCommitDimensionEdit: vi.fn(),
          onTabDimensionEdit: vi.fn(),
          onCancelDimensionEdit: vi.fn(),
          onBeginRotationEdit: vi.fn(),
          onEditingRotationChange: vi.fn(),
          onCommitRotationEdit: vi.fn(),
          onCancelRotationEdit: vi.fn(),
          onTurnToTick: vi.fn(),
        }),
      );
    });
    const tag = host.querySelector<HTMLElement>(".letter-size-tag")!;
    const mark = host.querySelector<HTMLElement>(".dimension-label")!;
    const badge = host.querySelector<HTMLElement>(".rotation-angle-badge")!;
    expect(tag).not.toBeNull();
    expect(mark).not.toBeNull();
    expect(badge).not.toBeNull();
    const yOf = (el: HTMLElement) => Number.parseFloat(el.style.getPropertyValue("--overlay-y"));
    const tagY = yOf(tag);
    const markY = yOf(mark);
    const badgeY = yOf(badge);
    expect(Math.abs(tagY - markY)).toBeGreaterThanOrEqual(LETTER_SIZE_TAG_HALF_HEIGHT + 16 - 1e-6);
    expect(Math.abs(tagY - badgeY)).toBeGreaterThanOrEqual(LETTER_SIZE_TAG_HALF_HEIGHT + 12 - 1e-6);
  });

  it("cancels an open LetterSizeTag edit without committing if disabled becomes true", () => {
    const onCommit = vi.fn();
    act(() => {
      root.render(createElement(LetterSizeTag, { x: 100, y: 100, label: "14.2", disabled: false, armed: false, accept: () => true, onCommit }));
    });
    act(() => host.querySelector("button")!.click());
    const input = host.querySelector("input")!;
    expect(input).not.toBeNull();
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "24");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    // Locking the shape flips disabled to true while editing.
    act(() => {
      root.render(createElement(LetterSizeTag, { x: 100, y: 100, label: "14.2", disabled: true, armed: false, accept: () => true, onCommit }));
    });
    expect(host.querySelector("input")).toBeNull();
    expect(host.querySelector("button")!.disabled).toBe(true);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("guards commitLetterSize against locked or fixed-size text shapes", () => {
    const source = readFileSync(path.resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const start = source.indexOf("const commitLetterSize = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const end = source.indexOf("}, [onUpdateShape]);", start);
    expect(end).toBeGreaterThan(start);
    const body = source.slice(start, end);
    expect(body).toContain("shape.locked");
    expect(body).toContain("holdsShapeLock(shape)");
    expect(body).toContain("hasFixedSize(shape)");
    expect(body).toContain("textFontsLoaded()");
  });
});
