import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EXACT_OFFER_CHECK_MS, exactOfferFits } from "@/lib/exactOfferCheck";
import { MY_SHAPE_THUMBNAIL_SIZE, renderMyShapeThumbnail } from "@/lib/myShapeThumbnail";
import { ownerCoveringTriangle } from "@/lib/partColorCover";
import {
  backupDesignAlreadyThere,
  backupDifference,
  backupEntryNames,
  backupEntryPaths,
  backupFileName,
  backupFolderPaths,
  backupNamePrefix,
  backupRefillsDesign,
  backupThumbnailPath,
  CUSTOM_SHAPES_BACKUP_FOLDER,
  DESIGN_FOLDERS_BACKUP_ROOT,
  designPlace,
  designsWithoutStoredContent,
  inCustomShapesFolder,
  isBackupFileName,
  safeSegment,
} from "@/lib/projectBackupNames";
import { SHELL_INSERT_SPACING, shellInsertLaid } from "@/lib/shellInsertShapes";
import {
  listSystemFonts,
  SystemFontsDeniedError,
  systemFontsNeedHttps,
  systemFontsSupported,
  type SystemFont,
} from "@/lib/systemFonts";
import type { WorkplaneShape } from "@/types/layerling";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("audit gp22-05: projectBackupNames", () => {
  it("builds safe unique backup file, entry, folder, and thumbnail paths", () => {
    expect(backupThumbnailPath("Bracket.lyl")).toBe("Bracket.png");
    expect(backupThumbnailPath("Folders/Shop/Bracket.SKF")).toBe("Folders/Shop/Bracket.png");
    expect(inCustomShapesFolder(`${CUSTOM_SHAPES_BACKUP_FOLDER}/a.lyl`)).toBe(true);
    expect(inCustomShapesFolder(`${DESIGN_FOLDERS_BACKUP_ROOT}/${CUSTOM_SHAPES_BACKUP_FOLDER}/a.lyl`)).toBe(false);

    expect(backupFileName(new Date(2026, 11, 20, 9, 5), "layerling-backup")).toBe("layerling-backup 2026-12-20 09-05-00.zip");
    expect(backupNamePrefix("  My:Folder/Name? ")).toBe("layerling-My-Folder-Name");
    expect(backupNamePrefix("...")).toBe("layerling-backup");

    expect(backupEntryNames(["Box", "box", "Box (2)", "   ", "..hidden"])).toEqual([
      "Box.lyl",
      "box (2).lyl",
      "Box (2) (2).lyl",
      "design.lyl",
      "hidden.lyl",
    ]);
    expect(safeSegment("a/b:c", "fallback")).toBe("a-b-c");
    expect(safeSegment("...", "fallback")).toBe("fallback");

    expect(
      backupEntryPaths([
        { name: "Bracket", folder: [] },
        { name: "Bracket", folder: ["Shop", "Jigs"] },
        { name: "bracket", folder: ["Shop", "Jigs"] },
      ]),
    ).toEqual([
      "Bracket.lyl",
      "Folders/Shop/Jigs/Bracket.lyl",
      "Folders/Shop/Jigs/bracket (2).lyl",
    ]);
    expect(backupFolderPaths([["Shop", "Empty"]])).toEqual(["Folders/Shop/Empty/"]);
    expect(designPlace("Folders/Shop/Jigs/Bracket.lyl")).toEqual({ name: "Bracket.lyl", folder: ["Shop", "Jigs"] });
    expect(designPlace("Bracket.lyl")).toEqual({ name: "Bracket.lyl", folder: [] });
    expect(isBackupFileName("backup.ZIP")).toBe(true);
    expect(isBackupFileName("design.lyl")).toBe(false);
  });

  it("checks duplicates, refills, differences, and missing stored designs", () => {
    expect(backupDesignAlreadyThere([{ name: "A", createdAt: 100 }], { name: "A", createdAt: 100 })).toBe(true);
    expect(backupDesignAlreadyThere([{ name: "A", createdAt: 100 }], { name: "A", createdAt: 101 })).toBe(false);

    expect(backupRefillsDesign(null, 2)).toBe(true);
    expect(backupRefillsDesign("unreadable", 1)).toBe(true);
    expect(backupRefillsDesign({ shapes: [] }, 1)).toBe(true);
    expect(backupRefillsDesign({ shapes: [{}] }, 1)).toBe(false);
    expect(backupRefillsDesign(null, 0)).toBe(false);

    expect(backupDifference({ content: "x", revision: 10 }, { content: "x", modifiedAt: 20 })).toBe("same");
    expect(backupDifference({ content: "x", revision: 10 }, { content: "y", modifiedAt: 20 })).toBe("newerInBackup");
    expect(backupDifference({ content: "x", revision: 20 }, { content: "y", modifiedAt: 20 })).toBe("newerHere");

    expect(
      designsWithoutStoredContent(
        [
          { id: "a", shapes: 2 },
          { id: "b", shapes: 0 },
          { id: "c", shapes: 3 },
        ],
        ["a"],
      ),
    ).toEqual([{ id: "c", shapes: 3 }]);
  });
});

describe("audit gp22-05: shellInsertShapes", () => {
  it("lays an insert centered in front of its box on the box floor", () => {
    const insert = {
      id: "ins-1",
      kind: "box",
      name: "Insert",
      color: "#aaa",
      x: 5,
      z: 5,
      elevation: 4,
      size: 20,
      width: 20,
      depth: 12,
      height: 10,
      rotation: 0,
    } as WorkplaneShape;
    const laid = shellInsertLaid(insert, { minX: 10, maxX: 50, minY: 2, maxZ: 30 });
    expect(laid.x).toBe(30);
    expect(laid.z).toBe(30 + SHELL_INSERT_SPACING + 6);
    expect(laid.elevation).toBe(2);
  });
});

