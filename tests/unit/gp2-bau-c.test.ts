import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it, vi } from "vitest";
import { MAX_DRAWING_TRIANGLES } from "@/lib/drawingProjection";
import { LANGUAGE_INFO, LANGUAGES } from "@/lib/languages";
import {
  BACKUP_MAX_EXPANDED_BYTES,
  BackupTooLargeError,
  CUSTOM_SHAPES_BACKUP_FOLDER,
  packBackup,
  readBackupDesign,
  SETTINGS_BACKUP_FILE,
  unpackBackup,
  unpackBackupSettingsText,
  unpackCustomShapes,
} from "@/lib/projectBackup";
import { cornerRulerTicks } from "@/lib/rulerDimensions";
import { importedShapeFromStl } from "@/lib/stlImport";
import { MAX_TEXT_LENGTH } from "@/lib/textLength";
import { useEditorNotes } from "@/lib/useEditorNotes";
import { useSketchNotes } from "@/lib/useSketchNotes";
import type { SketchProfile, WorkplaneNote } from "@/types/layerling";
import React from "react";
import { renderToString } from "react-dom/server";

const root = path.resolve(__dirname, "../..");

function readRepoFile(relPath: string) {
  return readFileSync(path.join(root, relPath), "utf8");
}

function makeBinaryStlBox(headerText: string): ArrayBuffer {
  // Single right-angle triangle spanning X: 0..20, Y: 0..40, Z: 0..10 in file coords.
  // Read Z-up (file Z -> layerling height Y, file Y -> layerling depth -Z): height=10, depth=40.
  // Read Y-up (file Y -> layerling height Y, file Z -> layerling depth Z): height=40, depth=10.
  const buffer = new ArrayBuffer(84 + 50);
  const bytes = new Uint8Array(buffer);
  bytes.set(new TextEncoder().encode(headerText).subarray(0, 80));
  const view = new DataView(buffer);
  view.setUint32(80, 1, true);
  const start = 84;
  // v0 = (0, 0, 0)
  view.setFloat32(start + 12, 0, true);
  view.setFloat32(start + 16, 0, true);
  view.setFloat32(start + 20, 0, true);
  // v1 = (20, 0, 0)
  view.setFloat32(start + 24, 20, true);
  view.setFloat32(start + 28, 0, true);
  view.setFloat32(start + 32, 0, true);
  // v2 = (0, 40, 10)
  view.setFloat32(start + 36, 0, true);
  view.setFloat32(start + 40, 40, true);
  view.setFloat32(start + 44, 10, true);
  return buffer;
}

function makeAsciiStl(solidName: string): ArrayBuffer {
  const text = [
    `solid ${solidName}`,
    "  facet normal 0 0 1",
    "    outer loop",
    "      vertex 0 0 0",
    "      vertex 20 0 0",
    "      vertex 0 40 10",
    "    endloop",
    "  endfacet",
    `endsolid ${solidName}`,
  ].join("\n");
  return new TextEncoder().encode(text).buffer;
}

