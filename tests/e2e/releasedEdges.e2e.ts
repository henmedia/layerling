import { beforeAll, expect, it, vi } from "vitest";
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { cadBrepTransformForShape } from "@/lib/cadBakeMetadata";
import { importLylProject } from "@/lib/lylProject";

/*
 * The edge numbers of bodies saved with v1.213.0. A rounding or bevel is saved with the numbers of its edges, so a body
 * whose edges were counted differently after an update would be rounded at other edges when a step is changed. The figures
 * hold every edge of the bodies with work on them, and of the sketches, as v1.213.0 itself listed them: number, whether
 * it can be picked, middle. The bodies are those of releasedDesigns.e2e.ts. Renew only for an intended change, with
 * RELEASED_DESIGNS_UPDATE=v1.213.0-edges.
 */
const DIR = join(__dirname, "..", "fixtures", "released-designs");
const FIGURES = join(DIR, "v1.213.0-edges.json");

function occtDir() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}
vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir()).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDir(), "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Answer = { type: string; requestId: number; message?: string; edges: { id: number; selectable: boolean; points: number[] }[] };
const answers: Answer[] = [];
const inside: { postMessage: (message: Answer) => void; onmessage: ((event: { data: unknown }) => void | Promise<void>) | null } = {
  postMessage: (message) => answers.push(message),
  onmessage: null,
};
beforeAll(async () => {
  (globalThis as unknown as { self: unknown }).self = inside;
  await import("@/workers/cadModifier.worker");
});

it("the edges of bodies saved with v1.213.0 keep their numbers", async () => {
  const { shapes } = await importLylProject(new Uint8Array(fs.readFileSync(join(DIR, "v1.213.0.lyl"))));
  const now: Record<string, string[]> = {};
  let requestId = 0;
  for (const shape of shapes) {
    if (!shape.cadBrep || !shape.cadBrepFrame) continue;
    requestId += 1;
    await inside.onmessage!({ data: { type: "prepare", requestId, parts: [{ brep: shape.cadBrep, brepTransform: cadBrepTransformForShape(shape), hole: false }], sharpAngle: 25, suppressTreatmentDetailEdges: Boolean(shape.edgeTreatments?.length) } });
    const answer = answers.find((entry) => entry.requestId === requestId)!;
    expect(answer.type, `${shape.id}: ${answer.message}`).toBe("ready");
    now[shape.id] = answer.edges.map(({ id, selectable, points }) => {
      const last = points.length - 3;
      return `${id} ${selectable ? "" : "- "}${[0, 1, 2].map((i) => Number(((points[i] + points[last + i]) / 2).toFixed(2)) + 0).join(",")}`;
    });
  }
  if (process.env.RELEASED_DESIGNS_UPDATE === "v1.213.0-edges") {
    fs.writeFileSync(FIGURES, JSON.stringify(now));
    return;
  }
  const was: Record<string, string[]> = JSON.parse(fs.readFileSync(FIGURES, "utf8"));
  expect(Object.keys(now)).toEqual(Object.keys(was));
  const found = Object.keys(was).flatMap((id) => was[id].join("; ") === now[id].join("; ") ? [] : [`${id}: ${was[id].join("; ")} -> ${now[id].join("; ")}`]);
  expect(found, found.join("\n")).toEqual([]);
}, 240_000);
