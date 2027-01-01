import { readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createNavlibCameraModel, type NavlibCameraHost } from "@/lib/navlibCamera";
import { SPACE_MOUSE_NO_INVERT } from "@/lib/spaceMouse";

const FRAME_MS = 1000 / 60;
const DEPTH = 270;

let now = 0;
beforeEach(() => {
  now = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => now);
});
afterEach(() => vi.restoreAllMocks());

/** 3DxWare's own camera: read once at the start of a motion, then moved and written frame by frame. */
function driver(extra: Partial<NavlibCameraHost> = {}) {
  const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
  camera.position.set(0, 0, DEPTH);
  camera.updateMatrixWorld();
  const target = new THREE.Vector3();
  const tooFast = vi.fn();
  const model = createNavlibCameraModel({
    camera: () => camera,
    target: () => target,
    zoomRange: () => ({ min: 0.1, max: 10 }),
    minDistance: () => 3,
    modelBox: () => null,
    selectionBox: () => null,
    hitTest: () => null,
    pointer: () => null,
    changed: () => undefined,
    showPivot: () => undefined,
    moving: () => undefined,
    tooFast,
    ...extra,
  });
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const start = () => {
    new THREE.Matrix4().fromArray(model.read("view.affine") as number[]).decompose(position, rotation, new THREE.Vector3());
    model.write("motion", true);
  };
  /** Turns by `degrees` about `about` (its own target, a point, or null: on the spot) and slides by `slide` mm to the right, each frame. */
  const move = (frames: number, slide: number, degrees = 0, about: THREE.Vector3 | "target" | null = null) => {
    for (let i = 0; i < frames; i += 1) {
      now += FRAME_MS;
      const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(degrees));
      const centre = about === "target" ? position.clone().add(new THREE.Vector3(0, 0, -DEPTH).applyQuaternion(rotation)) : about;
      if (centre) position.sub(centre).applyQuaternion(turn).add(centre);
      rotation.premultiply(turn);
      position.add(new THREE.Vector3(slide, 0, 0).applyQuaternion(rotation));
      const aim = position.clone().add(new THREE.Vector3(0, 0, -DEPTH).applyQuaternion(rotation));
      model.write("transaction", i + 1);
      model.write("view.target", aim.toArray());
      model.write("view.affine", new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(1, 1, 1)).toArray());
      model.write("transaction", 0);
    }
  };
  return { model, tooFast, start, move };
}

describe("3DxWare moving the view too fast (#2257)", () => {
  it("notices a flying mode's slides after a second", () => {
    const { tooFast, start, move } = driver();
    start();
    move(50, 45, 2.8);
    expect(tooFast).not.toHaveBeenCalled();
    move(20, 45, 2.8);
    expect(tooFast).toHaveBeenCalled();
  });

  it("leaves Object Mode alone: quick slides and quick turns about the model", () => {
    const { tooFast, start, move } = driver();
    start();
    move(180, 14, 5, "target");
    expect(tooFast).not.toHaveBeenCalled();
  });

  it("does not take a quick turn about a far pivot for a slide", () => {
    const { model, tooFast, start, move } = driver();
    const pivot = new THREE.Vector3(600, 0, 0);
    start();
    model.write("pivot.position", pivot.toArray());
    move(180, 0, 5, pivot);
    expect(tooFast).not.toHaveBeenCalled();
  });

  it("notices a flying mode by its hidden pivot within half a second, however far and slow it is", () => {
    const { model, tooFast, start, move } = driver();
    start();
    model.write("pivot.visible", false);
    move(20, 1);
    expect(tooFast).not.toHaveBeenCalled();
    move(15, 1, 0.5);
    expect(tooFast).toHaveBeenCalled();
  });

  it("adds up short pushes of a flying mode, each a motion of its own", () => {
    const { model, tooFast, start, move } = driver();
    for (let push = 0; push < 5; push += 1) {
      start();
      model.write("pivot.visible", false);
      move(12, 1);
      model.write("pivot.visible", false);
      model.write("motion", false);
      now += 400;
    }
    expect(tooFast).toHaveBeenCalled();
  });

  it("leaves Object Mode alone when the user hid its pivot, as long as the view goes round the model", () => {
    const { model, tooFast, start, move } = driver();
    start();
    model.write("pivot.visible", false);
    move(180, 1, 1, "target");
    expect(tooFast).not.toHaveBeenCalled();
  });

  it("does not add up short pushes with pauses between them", () => {
    const { tooFast, start, move } = driver();
    start();
    for (let push = 0; push < 6; push += 1) {
      move(30, 45);
      now += 400;
    }
    expect(tooFast).not.toHaveBeenCalled();
  });

  it("measures 3DxWare's steps, whatever the page's own speed is", () => {
    const slow = driver({ motion: () => ({ speed: 0.25, invert: SPACE_MOUSE_NO_INVERT }) });
    slow.start();
    slow.move(80, 45);
    expect(slow.tooFast).toHaveBeenCalled();
    const fast = driver({ motion: () => ({ speed: 4, invert: SPACE_MOUSE_NO_INVERT }) });
    fast.start();
    fast.move(80, 14);
    expect(fast.tooFast).not.toHaveBeenCalled();
  });
});

describe("the notice", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.resetModules();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows once until the page is loaded again", async () => {
    const notice = await import("@/lib/spaceMouseTooFast");
    const changed = vi.fn();
    notice.onSpaceMouseTooFastChange(changed);
    notice.noteSpaceMouseTooFast();
    expect(notice.spaceMouseTooFastShown()).toBe(true);
    notice.closeSpaceMouseTooFast();
    notice.noteSpaceMouseTooFast();
    expect(notice.spaceMouseTooFastShown()).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("stays away for good once switched off", async () => {
    const first = await import("@/lib/spaceMouseTooFast");
    first.noteSpaceMouseTooFast();
    first.closeSpaceMouseTooFast(true);
    vi.resetModules();
    const later = await import("@/lib/spaceMouseTooFast");
    later.noteSpaceMouseTooFast();
    expect(later.spaceMouseTooFastShown()).toBe(false);
  });

  it("sits below update and offline notices and is cleared when the viewport unmounts", () => {
    const root = path.resolve(__dirname, "../..");
    const noticeSrc = readFileSync(path.join(root, "apps/web/src/components/SpaceMouseTooFastNotice.tsx"), "utf8");
    const css = readFileSync(path.join(root, "apps/web/src/app/globals.css"), "utf8");
    const viewportSrc = readFileSync(path.join(root, "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");

    expect(noticeSrc).toContain("new-version-notice space-mouse-too-fast-notice");
    const baseZ = Number(css.match(/\.new-version-notice\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
    const fastZ = Number(css.match(/\.new-version-notice\.space-mouse-too-fast-notice\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
    expect(baseZ).toBeGreaterThan(0);
    expect(fastZ).toBeGreaterThan(0);
    expect(fastZ).toBeLessThan(baseZ);
    expect(viewportSrc).toContain("if (showedSpaceMouseTooFast) closeSpaceMouseTooFast();");
  });
});