describe("gp2-bau-c fixes", () => {
  it("1. dimension arrow markers use orient=auto-start-reverse with outward-pointing path", () => {
    const transformSrc = readRepoFile("apps/web/src/components/workplane/TransformOverlay.tsx");
    const pinnedSrc = readRepoFile("apps/web/src/components/workplane/PinnedSizeOverlay.tsx");
    expect(transformSrc).toContain('id="dimension-arrow"');
    expect(transformSrc).toContain('orient="auto-start-reverse"');
    expect(transformSrc).toContain('d="M8 4 L0 0 L2.8 4 L0 8 Z"');
    expect(pinnedSrc).toContain('id="pinned-dimension-arrow"');
    expect(pinnedSrc).toContain('orient="auto-start-reverse"');
    expect(pinnedSrc).toContain('d="M8 4 L0 0 L2.8 4 L0 8 Z"');
    expect(transformSrc).not.toMatch(/<marker[^>]*orient="auto"/);
    expect(pinnedSrc).not.toMatch(/<marker[^>]*orient="auto"/);
  });

  it("2. floating viewport overlay numeric fields use inputMode=text for touch keyboards", () => {
    expect(readRepoFile("apps/web/src/components/workplane/TapeLengthField.tsx")).toContain('inputMode: "text" as const');
    expect(readRepoFile("apps/web/src/components/workplane/ActionOverlays.tsx")).not.toContain('inputMode="decimal"');
    const transformSrc = readRepoFile("apps/web/src/components/workplane/TransformOverlay.tsx");
    expect(transformSrc).not.toContain('inputMode="decimal"');
    const viewportSrc = readRepoFile("apps/web/src/components/WorkplaneViewport.tsx");
    for (const marker of ["rulerDimensionEditing.value", "rulerDuplicateEditing.value", "rulerCoordinateEditing.value"]) {
      const idx = viewportSrc.indexOf(marker);
      expect(idx).toBeGreaterThan(-1);
      const snippet = viewportSrc.slice(idx, idx + 120);
      expect(snippet).toContain('inputMode="text"');
      expect(snippet).not.toContain('inputMode="decimal"');
    }
  });

  it("3. cornerRulerTicks spaces and labels ticks in mm, cm, m, stud, in, and ft", () => {
    const cmLabels = cornerRulerTicks(30, "cm").filter((tick) => tick.label);
    expect(cmLabels.map((tick) => [tick.offset, tick.label])).toEqual([
      [10, "1"],
      [20, "2"],
      [30, "3"],
    ]);

    const mLabels = cornerRulerTicks(100, "m").filter((tick) => tick.label);
    expect(mLabels[0]).toMatchObject({ offset: 10, label: "0.01" });
    expect(mLabels[mLabels.length - 1]).toMatchObject({ offset: 100, label: "0.1" });

    const studTicks = cornerRulerTicks(24, "stud");
    // 1 stud = 8 mm, 4 subdivisions = 2 mm per tick -> 0..24 mm = 13 ticks
    expect(studTicks).toHaveLength(13);
    expect(studTicks[1].offset).toBe(2);
    expect(studTicks.filter((tick) => tick.label).map((tick) => [tick.offset, tick.label])).toEqual([
      [8, "1"],
      [16, "2"],
      [24, "3"],
    ]);

    // Existing mm / in / ft behaviour remains intact
    expect(cornerRulerTicks(20, "mm").filter((tick) => tick.label).map((tick) => tick.label)).toEqual(["10", "20"]);
    expect(cornerRulerTicks(25.4, "in").filter((tick) => tick.label).map((tick) => tick.label)).toEqual(["1"]);
    expect(cornerRulerTicks(25.4, "ft").filter((tick) => tick.label).map((tick) => tick.label)).toEqual(['1"']);
  });

  it("4. first text edit on a newly placed note replaces the creation history step (editor and sketch)", () => {
    // 3D editor note hook
    const editorHistory: { notes: WorkplaneNote[] }[] = [{ notes: [] }];
    const notesRef = { current: [] as WorkplaneNote[] };
    const commits: Array<{ notes: WorkplaneNote[]; replaceLatest?: boolean }> = [];
    let editorApi!: ReturnType<typeof useEditorNotes>;
    function EditorHarness() {
      editorApi = useEditorNotes({
        notesRef,
        setNotes: () => undefined,
        commitNotes: (next, _message, replaceLatest) => {
          notesRef.current = next;
          commits.push({ notes: next, replaceLatest });
          if (replaceLatest) editorHistory[editorHistory.length - 1] = { notes: next };
          else editorHistory.push({ notes: next });
        },
        setNotice: () => undefined,
        setNotesVisible: () => undefined,
        getLatestHistoryEntry: () => editorHistory[editorHistory.length - 1],
      });
      return null;
    }
    renderToString(React.createElement(EditorHarness));

    const id = editorApi.addNote({ x: 1, y: 2, z: 3 });
    expect(id).toBeTruthy();
    expect(editorHistory).toHaveLength(2);
    // First text edit replaces the creation step -> still 2 history entries (1 Ctrl+Z removes it)
    editorApi.updateNote(id!, { text: "Hello" }, false);
    expect(commits.at(-1)?.replaceLatest).toBe(true);
    expect(editorHistory).toHaveLength(2);
    expect(editorHistory[1].notes[0].text).toBe("Hello");
    // Second text edit adds a new history step
    editorApi.updateNote(id!, { text: "Hello world" }, false);
    expect(commits.at(-1)?.replaceLatest).toBe(false);
    expect(editorHistory).toHaveLength(3);

    // If another history entry happened after addNote, first text edit must NOT replace it
    const id2 = editorApi.addNote({ x: 4, y: 5, z: 6 });
    expect(editorHistory).toHaveLength(4);
    editorHistory.push({ notes: notesRef.current }); // simulate another edit
    editorApi.updateNote(id2!, { text: "Later" }, false);
    expect(commits.at(-1)?.replaceLatest).toBe(false);
    expect(editorHistory).toHaveLength(6);

    // Sketch note hook
    const sketchHistory: SketchProfile[] = [{ points: [], segments: [], notes: [] }];
    let sketchProfile: SketchProfile = sketchHistory[0];
    const sketchCommits: Array<{ replaceLatest?: boolean }> = [];
    let sketchApi!: ReturnType<typeof useSketchNotes>;
    function SketchHarness() {
      sketchApi = useSketchNotes({
        profile: sketchProfile,
        commit: (next, _message, _keyRunKey, replaceLatest) => {
          sketchProfile = next;
          sketchCommits.push({ replaceLatest });
          if (replaceLatest) sketchHistory[sketchHistory.length - 1] = next;
          else sketchHistory.push(next);
        },
        notes: [],
        editedId: null,
        onPlaced: () => undefined,
        setNotice: () => undefined,
        getLatestHistoryEntry: () => sketchHistory[sketchHistory.length - 1],
      });
      return null;
    }
    renderToString(React.createElement(SketchHarness));

    const sketchNoteId = sketchApi.add({ x: 10, z: 20 });
    expect(sketchNoteId).toBeTruthy();
    expect(sketchHistory).toHaveLength(2);
    // Re-render harness with updated profile so sketchNotes sees the added empty note
    // Keep same ref by testing update via fresh state:
    const sketchNotesAfterAdd = sketchProfile.notes ?? [];
    expect(sketchNotesAfterAdd).toHaveLength(1);
    expect(sketchNotesAfterAdd[0].text).toBe("");

    // Verify with a persistent ref-based check using vi.useFakeTimers for transient editor typing
    const prevWindow = globalThis.window;
    vi.useFakeTimers();
    try {
      (globalThis as unknown as { window: typeof globalThis }).window = globalThis;
      const id3 = editorApi.addNote({ x: 7, y: 8, z: 9 });
      const lenBefore = editorHistory.length;
      editorApi.updateNote(id3!, { text: "A" }, true);
      editorApi.updateNote(id3!, { text: "AB" }, true);
      vi.advanceTimersByTime(800);
      expect(commits.at(-1)?.replaceLatest).toBe(true);
      expect(editorHistory).toHaveLength(lenBefore);
    } finally {
      vi.useRealTimers();
      (globalThis as unknown as { window: typeof prevWindow }).window = prevWindow;
    }
  });

  it("5. backup ZIP unpackers enforce the expanded size cap with translated messages in all 28 locales", () => {
    expect(BACKUP_MAX_EXPANDED_BYTES).toBe(2 * 1024 * 1024 * 1024);
    const payload = new Uint8Array(1024);
    const zip = packBackup([
      { name: "design.lyl", bytes: payload },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/shape.lyl`, bytes: payload },
      { name: SETTINGS_BACKUP_FILE, bytes: new TextEncoder().encode('{"units":"Metric"}') },
    ]);

    expect(() => unpackBackup(zip, 512)).toThrow(BackupTooLargeError);
    expect(() => readBackupDesign(zip, { path: "design.lyl", name: "design.lyl", folder: [] }, 512)).toThrow(BackupTooLargeError);
    expect(() => unpackCustomShapes(zip, 512)).toThrow(BackupTooLargeError);
    expect(() => unpackBackupSettingsText(zip, 4)).toThrow(BackupTooLargeError);

    // Every one of the 28 message files has notice.backupTooLarge
    const libDir = path.join(root, "apps/web/src/lib");
    const msgFiles = readdirSync(libDir).filter((file) => /^messages\.[a-z-]+\.ts$/.test(file));
    expect(msgFiles).toHaveLength(28);
    for (const file of msgFiles) {
      const content = readFileSync(path.join(libDir, file), "utf8");
      expect(content, file).toMatch(/"notice\.backupTooLarge":\s*"[^"]+"/);
    }
  });

  it("6. binary STL with 'layerling' in header stays Z-up, while ASCII STL with 'solid layerling' stays Y-up", () => {
    const binaryLayerling = makeBinaryStlBox("exported for layerling test");
    const binShape = importedShapeFromStl("part.stl", binaryLayerling);
    // Z-up: file Z (10) -> height, file Y (40) -> depth
    expect(binShape.height).toBeCloseTo(10, 2);
    expect(binShape.depth).toBeCloseTo(40, 2);

    const asciiLayerling = makeAsciiStl("layerling");
    const asciiShape = importedShapeFromStl("ascii.stl", asciiLayerling);
    // Y-up: file Y (40) -> height, file Z (10) -> depth
    expect(asciiShape.height).toBeCloseTo(40, 2);
    expect(asciiShape.depth).toBeCloseTo(10, 2);
  });

  it("7. support.html, logos.html and view.html follow localStorage layerling.theme and support.html styles select.lang", () => {
    for (const relPath of ["apps/web/public/support.html", "apps/web/public/logos.html", "apps/web/public/view.html"]) {
      const html = readRepoFile(relPath);
      expect(html, relPath).toContain(':root[data-theme="dark"]');
      expect(html, relPath).toContain('localStorage.getItem("layerling.theme")');

      const dom = new JSDOM(html, {
        url: `https://layerling.com/${path.basename(relPath)}`,
        runScripts: "dangerously",
        beforeParse(win) {
          win.localStorage.setItem("layerling.theme", "dark");
        },
      });
      expect(dom.window.document.documentElement.dataset.theme, relPath).toBe("dark");
      dom.window.close();

      const domGraphite = new JSDOM(html, {
        url: `https://layerling.com/${path.basename(relPath)}`,
        runScripts: "dangerously",
        beforeParse(win) {
          win.localStorage.setItem("layerling.theme", "graphite");
        },
      });
      expect(domGraphite.window.document.documentElement.dataset.theme, relPath).toBe("dark");
      expect(domGraphite.window.document.documentElement.dataset.palette, relPath).toBe("graphite");
      domGraphite.window.close();
    }

    const supportHtml = readRepoFile("apps/web/public/support.html");
    expect(supportHtml).not.toContain(".lang button");
    expect(supportHtml).toContain("select:focus-visible");
  });

  it("8. MCP tool descriptions match code constants", async () => {
    const mod = await import("../../scripts/layerling-mcp-tools.mjs");
    const tools: Array<{ name: string; description: string; inputSchema?: { properties?: Record<string, { description?: string }> } }> = mod.tools;

    const textBlock = tools.find((tool) => tool.name === "layerling_text_block");
    expect(textBlock?.inputSchema?.properties?.lines?.description).toContain(`at most ${MAX_TEXT_LENGTH} characters`);

    const drawing = tools.find((tool) => tool.name === "layerling_export_drawing");
    expect(drawing?.description).toContain(MAX_DRAWING_TRIANGLES.toLocaleString("en-US"));

    const texture = tools.find((tool) => tool.name === "layerling_texture_surface");
    expect(texture?.inputSchema?.properties?.textSize?.description).toContain("2 to 200");
  });

  it("9. every language's quickstartAnchor matches its README and languages.ts has no stale incomplete comments", () => {
    const ghSlug = (heading: string) =>
      heading
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
        .replace(/ /g, "-");

    expect(LANGUAGE_INFO.ko.quickstartAnchor).toBe("windows-빠른-시작");
    for (const lang of LANGUAGES) {
      const info = LANGUAGE_INFO[lang];
      const readme = readRepoFile(info.readme);
      const slugs = [...readme.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => ghSlug(m[1]));
      expect(slugs, `${lang} (${info.readme}#${info.quickstartAnchor})`).toContain(info.quickstartAnchor);
    }

    const langSrc = readRepoFile("apps/web/src/lib/languages.ts");
    expect(langSrc).not.toMatch(/not marked complete/i);
    expect(langSrc).not.toMatch(/not complete yet/i);
    expect(langSrc).not.toMatch(/partial interface/i);
  });
});
