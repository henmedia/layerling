import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { serverDesignParts } from "@/lib/serverDesignParts";
import { projectSceneFingerprint } from "@/lib/editorHistory";
import { normalizePlacementWorkplane } from "@/lib/placementWorkplane";
import { sceneShape } from "@/lib/shapeCatalog";

describe("Audit gp46-19: server-file save completeness", () => {
  it("tracks active uploads with serverParts.sending() separately from offline owed state", () => {
    const parts = serverDesignParts("gp46-19-srv-1");
    expect(parts.sending()).toBe(false);
    const done = parts.begin();
    expect(parts.sending()).toBe(true);
    done();
    expect(parts.sending()).toBe(false);
  });

  it("includes placementWorkplane in projectSceneFingerprint so workplane-only edits mark server saves dirty", () => {
    const box = sceneShape({ id: "b1", name: "b1", kind: "box", color: "#4488cc", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10 });
    const basePlane = normalizePlacementWorkplane(undefined, 0);
    const raisedPlane = normalizePlacementWorkplane({ origin: { x: 0, y: 15, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 } }, 15);
    expect(projectSceneFingerprint([box], [], basePlane)).not.toBe(projectSceneFingerprint([box], [], raisedPlane));
  });

  it("wires workplane, workspace settings, focused-field flush, and save-now/hide/pagehide into server autosave", () => {
    const editor = readFileSync(path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const effectStart = editor.indexOf("const fingerprint = projectSceneFingerprint(shapes, notes, placementWorkplane)");
    expect(effectStart).toBeGreaterThan(-1);
    const effectSlice = editor.slice(effectStart, effectStart + 1800);
    expect(effectSlice).toContain("workplaneSettingsFingerprint(workspaceSettings, snapGrid)");
    expect(effectSlice).toContain("placementWorkplane");
    expect(effectSlice).toContain("workspaceSettings");
    expect(effectSlice).toContain("snapGrid");

    const hideStart = editor.indexOf("const saveOnHidden = () => {");
    const hideEnd = editor.indexOf("window.addEventListener(\"layerling:save-now\"", hideStart);
    expect(hideStart).toBeGreaterThan(-1);
    const hideBlock = editor.slice(hideStart, hideEnd);
    expect(hideBlock).toContain("flushServerSaveNowRef.current();");

    const page = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const pendingStart = page.indexOf("const hasPendingSave = () => (");
    expect(pendingStart).toBeGreaterThan(-1);
    expect(page.slice(pendingStart, pendingStart + 400)).toContain(".sending()");
  });
});
