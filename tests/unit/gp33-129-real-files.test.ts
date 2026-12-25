import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { describe, it, expect } from "vitest";
import { setLanguage, t, translate } from "@/lib/i18n";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { LANGUAGES } from "@/lib/languages";
import { unreadableShapeFilesText } from "@/lib/unreadableShapeFiles";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/* A file that cannot be opened says why in the language of the interface: "Technical detail (English): .lyl package is missing its ZIP directory" helped nobody. */
describe("a .lyl file that cannot be opened", () => { it("says in German whether it is damaged, no layerling file or from a newer version", async () => {
  const box = { id: "b", name: "b", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as unknown as WorkplaneShape;
  const good = new Uint8Array(await exportLylProject({ projectName: "p", createdAt: 1, modifiedAt: 1, notes: [], history: [], historyIndex: 0, assets: [], placementElevation: 0, shapes: [box], snapGrid: DEFAULT_SNAP_GRID, workspace: DEFAULT_WORKPLANE_WORKSPACE } as never) as never);
  const change = (edit: (d: Record<string, unknown>) => void) => { const f = unzipSync(good); const d = JSON.parse(strFromU8(f["project.json"])); edit(d); f["project.json"] = strToU8(JSON.stringify(d)); return zipSync(f); };
  const files: Record<string, Uint8Array> = {
    cut: good.slice(0, good.length >> 1), empty: new Uint8Array(0), text: strToU8("solid x\nendsolid x"), json: strToU8('{"a":1}'), jsonNewer: strToU8('{"schema":"layerling-project","formatVersion":9}'),
    badJson: strToU8("{oops"), png: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 1, 2, 3]), otherZip: zipSync({ "a.txt": strToU8("hi") }), damagedJson: (() => { const f = unzipSync(good); f["project.json"] = strToU8("{"); return zipSync(f); })(),
    flipped: (() => { const b = good.slice(); for (let i = 60; i < 90; i++) b[i] ^= 255; return b; })(),
    newer: change((d) => { d.formatVersion = 9; d.createdWithVersion = "99.0.0"; }), newerNoVersion: change((d) => { d.formatVersion = 9; delete d.createdWithVersion; }), reader: change((d) => { d.minimumReaderVersion = 9; delete d.createdWithVersion; }), foreign: change((d) => { d.schema = "zzz"; }),
  };
  await setLanguage("de", false);
  const DAMAGED = "Die Datei ist beschädigt oder unvollständig", FOREIGN = "Das ist keine layerling-Datei", NEWER = "Die Datei wurde mit einer neueren Version von layerling erstellt und lässt sich hier nicht öffnen";
  const said: Record<string, string> = {};
  for (const [name, bytes] of Object.entries(files)) {
    const error = await importLylProject(bytes).then(() => undefined, (thrown: unknown) => thrown);
    said[name] = unreadableShapeFilesText([{ name: "x", error }]).slice(3, -1);
  }
  expect(said.newer).toMatch(/^Dieser Entwurf wurde mit layerling 99\.0\.0 gespeichert/);
  expect({ ...said, newer: "" }).toEqual({ cut: DAMAGED, empty: DAMAGED, badJson: DAMAGED, damagedJson: DAMAGED, flipped: DAMAGED, text: FOREIGN, json: FOREIGN, jsonNewer: FOREIGN, png: FOREIGN, otherZip: FOREIGN, foreign: FOREIGN, newer: "", newerNoVersion: NEWER, reader: NEWER });
  // The same for every language: no raw English left.
  for (const language of LANGUAGES) {
    if (language === "en") continue;
    await setLanguage(language, false);
    for (const key of ["error.lylDamaged", "error.lylForeign", "error.lylNewer"] as const) expect(t(key), `${language} ${key}`).not.toBe(translate("en", key));
  }
}, 30_000); });
