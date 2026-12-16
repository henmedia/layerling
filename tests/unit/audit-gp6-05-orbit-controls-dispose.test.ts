// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { describe, expect, it } from "vitest";
import { disposeOrbitControls } from "@/components/workplane/viewportScene";

describe("Audit gp6-05: OrbitControls disposal after React detaches canvas", () => {
  it("removes document capture keydown/keyup listeners even when domElement is already detached", () => {
    const added: Array<{ type: string; listener: EventListenerOrEventListenerObject; capture: boolean }> = [];
    const origAdd = document.addEventListener.bind(document);
    const origRem = document.removeEventListener.bind(document);
    const cap = (opts?: boolean | AddEventListenerOptions | EventListenerOptions) =>
      typeof opts === "boolean" ? opts : Boolean(opts && opts.capture);

    document.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, opts?: boolean | AddEventListenerOptions) => {
      if (type === "keydown" || type === "keyup") added.push({ type, listener, capture: cap(opts) });
      return origAdd(type, listener, opts);
    }) as typeof document.addEventListener;
    document.removeEventListener = ((type: string, listener: EventListenerOrEventListenerObject, opts?: boolean | EventListenerOptions) => {
      const c = cap(opts);
      const idx = added.findIndex((entry) => entry.type === type && entry.listener === listener && entry.capture === c);
      if (idx >= 0) added.splice(idx, 1);
      return origRem(type, listener, opts);
    }) as typeof document.removeEventListener;

    try {
      const host = document.createElement("div");
      const canvas = document.createElement("canvas");
      host.appendChild(canvas);
      document.body.appendChild(host);

      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
      const controls = new OrbitControls(camera, canvas);

      // Simulate Ctrl being pressed before unmount so _interceptControlUp is also attached.
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Control" }));
      expect(added.length).toBeGreaterThanOrEqual(2);

      // Simulate React unmount detaching the host subtree before useEffect cleanup runs.
      host.remove();
      expect(canvas.isConnected).toBe(false);

      disposeOrbitControls(controls);

      expect(added).toHaveLength(0);
    } finally {
      document.addEventListener = origAdd;
      document.removeEventListener = origRem;
    }
  });

  it("is used at every OrbitControls cleanup site", () => {
    const files = [
      "apps/web/src/components/WorkplaneViewport.tsx",
      "apps/web/src/components/workplane/SecondViewWindow.tsx",
      "apps/web/src/components/workplane/MeshSimplifyPanel.tsx",
      "apps/web/src/components/SketchRevolvePreview.tsx",
    ];
    for (const rel of files) {
      const text = readFileSync(resolve(process.cwd(), rel), "utf8");
      expect(text, rel).toContain("disposeOrbitControls(");
    }
  });
});
