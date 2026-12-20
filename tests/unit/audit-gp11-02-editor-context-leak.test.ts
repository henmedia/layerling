import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(
  resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

function callbackDeps(name: string): string {
  const start = editorSource.indexOf(`const ${name} = useCallback(`);
  expect(start, `${name} useCallback must exist`).toBeGreaterThan(-1);
  // Find the matching closing `}, [...]);` of this useCallback
  const slice = editorSource.slice(start);
  const match = slice.match(/\n  \}, \[([^\]]*)\]\);/);
  expect(match, `${name} dependency array must be found`).not.toBeNull();
  return match![1];
}

describe("Audit gp11-02: LayerlingEditor render context chain leak guards", () => {
  it("magnetPartner effect keeps the same state reference when already none", () => {
    const start = editorSource.indexOf("const magnetPartnerKey =");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, start + 600);
    expect(block).not.toContain('setMagnetPartner({ state: "none" })');
    expect(block).toContain('current.state === "none" ? current : { state: "none" }');
  });

  it("save/export/project callbacks do not depend on projectModifiedAt or unstable parent callbacks", () => {
    const unstable = [
      "projectModifiedAt",
      "onProjectNameChange",
      "onSaveSharedProject",
      "onSaveExportFile",
      "onCreateProjectFromState",
      "onSendToEmbedHost",
    ];
    for (const fn of [
      "runLylExport",
      "saveBugReport",
      "saveToServerNow",
      "createProjectFromHistoryState",
      "openNewDesignFromSelection",
      "createDesignFromSelection",
      "deliverExportFile",
    ]) {
      const deps = callbackDeps(fn);
      for (const prop of unstable) {
        expect(deps, `${fn} must not list ${prop} in useCallback deps`).not.toMatch(new RegExp(`\\b${prop}\\b`));
      }
    }
  });
});
