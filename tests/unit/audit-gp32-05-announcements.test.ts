// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { createRoot } from "react-dom/client";
import { act, createElement } from "react";
import { activeAnnouncements, announcementInlines, bundledAnnouncementList } from "@/lib/announcements";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { importLylProject } from "@/lib/lylProject";
import { thinPlateFromBelow } from "@/components/workplane/renderFrame";
import { buildSettingsFile, parseSettingsFile } from "@/lib/settingsFile";
import { DEFAULT_WORKPLANE_WORKSPACE, workspaceWithSavedDefault } from "@/lib/workplaneSettings";

describe("Audit gp32-05: announcements and workplane from below", () => {
  it("drops has-side-image when a side announcement picture fails to load, and retries on card switch", () => {
    const list = bundledAnnouncementList();
    const xmas = list.find((a) => a.id === "christmas-2026")!;
    const newYear = list.find((a) => a.id === "newyear-2027")!;
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      act(() => {
        root.render(createElement(AnnouncementCard, { announcement: xmas, onClose: () => {} }));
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
        root.render(createElement(AnnouncementCard, { announcement: newYear, onClose: () => {} }));
      });
      expect(host.querySelector("img")?.getAttribute("src")).toBe(newYear.image!.src);
      expect(host.querySelector(".announcement-body")?.classList.contains("has-side-image")).toBe(true);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("opens christmas-2026.lyl and newyear-2027.lyl cleanly and hands off on Dec 30", async () => {
    for (const file of ["christmas-2026.lyl", "newyear-2027.lyl"]) {
      const bytes = readFileSync(join(process.cwd(), "apps/web/public/assets/announcements", file));
      const restored = await importLylProject(new Uint8Array(bytes));
      expect(restored.shapes.length).toBeGreaterThan(0);
    }
    const list = bundledAnnouncementList();
    const before = activeAnnouncements(list, Date.parse("2026-12-29T23:59:59+01:00"));
    const at = activeAnnouncements(list, Date.parse("2026-12-30T00:00:00+01:00"));
    expect(before.map((a) => a.id)).toEqual(["christmas-2026"]);
    expect(before[0].dismissible).toBe(false);
    expect(at.map((a) => a.id)).toEqual(["newyear-2027"]);
    expect(at[0].dismissible).toBe(false);

    for (const bad of ["[x](javascript:alert(1))", "[x](data:text/html,hi)", "[x](http://x.example)", "[x](/assets/announcements/../secret)"]) {
      expect(announcementInlines(bad).every((part) => part.kind === "text")).toBe(true);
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
