import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { backupDesignAlreadyThere, backupDifference, backupRefillsDesign, backupEntryNames, backupEntryPaths, backupFileName, backupNamePrefix, manualBackupFileName, backupThumbnailPath, createBackupWriter, listBackupDesigns, packBackup, readBackupDesign, SETTINGS_BACKUP_FILE, unpackBackup, unpackBackupFolders, unpackBackupSettingsText, zipHoldsDesigns } from "@/lib/projectBackup";
import { fullBackupFolderName, fullBackupsToRemove, isFullBackupFolderName } from "@/lib/fileBackupRules";
import { buildSettingsFile, parseSettingsFile, readBrowserSettings, settingsFileText } from "@/lib/settingsFile";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

describe("backing up all designs", () => {
  it("names the backup after the day and the time, so two backups of one day do not replace each other (Discussion #1621)", () => {
    expect(manualBackupFileName(new Date(2026, 8, 28, 23, 59, 4))).toBe("layerling backup 2026-09-28 23-59-04 manual.zip");
    expect(manualBackupFileName(new Date(2026, 10, 11, 7, 5))).toBe("layerling backup 2026-11-11 07-05-00 manual.zip");
  });

  it("sorts beside the hourly backups by time and is never removed as one of them (Discussion #2992)", () => {
    const at = (hour: number, minute: number) => new Date(2026, 11, 23, hour, minute, 8);
    const names = [fullBackupFolderName(at(2, 8)), manualBackupFileName(at(0, 57)), fullBackupFolderName(at(10, 12)), fullBackupFolderName(at(11, 13)), manualBackupFileName(at(11, 33)), fullBackupFolderName(at(12, 14))];
    expect([...names].sort()).toEqual([names[1], names[0], names[2], names[3], names[4], names[5]]);
    expect(fullBackupsToRemove(names)).toEqual([names[0]]);
    // Nor is the backup of a design or folder called "backup".
    expect(isFullBackupFolderName(backupFileName(at(1, 0), backupNamePrefix("backup")))).toBe(false);
    expect(isFullBackupFolderName(manualBackupFileName(at(1, 0)))).toBe(false);
  });

  it("names the backup of a folder or of one chosen design after it, safe for every system (Discussion #1317)", () => {
    expect(backupFileName(new Date(2026, 10, 5), backupNamePrefix("Lantern"))).toBe("layerling-Lantern 2026-11-05 00-00-00.zip");
    expect(backupNamePrefix("My lantern: v2/final?")).toBe("layerling-My-lantern-v2-final");
    expect(backupNamePrefix("  ..hidden  ")).toBe("layerling-hidden");
    expect(backupNamePrefix(" /?* ")).toBe("layerling-backup");
    expect(backupNamePrefix("x".repeat(300))).toBe(`layerling-${"x".repeat(100)}`);
  });

  it("keeps both designs when different Unicode characters cross the ZIP name limit", () => {
    const prefix = "x".repeat(119);
    const names = backupEntryPaths([prefix + "😀", prefix + "𝄞"].map((name) => ({ name, folder: [] })));
    const restored = unpackBackup(packBackup(names.map((name, i) => ({ name, bytes: Uint8Array.of(i) }))));
    expect(restored.map(({ name, bytes }) => [name, bytes[0]])).toEqual([
      [prefix + ".lyl", 0],
      [prefix + " (2).lyl", 1],
    ]);
    expect(backupEntryNames(["x".repeat(118) + "😀"])).toEqual(["x".repeat(118) + "😀.lyl"]);
  });

  it("keeps whole characters at the backup download name limit", () => {
    expect(backupNamePrefix("x".repeat(99) + "😀")).toBe("layerling-" + "x".repeat(99));
    expect(backupNamePrefix("x".repeat(98) + "😀")).toBe("layerling-" + "x".repeat(98) + "😀");
  });

  it("gives every design a safe, unique file name", () => {
    expect(backupEntryNames(["Halter", "Halter", "halter", "a/b: c?", "  ", "..versteckt"], "Entwurf")).toEqual([
      "Halter.lyl",
      "Halter (2).lyl",
      "halter (3).lyl",
      "a-b- c-.lyl",
      "Entwurf.lyl",
      "versteckt.lyl",
    ]);
  });

  it("brings back exactly what was packed", () => {
    const entries = [
      { name: "Eins.lyl", bytes: new Uint8Array([1, 2, 3]) },
      { name: "Zwei.lyl", bytes: new Uint8Array([4, 5]) },
    ];
    const restored = unpackBackup(packBackup(entries));
    expect(restored.map((entry) => entry.name)).toEqual(["Eins.lyl", "Zwei.lyl"]);
    expect([...restored[0].bytes]).toEqual([1, 2, 3]);
    expect([...restored[1].bytes]).toEqual([4, 5]);
  });

  it("reads designs from folders and ignores other files", () => {
    const zip = zipSync({ "Ordner/Alt.skf": new Uint8Array([9]), "liesmich.txt": strToU8("hallo") });
    expect(unpackBackup(zip).map((entry) => entry.name)).toEqual(["Alt.skf"]);
  });
});

