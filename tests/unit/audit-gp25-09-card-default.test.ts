// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SurfaceTextureCard } from "@/components/workplane/ShapeInspector";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import {
  forgetSurfaceTexture,
  rememberSurfaceTexture,
  resetSurfaceTextureDefault,
  savedSurfaceTextureDefault,
} from "@/lib/surfaceTextureMemory";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const top = { at: [0, 0, 1] as [number, number, number], normal: [0, 0, 1] as [number, number, number] };

const body = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  canonicalizeShape({
    id,
    name: "Box",
    kind: "box",
    color: "#b5651d",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 30,
    rotation: 0,
    ...extra,
  });

describe("audit gp25-09: SurfaceTextureCard default status note and multi-layer patternPart", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    resetSurfaceTextureDefault();
    forgetSurfaceTexture();
    window.localStorage.clear();
  });

  const mountCard = (shape: WorkplaneShape) => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const render = (nextShape: WorkplaneShape) =>
      act(() =>
        root!.render(
          createElement(SurfaceTextureCard, {
            shape: nextShape,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            disabled: false,
            open: true,
            onOpenChange: () => {},
            onRemove: () => {},
            onApply: () => {},
            onFacePick: () => {},
          }),
        ),
      );
    render(shape);
    const buttons = () => [...container!.querySelectorAll<HTMLButtonElement>(".surface-texture-defaults button")];
    return {
      render,
      save: () => buttons()[0],
      reset: () => buttons()[1],
      note: () => container!.querySelector(".surface-texture-defaults + p[role=status]")?.textContent ?? "",
      tabs: () => [...container!.querySelectorAll<HTMLButtonElement>(".surface-layers [role=tab]")],
      choosePattern: (label: string) => {
        const trigger = container!.querySelector<HTMLButtonElement>(".pattern-picker-trigger")!;
        act(() => trigger.click());
        const option = [...container!.querySelectorAll<HTMLButtonElement>(".pattern-picker-grid [role=option]")].find(
          (btn) => btn.textContent === label,
        );
        expect(option, `pattern option ${label}`).toBeTruthy();
        act(() => option!.click());
      },
      toggleByLabel: (labelText: string) => {
        const match = [...container!.querySelectorAll<HTMLLabelElement>("label")].find((label) =>
          label.textContent?.includes(labelText),
        );
        expect(match, `toggle ${labelText}`).toBeTruthy();
        return match!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      },
    };
  };

  it("keeps the saved/notKept pattern name in the status note after switching patterns or layers or redo", () => {
    rememberSurfaceTexture(normalizeSurfaceTexture({ pattern: "bricks", spacing: 3.5 }));
    const card = mountCard(body("b1"));

    act(() => card.save().click());
    expect(card.note()).toContain("Bricks");

    // Switching pattern in the card must not mutate the status note into claiming the new pattern was saved.
    card.choosePattern("Knurling");
    expect(savedSurfaceTextureDefault()?.pattern).toBe("bricks");
    expect(card.note()).toContain("Bricks");
    expect(card.note()).not.toContain("Knurling");

    // Same for notKept when localStorage rejects the write.
    const origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    try {
      act(() => card.save().click());
    } finally {
      Storage.prototype.setItem = origSetItem;
    }
    expect(card.note()).toContain("Knurling");

    // Redo / external texture update on the same body (e.g. Honeycombing) must not rewrite the notKept note.
    const redone = {
      ...body("b1"),
      surfaceTexture: normalizeSurfaceTexture({ pattern: "honeycomb" }),
      edgeTreatmentHistory: [{ feature: { kind: "surfaceTexture" } }],
    } as unknown as WorkplaneShape;
    card.render(redone);
    expect(card.note()).toContain("Knurling");
    expect(card.note()).not.toContain("Honeycomb");
  });

  it("saves the shown patternPart and patternColor when Save as default is clicked on a second layer", () => {
    const layer1 = normalizeSurfaceTexture({
      pattern: "knurl",
      direction: "outward",
      patternPart: true,
      patternColor: "#112233",
    });
    const layer2 = normalizeSurfaceTexture({
      pattern: "bricks",
      direction: "outward",
      spacing: 4,
      faces: [top],
    });
    const multi = {
      ...body("b2"),
      surfaceTexture: layer1,
      surfaceTextureLayers: [layer2],
      edgeTreatmentHistory: [{ feature: { kind: "surfaceTexture" } }],
    } as unknown as WorkplaneShape;

    const card = mountCard(multi);
    // Switch to Layer 2 (Bricks), where the card displays Layer 1's patternPart (checked) and patternColor (#112233).
    act(() => card.tabs()[1].click());
    const patternPartToggle = card.toggleByLabel("Pattern as its own part");
    expect(patternPartToggle.checked).toBe(true);

    act(() => card.save().click());
    expect(savedSurfaceTextureDefault()).toMatchObject({
      pattern: "bricks",
      spacing: 4,
      patternPart: true,
      patternColor: "#112233",
    });
    expect(card.save().disabled).toBe(true);

    // Toggling patternPart off while still on Layer 2 must re-enable Save as default.
    act(() => patternPartToggle.click());
    expect(patternPartToggle.checked).toBe(false);
    expect(card.save().disabled).toBe(false);
  });
});
