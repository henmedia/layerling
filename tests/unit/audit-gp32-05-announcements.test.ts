// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createRoot } from "react-dom/client";
import { act, createElement } from "react";
import type { Announcement } from "@/lib/announcements";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { thinPlateFromBelow } from "@/components/workplane/renderFrame";
import { buildSettingsFile, parseSettingsFile } from "@/lib/settingsFile";
import { DEFAULT_WORKPLANE_WORKSPACE, workspaceWithSavedDefault } from "@/lib/workplaneSettings";

describe("Audit gp32-05: announcements and workplane from below", () => {
  it("drops has-side-image when a side announcement picture fails to load, and retries on card switch", () => {
    // Made up here: the real announcements come and go with their dates.
    const card = (id: string): Announcement => ({ id, from: "2026-01-01T00:00:00Z", until: "2026-02-01T00:00:00Z", title: { en: id }, text: { en: "Text" }, image: { src: `/assets/announcements/${id}.webp`, width: 400, height: 300, layout: "side" } });
    const first = card("first");
    const second = card("second");
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      act(() => {
        root.render(createElement(AnnouncementCard, { announcement: first, dismissible: true, onClose: () => {} }));
      });
      expect(host.querySelector(".announcement-body")?.classList.contains("has-side-image")).toBe(true);
      const img = host.querySelector("img")!;
      expect(img).not.toBeNull();

      act(() => {
        img.dispatchEvent(new Event("error", { bubbles: false }));
      });
      expect(host.querySelector("img")).toBeNull();
      expect(host.querySelector(".announcement-body")?.classList.contains("has-side-image")).toBe(false);

      // Switching to another announcement with a different image restores the side-image layout.
      act(() => {
        root.render(createElement(AnnouncementCard, { announcement: second, dismissible: true, onClose: () => {} }));
      });
      expect(host.querySelector("img")?.getAttribute("src")).toBe(second.image!.src);
      expect(host.querySelector(".announcement-body")?.classList.contains("has-side-image")).toBe(true);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("thins a tilted reference workplane from below in orthographic view and preserves surfaceOpacityBelow in settings export/import", () => {
    const group = new THREE.Group();
    group.rotation.x = Math.PI / 2;
    const surface = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 10),
      new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.17 }),
    );
    surface.name = "WorkplaneBaseReference";
    surface.rotation.x = -Math.PI / 2;
    group.add(surface);
    group.updateMatrixWorld(true);
    thinPlateFromBelow(surface, 40);

    const camBehind = new THREE.OrthographicCamera();
    camBehind.position.set(0, 0, -20);
    camBehind.lookAt(0, 0, 0);
    camBehind.updateMatrixWorld(true);

    surface.onBeforeRender(null as never, null as never, camBehind, null as never, null as never, null as never);
    expect(surface.material.opacity).toBeCloseTo(0.17 * 0.4);
    expect(surface.material.depthWrite).toBe(false);
    surface.onAfterRender(null as never, null as never, camBehind, null as never, null as never, null as never);
    expect(surface.material.opacity).toBeCloseTo(0.17);
    expect(surface.material.depthWrite).toBe(true);

    const file = buildSettingsFile({ ...DEFAULT_WORKPLANE_WORKSPACE, surfaceOpacityBelow: 35 }, "1.0 mm", {}, new Date("2026-12-22T12:00:00Z"));
    const parsed = parseSettingsFile(JSON.stringify(file));
    expect(parsed?.workspace.surfaceOpacityBelow).toBe(35);
    expect(workspaceWithSavedDefault(DEFAULT_WORKPLANE_WORKSPACE, parsed!.workspace).surfaceOpacityBelow).toBe(35);
  });
});