describe("restoring a backup twice (#407)", () => {
  const here = [{ name: "Halter", createdAt: 1000 }, { name: "Dose", createdAt: 2000 }];

  it("knows a design that is already there by name and creation time", () => {
    expect(backupDesignAlreadyThere(here, { name: "Halter", createdAt: 1000 })).toBe(true);
  });

  it("adds a design that has another creation time or another name", () => {
    expect(backupDesignAlreadyThere(here, { name: "Halter", createdAt: 1001 })).toBe(false);
    expect(backupDesignAlreadyThere(here, { name: "Halter 2", createdAt: 1000 })).toBe(false);
    expect(backupDesignAlreadyThere([], { name: "Halter", createdAt: 1000 })).toBe(false);
  });
});

describe("restoring into cards a crash left empty (forum, RalphD05)", () => {
  it("fills a card whose content is gone, empty or unreadable from the backup", () => {
    expect(backupRefillsDesign(null, 13)).toBe(true);
    expect(backupRefillsDesign({ shapes: [] }, 13)).toBe(true);
    expect(backupRefillsDesign("unreadable", 13)).toBe(true);
  });

  it("keeps a card that still has its shapes, and takes nothing from an empty design in the backup", () => {
    expect(backupRefillsDesign({ shapes: [{}] }, 13)).toBe(false);
    expect(backupRefillsDesign({ shapes: [] }, 0)).toBe(false);
    expect(backupRefillsDesign(null, 0)).toBe(false);
  });
});

describe("the card pictures in a backup", () => {
  it("lie next to their design under the same name", () => {
    expect(backupThumbnailPath("Halter.lyl")).toBe("Halter.png");
    expect(backupThumbnailPath("Folders/Werkstatt/Halter (2).lyl")).toBe("Folders/Werkstatt/Halter (2).png");
    expect(backupThumbnailPath("Alt.SKF")).toBe("Alt.png");
  });

  it("come back with their design, and a design without one comes back without", () => {
    const picture = new Uint8Array([137, 80, 78, 71]);
    const restored = unpackBackup(packBackup([
      { name: "Folders/Werkstatt/Halter.lyl", bytes: strToU8("a") },
      { name: "Folders/Werkstatt/Halter.png", bytes: picture },
      { name: "Ohne.lyl", bytes: strToU8("b") },
    ]));
    expect(restored.map((entry) => entry.name)).toEqual(["Halter.lyl", "Ohne.lyl"]);
    expect(restored[0].thumbnail).toEqual(picture);
    expect(restored[0].folder).toEqual(["Werkstatt"]);
    expect("thumbnail" in restored[1]).toBe(false);
  });
});

describe("a backup written entry by entry (#887)", () => {
  it("holds the same as packBackup: designs in folders, their pictures and an empty folder", async () => {
    const entries = [
      { name: "Eins.lyl", bytes: new Uint8Array([1, 2, 3]) },
      { name: "Folders/Werkstatt/Zwei.lyl", bytes: new Uint8Array(70_000).fill(7) },
      { name: "Folders/Werkstatt/Zwei.png", bytes: new Uint8Array([9, 9]) },
      { name: "Folders/Leer/", bytes: new Uint8Array() },
    ];
    const writer = createBackupWriter(new Date(2026, 9, 26));
    for (const entry of entries) writer.add(entry.name, entry.bytes);
    const blob = writer.finish();
    expect(blob.type).toBe("application/zip");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(unpackBackup(bytes).map((design) => [design.name, design.folder, design.bytes.length, design.thumbnail?.length])).toEqual(
      unpackBackup(packBackup(entries)).map((design) => [design.name, design.folder, design.bytes.length, design.thumbnail?.length]),
    );
    expect(unpackBackup(bytes).find((design) => design.name === "Zwei.lyl")!.bytes.every((value) => value === 7)).toBe(true);
    expect(unpackBackupFolders(bytes)).toEqual([["Leer"]]);
  });
});

