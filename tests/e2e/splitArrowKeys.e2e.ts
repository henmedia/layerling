// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SplitPanel, type SplitMode } from "@/components/workplane/SplitPanel";
import { isTypingTarget } from "@/lib/editorKeyTargets";
import { setLanguage } from "@/lib/i18n";
import { createKeyRepeatBatch } from "@/lib/keyRepeatBatch";
import { NO_SPLIT_ROTATION, modelSplitPlane, nudgeSplitPosition, splitArrowDirection } from "@/lib/modelSplit";
import { SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import { DEFAULT_WORKPLANE_WORKSPACE, keyboardNudgeCoarseFactor, keyboardNudgeStep } from "@/lib/workplaneSettings";
import type { AlignAxis, GridSize, WorkplaneWorkspaceSettings } from "@/types/layerling";

/*
 * Discussion #2547 (Jeff-Haas): while Split or Stretch is open, arrow keys move the cut plane by the snap-grid step
 * (Shift coarse, Alt fine), clamped to the body, batched on hold-to-repeat, without touching history until Apply, and
 * leaving text/number/select fields and sliders alone when focused.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BOX_POINTS: Array<[number, number, number]> = [[-10, 0, -10], [10, 20, 10]];

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mountSplitSession(options: {
  axis?: AlignAxis;
  mode?: SplitMode;
  snap?: GridSize;
  workspace?: WorkplaneWorkspaceSettings;
  picking?: boolean;
  busy?: boolean;
  pieces?: number;
} = {}) {
  const initialAxis = options.axis ?? "x";
  const initialPlane = modelSplitPlane(BOX_POINTS, initialAxis)!;
  const workspace = options.workspace ?? DEFAULT_WORKPLANE_WORKSPACE;
  const snap = options.snap ?? "1.0 mm";
  let historyCommits = 0;
  let currentPosition = initialPlane.position;
  let scheduled: (() => void) | null = null;

  function Harness() {
    const [axis, setAxis] = useState<AlignAxis>(initialAxis);
    const [mode, setMode] = useState<SplitMode>(options.mode ?? "split");
    const [position, setPosition] = useState<number>(initialPlane.position);
    const [picking, setPicking] = useState<boolean>(options.picking ?? false);
    const [pieces, setPieces] = useState<number>(options.pieces ?? 2);
    const busy = options.busy ?? false;

    const plane = modelSplitPlane(BOX_POINTS, axis, position, NO_SPLIT_ROTATION)!;
    currentPosition = plane.position;

    const nudgeRef = useRef((shownDelta: number) => {
      setPosition((pos) => {
        if (busy || picking || (mode === "split" && pieces > 2)) return pos;
        const cur = modelSplitPlane(BOX_POINTS, axis, pos, NO_SPLIT_ROTATION);
        if (!cur) return pos;
        return nudgeSplitPosition(axis, cur.position, cur.min, cur.max, shownDelta);
      });
    });
    nudgeRef.current = (shownDelta: number) => {
      setPosition((pos) => {
        if (busy || picking || (mode === "split" && pieces > 2)) return pos;
        const cur = modelSplitPlane(BOX_POINTS, axis, pos, NO_SPLIT_ROTATION);
        if (!cur) return pos;
        return nudgeSplitPosition(axis, cur.position, cur.min, cur.max, shownDelta);
      });
    };

    const batchRef = useRef<ReturnType<typeof createKeyRepeatBatch> | null>(null);
    batchRef.current ??= createKeyRepeatBatch(
      ({ x }) => nudgeRef.current(x),
      {
        schedule: (run) => {
          scheduled = run;
          return 1;
        },
        cancel: () => {
          scheduled = null;
        },
      },
    );

    useEffect(() => {
      const onKeyDown = (event: KeyboardEvent) => {
        if (isTypingTarget(event.target)) return;
        const shortcut = event.ctrlKey || event.metaKey;
        if (!shortcut && !busy && !picking && !(mode === "split" && pieces > 2)) {
          const direction = splitArrowDirection(event.key);
          if (direction !== 0) {
            event.preventDefault();
            const step = keyboardNudgeStep(snap, event.shiftKey, keyboardNudgeCoarseFactor(workspace), event.altKey);
            batchRef.current?.add({ x: direction * step, z: 0, rise: 0 }, event.repeat);
          }
        }
      };
      const onKeyUp = () => batchRef.current?.flush();
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);
      return () => {
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        batchRef.current?.cancel();
      };
    }, [busy, mode, picking, pieces]);

    return createElement(SplitPanel, {
      axis,
      rotation: NO_SPLIT_ROTATION,
      position: plane.position,
      min: plane.min,
      max: plane.max,
      targetCount: 1,
      workspace,
      busy,
      error: null,
      picking,
      mode,
      pieces,
      connectors: SPLIT_CONNECTOR_DEFAULTS,
      connectorPreview: { state: "idle" },
      onModeChange: setMode,
      onPiecesChange: setPieces,
      onPickToggle: () => setPicking((value) => !value),
      onAxisChange: (nextAxis) => {
        setAxis(nextAxis);
        setPosition(modelSplitPlane(BOX_POINTS, nextAxis)!.position);
      },
      onAlignToWorkplane: () => {},
      onRotationChange: () => {},
      onPositionChange: setPosition,
      onConnectorsChange: () => {},
      onApply: () => { historyCommits += 1; },
      onCancel: () => {},
    });
  }

  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(Harness)));

  return {
    panel: container,
    positionInput: () => container!.querySelector<HTMLInputElement>(".split-position-value input")!,
    positionSlider: () => container!.querySelector<HTMLInputElement>('.split-position-control input[type="range"]')!,
    position: () => currentPosition,
    historyCommits: () => historyCommits,
    flushFrame: () => {
      const run = scheduled;
      scheduled = null;
      if (run) act(() => run());
    },
    press: (key: string, init: KeyboardEventInit = {}, target: EventTarget = window) => {
      act(() => {
        target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
      });
    },
    release: (key: string) => {
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
      });
    },
  };
}

describe("moving the split plane with arrow keys (Discussion #2547)", () => {
  it("moves the plane with ArrowRight/ArrowLeft/ArrowUp/ArrowDown, Shift coarse, Alt fine, clamps, and leaves history untouched", () => {
    const session = mountSplitSession({ axis: "x", snap: "1.0 mm" });
    expect(session.position()).toBe(0);
    expect(session.positionInput().value).toBe("0.00");

    // Click axis button (X) as Jeff-Haas described: button has focus, arrow keys still move the plane.
    const xButton = [...session.panel.querySelectorAll<HTMLButtonElement>(".split-axis-control button")]
      .find((button) => button.textContent === "X")!;
    act(() => xButton.focus());
    session.press("ArrowRight", {}, xButton);
    expect(session.position()).toBe(1);
    expect(session.positionInput().value).toBe("1.00");

    session.press("ArrowUp", { shiftKey: true }, xButton);
    expect(session.position()).toBe(6);

    session.press("ArrowLeft", { altKey: true }, xButton);
    expect(session.position()).toBeCloseTo(5.8, 6);

    // Clamp at max (+10) without wrap.
    session.press("ArrowRight", { shiftKey: true }, xButton);
    expect(session.position()).toBe(10);
    session.press("ArrowRight", {}, xButton);
    expect(session.position()).toBe(10);

    // Works in Stretch mode too and leaves history untouched until Apply.
    const stretchButton = [...session.panel.querySelectorAll<HTMLButtonElement>(".split-mode-control button")]
      .find((button) => button.textContent === "Stretch")!;
    act(() => stretchButton.click());
    session.press("ArrowDown", { shiftKey: true }, stretchButton);
    expect(session.position()).toBe(5);
    expect(session.historyCommits()).toBe(0);
  });

  it("batches hold-to-repeat events per frame and flushes on keyup", () => {
    const session = mountSplitSession({ axis: "x", snap: "1.0 mm" });
    session.press("ArrowRight", { repeat: true });
    session.press("ArrowRight", { repeat: true });
    session.press("ArrowRight", { repeat: true });
    expect(session.position()).toBe(0);
    session.flushFrame();
    expect(session.position()).toBe(3);

    session.press("ArrowLeft", { repeat: true });
    session.release("ArrowLeft");
    expect(session.position()).toBe(2);
    expect(session.historyCommits()).toBe(0);
  });

  it("moves in inch steps on an Imperial workspace", () => {
    const inchWorkspace: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial",
      scale: "1:1 (inches)",
    };
    const session = mountSplitSession({ axis: "x", snap: "1/8 in", workspace: inchWorkspace });
    session.press("ArrowRight");
    expect(session.position()).toBeCloseTo(3.175, 6);
  });

  it("leaves focused text inputs and sliders alone, and ignores arrows while picking, busy, or evenly splitting", () => {
    const session = mountSplitSession({ axis: "x", snap: "1.0 mm" });
    const input = session.positionInput();
    act(() => input.focus());
    session.press("ArrowRight", {}, input);
    expect(session.position()).toBe(0);

    const slider = session.positionSlider();
    act(() => slider.focus());
    session.press("ArrowRight", {}, slider);
    expect(session.position()).toBe(0);

    act(() => root?.unmount());
    const picking = mountSplitSession({ axis: "x", picking: true });
    picking.press("ArrowRight");
    expect(picking.position()).toBe(0);

    act(() => root?.unmount());
    const busy = mountSplitSession({ axis: "x", busy: true });
    busy.press("ArrowRight");
    expect(busy.position()).toBe(0);

    act(() => root?.unmount());
    const multi = mountSplitSession({ axis: "x", pieces: 4 });
    multi.press("ArrowRight");
    expect(multi.position()).toBe(0);
    expect(multi.panel.textContent).not.toContain("Arrow keys move the plane");
  });

  it("shows the translated arrow-key hint in English and German without English in the German UI", async () => {
    const en = mountSplitSession();
    expect(en.panel.textContent).toContain("Arrow keys move the plane");
    act(() => root?.unmount());

    await setLanguage("de", false);
    const de = mountSplitSession();
    expect(de.panel.textContent).toContain("Pfeiltasten verschieben die Ebene");
    expect(de.panel.textContent).not.toContain("Arrow keys");
    expect(de.panel.textContent).not.toContain("Shift");
  });

  it("wires splitSession arrow handling in LayerlingEditor without committing history", () => {
    const editor = readFileSync(resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const keyDownStart = editor.indexOf("const handleKeyDown = (event: KeyboardEvent) => {");
    expect(keyDownStart).toBeGreaterThan(-1);
    const start = editor.indexOf("if (splitSession) {", keyDownStart);
    expect(start).toBeGreaterThan(-1);
    const block = editor.slice(start, editor.indexOf("if (historyViewIndex !== null)", start));
    expect(block).toContain("splitArrowDirection(event.key)");
    expect(block).toContain("keyboardNudgeStep(");
    expect(block).toContain("splitNudgeBatchRef.current?.add(");
    expect(block).not.toContain("commitShapes");
  });
});
