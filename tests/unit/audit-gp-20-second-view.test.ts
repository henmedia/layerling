import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { secondViewLeftButtonAction, syncSecondViewControlSettings } from "@/components/workplane/SecondViewWindow";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

describe("Audit gp-20: SecondViewWindow live settings and mouse scheme", () => {
  it("syncs enableDamping, zoomSpeed, panSpeed, rotateSpeed and mouse scheme buttons live without clobbering LEFT or minZoom/maxZoom", () => {
    const controls = {
      enableDamping: true,
      rotateSpeed: 1,
      zoomSpeed: 1,
      panSpeed: 1,
      screenSpacePanning: true,
      zoomToCursor: false,
      minZoom: 0.25,
      maxZoom: 40,
      mouseButtons: { LEFT: THREE.MOUSE.ROTATE as THREE.MOUSE | null, MIDDLE: THREE.MOUSE.PAN as THREE.MOUSE | null, RIGHT: THREE.MOUSE.ROTATE as THREE.MOUSE | null },
    };
    const main = {
      controls: {
        enableDamping: false,
        rotateSpeed: 0.8,
        zoomSpeed: 2.4,
        panSpeed: 1.75,
        screenSpacePanning: false,
        zoomToCursor: true,
        minZoom: 0.01,
        maxZoom: 100,
      },
      mouseScheme: "slicer" as const,
    } as unknown as Pick<ThreeState, "controls" | "mouseScheme">;

    syncSecondViewControlSettings(controls, main);

    expect(controls.enableDamping).toBe(false);
    expect(controls.rotateSpeed).toBe(0.8);
    expect(controls.zoomSpeed).toBe(2.4);
    expect(controls.panSpeed).toBe(1.75);
    expect(controls.screenSpacePanning).toBe(false);
    expect(controls.zoomToCursor).toBe(true);
    expect(controls.mouseButtons.MIDDLE).toBe(THREE.MOUSE.PAN);
    expect(controls.mouseButtons.RIGHT).toBe(THREE.MOUSE.PAN);
    // In-progress LEFT action and own orthographic zoom limits remain untouched.
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
    expect(controls.minZoom).toBe(0.25);
    expect(controls.maxZoom).toBe(40);

    // Switching back to layerling scheme and enabling damping updates immediately.
    main.controls.enableDamping = true;
    main.controls.zoomSpeed = 0.6;
    main.controls.panSpeed = 0.5;
    main.mouseScheme = "layerling";
    syncSecondViewControlSettings(controls, main);

    expect(controls.enableDamping).toBe(true);
    expect(controls.zoomSpeed).toBe(0.6);
    expect(controls.panSpeed).toBe(0.5);
    expect(controls.mouseButtons.RIGHT).toBe(THREE.MOUSE.ROTATE);
  });

  it("maps left-button actions according to the active mouse scheme", () => {
    const plainLeft = { button: 0, pointerType: "mouse", shiftKey: false, altKey: false, ctrlKey: false, metaKey: false };
    const shiftLeft = { ...plainLeft, shiftKey: true };
    const ctrlLeft = { ...plainLeft, ctrlKey: true };
    const touchLeft = { ...plainLeft, pointerType: "touch" };

    expect(secondViewLeftButtonAction("layerling", plainLeft, false)).toBeNull();
    expect(secondViewLeftButtonAction(undefined, plainLeft, false)).toBeNull();
    expect(secondViewLeftButtonAction("slicer", plainLeft, false)).toBe(THREE.MOUSE.ROTATE);
    expect(secondViewLeftButtonAction("slicer", shiftLeft, false)).toBeNull();
    expect(secondViewLeftButtonAction("slicer", touchLeft, false)).toBeNull();
    expect(secondViewLeftButtonAction("layerling", ctrlLeft, false)).toBe(THREE.MOUSE.ROTATE);
    expect(secondViewLeftButtonAction("slicer", ctrlLeft, false)).toBe(THREE.MOUSE.ROTATE);
    expect(secondViewLeftButtonAction("slicer", ctrlLeft, true)).toBe(THREE.MOUSE.PAN);
  });
});