describe("audit gp22-05: partColorCover", () => {
  it("picks the candidate covering more of a triangle and breaks ties via order", () => {
    const makeCandidate = (id: string, x0: number, x1: number) => {
      const geom = new THREE.BoxGeometry(x1 - x0, 10, 10);
      geom.translate((x0 + x1) / 2, 0, 0);
      const probe = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      probe.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(probe);
      return { id, probe, box };
    };
    const wide = makeCandidate("wide", 0, 10);
    const narrow = makeCandidate("narrow", 0, 4);
    const tie = makeCandidate("tie", 0, 10);
    const raycaster = new THREE.Raycaster();
    // Top face triangle spanning x in [0, 10], y = 5, z in [-5, 5], outward normal +Y.
    const a = new THREE.Vector3(0, 5, -5);
    const b = new THREE.Vector3(10, 5, -5);
    const c = new THREE.Vector3(10, 5, 5);
    const normal = new THREE.Vector3(0, 1, 0);

    const winner = ownerCoveringTriangle([narrow, wide], a, b, c, normal, 0.1, raycaster, () => 0);
    expect(winner.id).toBe("wide");

    const tieWinner = ownerCoveringTriangle(
      [wide, tie],
      a,
      b,
      c,
      normal,
      0.1,
      raycaster,
      (left, right) => (left.id === "tie" ? -1 : right.id === "tie" ? 1 : 0),
    );
    expect(tieWinner.id).toBe("tie");

    wide.probe.geometry.dispose();
    narrow.probe.geometry.dispose();
    tie.probe.geometry.dispose();
  });
});

describe("audit gp22-05: exactOfferCheck", () => {
  it("rejects empty and coarse meshes and accepts a finely subdivided box", () => {
    expect(EXACT_OFFER_CHECK_MS).toBe(5_000);
    expect(exactOfferFits([])).toBe(false);

    const coarse = new THREE.BoxGeometry(20, 20, 20, 1, 1, 1).toNonIndexed();
    expect(exactOfferFits(coarse.getAttribute("position").array)).toBe(false);
    coarse.dispose();

    const fine = new THREE.BoxGeometry(20, 20, 20, 6, 6, 6).toNonIndexed();
    expect(exactOfferFits(fine.getAttribute("position").array)).toBe(true);
    fine.dispose();
  });
});

describe("audit gp22-05: myShapeThumbnail", () => {
  it("returns empty string without document", () => {
    expect(MY_SHAPE_THUMBNAIL_SIZE).toBe(160);
    expect(renderMyShapeThumbnail([])).toBe("");
  });
});

describe("audit gp22-05: systemFonts", () => {
  it("detects support, http desktop Chrome/Edge requirement, deduplicates, sorts, and maps permission errors", async () => {
    vi.stubGlobal("window", { isSecureContext: false });
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Chrome/130.0.0.0" });
    expect(systemFontsSupported()).toBe(false);
    expect(systemFontsNeedHttps()).toBe(true);

    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Android Mobile Chrome/130.0.0.0" });
    expect(systemFontsNeedHttps()).toBe(false);

    const font = (fullName: string): SystemFont => ({
      family: fullName,
      fullName,
      style: "Regular",
      postscriptName: fullName,
      blob: async () => new Blob(),
    });
    vi.stubGlobal("window", {
      isSecureContext: true,
      queryLocalFonts: async () => [font("Roboto"), font("Arial"), font("Roboto")],
    });
    expect(systemFontsSupported()).toBe(true);
    expect(systemFontsNeedHttps()).toBe(false);
    expect((await listSystemFonts()).map((entry) => entry.fullName)).toEqual(["Arial", "Roboto"]);

    vi.stubGlobal("window", {
      isSecureContext: true,
      queryLocalFonts: async () => {
        throw new DOMException("denied", "NotAllowedError");
      },
    });
    await expect(listSystemFonts()).rejects.toBeInstanceOf(SystemFontsDeniedError);
  });
});

describe("audit gp22-05: persistentStorage", () => {
  it("asks once per visit on Chrome/Edge without touching localStorage, and remembers on Firefox", async () => {
    const persistChrome = vi.fn(async () => true);
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 Chrome/130.0.0.0",
      storage: { persisted: async () => false, persist: persistChrome },
    });
    const modChrome = await import("@/lib/persistentStorage");
    await modChrome.requestPersistentStorage();
    await modChrome.requestPersistentStorage();
    expect(persistChrome).toHaveBeenCalledTimes(1);

    vi.resetModules();
    const store = new Map<string, string>();
    const persistFirefox = vi.fn(async () => true);
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
    });
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 Firefox/132.0",
      storage: { persisted: async () => false, persist: persistFirefox },
    });
    const modFirefox = await import("@/lib/persistentStorage");
    await modFirefox.requestPersistentStorage();
    expect(persistFirefox).toHaveBeenCalledTimes(1);
    expect(store.get("layerling.persistentStorageAsked")).toBe("1");

    // On a subsequent visit, Firefox skips because localStorage already recorded the prompt.
    vi.resetModules();
    const persistFirefox2 = vi.fn(async () => true);
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 Firefox/132.0",
      storage: { persisted: async () => false, persist: persistFirefox2 },
    });
    const modFirefox2 = await import("@/lib/persistentStorage");
    await modFirefox2.requestPersistentStorage();
    expect(persistFirefox2).toHaveBeenCalledTimes(0);
  });
});
