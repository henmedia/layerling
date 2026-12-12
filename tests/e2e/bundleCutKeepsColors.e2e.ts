import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection, exportColorOrder, groupedShape } from "@/lib/editorBooleans";
import { groupShowsPartColors } from "@/lib/groupColors";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  await kernel.runtime;
});

const RED = "#D41721";
const GREEN = "#16A34A";

function box(id: string, color: string, x: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...overrides } as unknown as WorkplaneShape;
}

describe("a two-colour bundle (a name tag) cut by a hole keeps its colours (Discussion #2604)", () => {
  it("magnet pocket or thread insert on a name tag: the result still shows red plate and green letters", async () => {
    const plate = box("plate", RED, 0, { width: 60, depth: 30, size: 60, height: 4 });
    const letters = box("letters", GREEN, 0, { width: 40, depth: 10, size: 40, height: 4, elevation: 4 });
    const tag = { ...groupedShape([plate, letters])!, groupOperation: "bundle", layeredText: true } as WorkplaneShape;
    const pocket = box("pocket", RED, 20, { hole: true, width: 6, depth: 6, size: 6, height: 2 });
    const built = await buildGroupedShapeFromSelection([tag, pocket], 250_000);
    expect(built.group).toBeTruthy();
    expect(groupShowsPartColors(built.group!)).toBe(true);
    expect(new Set(exportColorOrder([built.group!]))).toEqual(new Set([RED, GREEN]));
  });
});
