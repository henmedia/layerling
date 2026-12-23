import { describe, expect, it } from "vitest";
import { backupEntryNames, backupEntryPaths, DESIGN_FOLDERS_BACKUP_ROOT, safeSegment } from "@/lib/projectBackupNames";

function referenceBackupEntryNames(projectNames: string[], fallback = "design") {
  const used = new Set<string>();
  return projectNames.map((projectName) => {
    const base = projectName
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^\.+/, "")
      .slice(0, 120) || fallback;
    let name = `${base}.lyl`;
    for (let number = 2; used.has(name.toLowerCase()); number += 1) name = `${base} (${number}).lyl`;
    used.add(name.toLowerCase());
    return name;
  });
}

function referenceBackupEntryPaths(designs: ReadonlyArray<{ name: string; folder: readonly string[] }>, fallback = "design", folderFallback = "folder") {
  const used = new Set<string>();
  return designs.map((design) => {
    const directory = design.folder.length ? `${[DESIGN_FOLDERS_BACKUP_ROOT, ...design.folder.map((part) => safeSegment(part, folderFallback, "folder"))].join("/")}/` : "";
    const base = safeSegment(design.name, fallback);
    let path = `${directory}${base}.lyl`;
    for (let number = 2; used.has(path.toLowerCase()); number += 1) path = `${directory}${base} (${number}).lyl`;
    used.add(path.toLowerCase());
    return path;
  });
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp22-07: projectBackupNames linear deduplication parity", () => {
  it("matches reference output across 10,000 randomized names with collisions, mixed case, pre-numbered suffixes, and folders", () => {
    const rand = mulberry32(20261220);
    const pool = [
      "Design", "design", "DESIGN", "Design (2)", "design (3)", "Design (4)",
      "Box/Lid", "Box:Lid", "  ...  ", "", "Σ", "σ", "Folder/Sub", "Part (2) (2)",
    ];
    const folders: string[][] = [[], ["Work"], ["work"], ["Work", "2026"], ["Work  2026"], ["Work 2026"], ["..."]];

    let nameDiffs = 0;
    let pathDiffs = 0;
    // 200 lists x 50 items = 10,000 items compared
    for (let run = 0; run < 200; run += 1) {
      const names: string[] = [];
      const designs: Array<{ name: string; folder: string[] }> = [];
      for (let i = 0; i < 50; i += 1) {
        const name = pool[Math.floor(rand() * pool.length)];
        const folder = folders[Math.floor(rand() * folders.length)];
        names.push(name);
        designs.push({ name, folder });
      }
      const refNames = referenceBackupEntryNames(names);
      const gotNames = backupEntryNames(names);
      for (let i = 0; i < refNames.length; i += 1) {
        if (gotNames[i] !== refNames[i]) nameDiffs += 1;
      }
      const refPaths = referenceBackupEntryPaths(designs);
      const gotPaths = backupEntryPaths(designs);
      for (let i = 0; i < refPaths.length; i += 1) {
        if (gotPaths[i] !== refPaths[i]) pathDiffs += 1;
      }
    }
    expect(nameDiffs).toBe(0);
    expect(pathDiffs).toBe(0);

    // 3,000 identical names should stay unique and match expected numbering
    const many = backupEntryNames(Array.from({ length: 3000 }, () => "Untitled"));
    expect(many[0]).toBe("Untitled.lyl");
    expect(many[1]).toBe("Untitled (2).lyl");
    expect(many[2999]).toBe("Untitled (3000).lyl");
    expect(new Set(many.map((n) => n.toLowerCase())).size).toBe(3000);
  });
});
