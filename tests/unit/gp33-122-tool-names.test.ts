import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { energyChainShape, regeneratedEnergyChainShape } from "@/lib/editorEnergyChain";
import { foldingHandleShape, regeneratedFoldingHandleShape } from "@/lib/editorFoldingHandle";
import { frenchCleatShape, regeneratedFrenchCleatShape } from "@/lib/editorFrenchCleat";
import { DEFAULT_ENERGY_CHAIN } from "@/lib/energyChain";
import { FOLDING_HANDLE_DEFAULTS } from "@/lib/foldingHandle";
import { FRENCH_CLEAT_DEFAULTS } from "@/lib/frenchCleat";
import { getLanguage, setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { displayShapeName, displayShapeNameIn, hasOwnShapeName, typedNamePatch } from "@/lib/shapeCatalog";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { describeHistoryStep } from "@/lib/historyStepDescription";
import { historyStepText, historyStepTextIn } from "@/lib/historyStepText";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The names of an energy chain, a French cleat and a folding handle (point E1 of 25.12.2026): they were stored in the
 * language of the interface, so they did not switch with it, and MCP read "Klappgriff" where it was told "Folding handle".
 */

const chain = { ...DEFAULT_ENERGY_CHAIN, size: "10x15" as const, links: 4, ends: true, windows: true };
const before = getLanguage();

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<typeof import("@/lib/editorMeshCore")>()), getManifoldRuntime: async () => manifold.runtime }));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
});
afterEach(async () => {
  await setLanguage(before, false);
});

describe("the names of an energy chain, a French cleat and a folding handle", () => {
  it("are stored in English and shown in the language of the interface, and switch with it", async () => {
    await setLanguage("de", false);
    const made: Array<[WorkplaneShape, string, string, string]> = [
      [foldingHandleShape(FOLDING_HANDLE_DEFAULTS), "Folding handle", "Klappgriff", "Poignée rabattable"],
      [await frenchCleatShape(FRENCH_CLEAT_DEFAULTS), "French cleat", "French Cleat", "French cleat"],
      [await energyChainShape(chain), "Energy chain 10 × 15", "Energiekette 10 × 15", "Chaîne porte-câbles 10 × 15"],
    ];
    for (const [shape, stored, german] of made) {
      expect(shape.name).toBe(stored);
      expect(displayShapeName(shape)).toBe(german);
      expect(hasOwnShapeName(shape), stored).toBe(false);
      expect(displayShapeNameIn("en", shape)).toBe(stored);
    }
    await setLanguage("fr", false);
    for (const [shape, , , french] of made) expect(displayShapeName(shape)).toBe(french);
  });

  it("name the pieces of a chain in the language too, and only them", async () => {
    await setLanguage("de", false);
    const pieces = (await energyChainShape(chain)).groupedShapes!;
    const names = pieces.map((piece) => piece.name);
    expect(names).toEqual(expect.arrayContaining(["Link 1", "Link 4", "Pin end piece", "Hole end piece", "Door 1", "Door 2"]));
    expect(pieces.map(displayShapeName)).toEqual(expect.arrayContaining(["Glied 1", "Glied 4", "Bolzen-Endstück", "Loch-Endstück", "Tür 1", "Tür 2"]));
    expect(pieces.some(hasOwnShapeName)).toBe(false);
    // "Door 1" on a cupboard is somebody's own name, in every language.
    const door = { name: "Door 1", kind: "box" as const };
    expect(displayShapeName(door)).toBe("Door 1");
    expect(hasOwnShapeName(door)).toBe(true);
    // And one typed on a chain's piece stays as it was typed.
    const typed = { ...pieces[0], ...typedNamePatch(pieces[0], "Door 7") };
    expect(displayShapeName(typed)).toBe("Door 7");
    expect(hasOwnShapeName(typed)).toBe(true);
  });

  it("say in the history what was done to a piece in the language as well", async () => {
    await setLanguage("de", false);
    const [link] = (await energyChainShape(chain)).groupedShapes!;
    const step = describeHistoryStep(editorHistoryEntry([link], [], []), editorHistoryEntry([{ ...link, x: link.x + 12 }], [], []));
    expect(historyStepText(step, 2)).toContain("Glied 1");
    expect(historyStepTextIn("en", step)).toContain("Link 1");
  });

  it("follow a new size, also a name an earlier version stored in the language, and leave a typed one", async () => {
    await setLanguage("de", false);
    const old = (shape: WorkplaneShape, name: string, more: Partial<WorkplaneShape> = {}) => ({ ...shape, name, ...more });
    const handle = foldingHandleShape(FOLDING_HANDLE_DEFAULTS);
    const cleat = await frenchCleatShape(FRENCH_CLEAT_DEFAULTS);
    const long = await energyChainShape(chain);
    const larger = { ...chain, size: "15x20" as const };
    for (const name of ["Folding handle", "Klappgriff"]) expect(displayShapeName(regeneratedFoldingHandleShape(old(handle, name), FOLDING_HANDLE_DEFAULTS))).toBe("Klappgriff");
    for (const name of ["French cleat", "French Cleat"]) expect((await regeneratedFrenchCleatShape(old(cleat, name), FRENCH_CLEAT_DEFAULTS)).name).toBe("French cleat");
    for (const name of ["Energy chain 10 × 15", "Energiekette 10 × 15"]) {
      const next = await regeneratedEnergyChainShape(old(long, name), larger);
      expect(next.name).toBe("Energy chain 15 × 20");
      expect(displayShapeName(next)).toBe("Energiekette 15 × 20");
    }
    // Typed by hand, as another name or as the very word the editor would use.
    expect(regeneratedFoldingHandleShape(old(handle, "Griff links"), FOLDING_HANDLE_DEFAULTS).name).toBe("Griff links");
    const word = regeneratedFoldingHandleShape(old(handle, "Folding handle", { nameTyped: true }), FOLDING_HANDLE_DEFAULTS);
    expect([word.name, word.nameTyped, displayShapeName(word)]).toEqual(["Folding handle", true, "Folding handle"]);
    // A chain made and then resized in another language no longer keeps the first one's words.
    await setLanguage("fr", false);
    expect(displayShapeName(await regeneratedEnergyChainShape(long, larger))).toBe("Chaîne porte-câbles 15 × 20");
  });

  it("leave a name an earlier version stored in the language as it is when the design is only opened", async () => {
    await setLanguage("en", false);
    const saved = { ...foldingHandleShape(FOLDING_HANDLE_DEFAULTS), name: "Klappgriff" };
    expect(displayShapeName(saved)).toBe("Klappgriff");
    expect(hasOwnShapeName(saved)).toBe(true);
  });
});
