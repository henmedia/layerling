import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { serverDesignParts } from "@/lib/serverDesignParts";

describe("Audit gp46-19: server-file save completeness", () => {
  it("tracks active uploads with serverParts.sending() separately from offline owed state", () => {
    const parts = serverDesignParts("gp46-19-srv-1");
    expect(parts.sending()).toBe(false);
    const done = parts.begin();
    expect(parts.sending()).toBe(true);
    done();
    expect(parts.sending()).toBe(false);
  });

  it("wires focused-field flush, and save-now/hide/pagehide into server autosave", () => {
    const editor = readFileSync(path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const effectStart = editor.indexOf("const fingerprint = projectSceneFingerprint(shapes, notes)");
    expect(effectStart).toBeGreaterThan(-1);
    const effectSlice = editor.slice(effectStart, effectStart + 1800);
    // A workplane or settings that come in after a design is opened must not send one nobody touched.
    expect(effectSlice).not.toMatch(/workspaceSettings|placementWorkplane/);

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