describe("the settings in a backup of all designs (Discussion #1678)", () => {
  it("come back as the settings file they went in as, and are not taken for a design", () => {
    const file = buildSettingsFile({ ...DEFAULT_WORKPLANE_WORKSPACE, units: "in" }, "0.5 mm", readBrowserSettings(null), new Date(2026, 10, 12));
    const bytes = packBackup([
      { name: "Halter.lyl", bytes: strToU8("lyl") },
      { name: SETTINGS_BACKUP_FILE, bytes: strToU8(settingsFileText(file)) },
    ]);
    const parsed = parseSettingsFile(unpackBackupSettingsText(bytes)!);
    expect(parsed?.workspace.units).toBe("in");
    expect(parsed?.snap).toBe("0.5 mm");
    expect(unpackBackup(bytes).map((design) => design.name)).toEqual(["Halter.lyl"]);
    expect(zipHoldsDesigns(bytes)).toBe(true);
  });

  it("are missing from an older backup, and from a file that is no ZIP", () => {
    expect(unpackBackupSettingsText(packBackup([{ name: "Halter.lyl", bytes: strToU8("lyl") }]))).toBeNull();
    expect(unpackBackupSettingsText(strToU8("not a zip"))).toBeNull();
  });

  it("only count at the top of the ZIP, not a file of that name in a folder", () => {
    const bytes = packBackup([{ name: `Folders/Mine/${SETTINGS_BACKUP_FILE}`, bytes: strToU8("{}") }]);
    expect(unpackBackupSettingsText(bytes)).toBeNull();
  });
});

describe("a backup read one design at a time", () => {
  const picture = new Uint8Array([137, 80, 78, 71]);
  const zip = packBackup([
    { name: "Folders/Werkstatt/Halter.lyl", bytes: strToU8("a") },
    { name: "Folders/Werkstatt/Halter.png", bytes: picture },
    { name: "Ohne.lyl", bytes: strToU8("b") },
    { name: "Custom shapes/Form.lyl", bytes: strToU8("c") },
    { name: "liesmich.txt", bytes: strToU8("hallo") },
  ]);

  it("lists the same designs in the same order as unpacking all of them, and reads each the same", () => {
    const listed = listBackupDesigns(zip);
    expect(listed).toEqual([
      { path: "Folders/Werkstatt/Halter.lyl", name: "Halter.lyl", folder: ["Werkstatt"] },
      { path: "Ohne.lyl", name: "Ohne.lyl", folder: [] },
    ]);
    expect(listed.map((entry) => readBackupDesign(zip, entry))).toEqual(unpackBackup(zip));
    expect("thumbnail" in readBackupDesign(zip, listed[1])).toBe(false);
  });

  it("fails for a ZIP that is none, as unpacking all of it does", () => {
    expect(() => listBackupDesigns(strToU8("kein zip"))).toThrow();
  });
});

describe("a design that is already here, held against its copy in a backup", () => {
  // What the two hold decides; restoring a backup sets new times on a design that nobody changed.
  it("is the same when it holds the same, whatever the times say", () => {
    expect(backupDifference({ content: "a", revision: 100 }, { content: "a", modifiedAt: 500 })).toBe("same");
    expect(backupDifference({ content: "a", revision: 500 }, { content: "a", modifiedAt: 100 })).toBe("same");
  });

  it("is asked about when it differs and the backup was changed later, and left alone when it was changed here later", () => {
    expect(backupDifference({ content: "a", revision: 100 }, { content: "b", modifiedAt: 500 })).toBe("newerInBackup");
    expect(backupDifference({ content: "a", revision: 500 }, { content: "b", modifiedAt: 100 })).toBe("newerHere");
    expect(backupDifference({ content: "a", revision: 500 }, { content: "b", modifiedAt: 500 })).toBe("newerHere");
  });
});
