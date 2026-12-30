// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hasLooseBricks } from "@/lib/editorBrickRuin";
import { restoreGroupedChildren, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { importLylProject } from "@/lib/lylProject";
import { importedShapesFromObj } from "@/lib/objImport";
import { referenceImageShape } from "@/lib/referenceImage";
import { importedShapeFromStl } from "@/lib/stlImport";
import { loadTextFonts } from "@/lib/textFonts";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { isNonSolidShape, shapeHasExtrudeDeform, shapeHasTaper } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp40-04: seeded random session driver exercising interplay across real
 * LayerlingEditor commands with the real Manifold WASM kernel and checking the
 * document laws after steps and at session end (kept under 20 s).
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/lib/pictureIcon", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/pictureIcon")>();
  return {
    ...original,
    picturePixels: async () => {
      const width = 8;
      const height = 8;
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const top = y < height / 2;
          data[i] = top ? 220 : 30;
          data[i + 1] = top ? 40 : 120;
          data[i + 2] = top ? 40 : 220;
          data[i + 3] = 255;
        }
      }
      return { width, height, data };
    },
  };
});

let capturedViewportProps: Record<string, unknown> = {};
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: Record<string, unknown>) => {
    capturedViewportProps = props;
    return null;
  },
}));

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };
let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await loadTextFonts();
  await getManifoldRuntime();
  await import("@/components/LayerlingEditor");
}, 240_000);

beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({
    matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  capturedViewportProps = {};
  vi.unstubAllGlobals();
});

function makeRng(seed: number) {
  let state = seed >>> 0;
  return {
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min: number, max: number): number { return min + Math.floor(this.next() * (max - min + 1)); },
    pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)]; },
    bool(p = 0.5): boolean { return this.next() < p; },
    num(min: number, max: number, step = 1): number {
      const steps = Math.max(1, Math.round((max - min) / step));
      return Number((min + this.int(0, steps) * step).toFixed(3));
    },
  };
}

function meshVolume(mesh: { vertices: readonly [number, number, number][]; faces: readonly [number, number, number][] }) {
  let vol = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const a = mesh.vertices[ia], b = mesh.vertices[ib], c = mesh.vertices[ic];
    if (!a || !b || !c) continue;
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(vol);
}

function meshBounds(mesh: { vertices: readonly [number, number, number][] }) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return [minX, maxX, minY, maxY, minZ, maxZ];
}

function findNaN(val: unknown, pathStr = "root", seen = new Set<unknown>()): string | null {
  if (typeof val === "number") return Number.isFinite(val) ? null : `${pathStr}=${val}`;
  if (!val || typeof val !== "object" || seen.has(val)) return null;
  seen.add(val);
  if (ArrayBuffer.isView(val)) {
    const arr = val as unknown as ArrayLike<number>;
    for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) return `${pathStr}[${i}]=${arr[i]}`;
    return null;
  }
  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i++) { const bad = findNaN(val[i], `${pathStr}[${i}]`, seen); if (bad) return bad; }
    return null;
  }
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    const bad = findNaN(v, `${pathStr}.${k}`, seen);
    if (bad) return bad;
  }
  return null;
}

function checkIdsAndRefs(shapes: WorkplaneShape[], selectedIds: string[], openGroups: { groupId: string; partIds: string[] }[]): string | null {
  const topIds = new Set<string>();
  for (const s of shapes) {
    if (!s.id || typeof s.id !== "string") return "Missing shape id";
    if (topIds.has(s.id)) return `Duplicate top-level id: ${s.id}`;
    topIds.add(s.id);
    const checkTree = (node: WorkplaneShape, treeIds: Set<string>): string | null => {
      if (!node.groupedShapes) return null;
      for (const child of node.groupedShapes) {
        if (!child || !child.id || typeof child.kind !== "string") return `Broken group child in ${node.id}`;
        if (treeIds.has(child.id)) return `Duplicate child id ${child.id} inside ${node.id}`;
        treeIds.add(child.id);
        const sub = checkTree(child, treeIds);
        if (sub) return sub;
      }
      return null;
    };
    const err = checkTree(s, new Set([s.id]));
    if (err) return err;
  }
  for (const id of selectedIds) if (!topIds.has(id)) return `selectedId ${id} missing from scene`;
  for (const og of openGroups) {
    for (const pid of og.partIds) if (!topIds.has(pid)) return `openGroup ${og.groupId} partId ${pid} missing from scene`;
  }
  return null;
}

function shapeDigest(s: WorkplaneShape) {
  const m = isNonSolidShape(s) ? null : meshForShape(s);
  return {
    id: s.id, kind: s.kind, name: s.name, color: s.color,
    hole: Boolean(s.hole), hidden: Boolean(s.hidden), locked: Boolean(s.locked), shapeLocked: Boolean(s.shapeLocked),
    mirror: `${Boolean(s.mirrorX)}:${Boolean(s.mirrorY)}:${Boolean(s.mirrorZ)}`,
    childCount: s.groupedShapes?.length ?? 0,
    volume: m ? Number(meshVolume(m).toFixed(2)) : 0,
    bounds: m && m.vertices.length ? meshBounds(m).map((n) => Number(n.toFixed(2))) : [],
  };
}

function compareDigests(a: ReturnType<typeof shapeDigest>[], b: ReturnType<typeof shapeDigest>[], label: string): string | null {
  if (a.length !== b.length) return `${label}: count ${a.length} vs ${b.length}`;
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i];
    if (x.id !== y.id) return `${label}[${i}]: id ${x.id} vs ${y.id}`;
    if (x.name !== y.name) return `${label}[${x.id}]: name "${x.name}" vs "${y.name}"`;
    if (x.color !== y.color) return `${label}[${x.id}]: color ${x.color} vs ${y.color}`;
    if (x.hole !== y.hole) return `${label}[${x.id}]: hole ${x.hole} vs ${y.hole}`;
    if (x.hidden !== y.hidden) return `${label}[${x.id}]: hidden ${x.hidden} vs ${y.hidden}`;
    if (x.locked !== y.locked) return `${label}[${x.id}]: locked ${x.locked} vs ${y.locked}`;
    if (x.shapeLocked !== y.shapeLocked) return `${label}[${x.id}]: shapeLocked ${x.shapeLocked} vs ${y.shapeLocked}`;
    if (x.mirror !== y.mirror) return `${label}[${x.id}]: mirror ${x.mirror} vs ${y.mirror}`;
    if (x.childCount !== y.childCount) return `${label}[${x.id}]: childCount ${x.childCount} vs ${y.childCount}`;
    const volTol = Math.max(0.5, Math.max(x.volume, y.volume) * 0.005);
    if (Math.abs(x.volume - y.volume) > volTol) return `${label}[${x.id}]: vol ${x.volume} vs ${y.volume}`;
    for (let k = 0; k < Math.min(x.bounds.length, y.bounds.length); k++) {
      if (Math.abs(x.bounds[k] - y.bounds[k]) > 0.2) return `${label}[${x.id}]: bounds[${k}] ${x.bounds[k]} vs ${y.bounds[k]}`;
    }
  }
  return null;
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function manifoldVolOf(runtime: Awaited<ReturnType<typeof getManifoldRuntime>>, shapes: WorkplaneShape[]): number | null {
  const created: ReturnType<typeof runtime.Manifold.cube>[] = [];
  try {
    const solid = targetsToManifoldSolid(runtime, shapes, created);
    return solid ? solid.volume() : null;
  } finally {
    for (const m of created) { try { m.delete(); } catch {} }
  }
}

async function openEditor(bodies: WorkplaneShape[], extraProps: Record<string, unknown> = {}) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  const answers = new Map<string, (answer: Answer) => void>();
  let wake = () => {};
  vi.stubGlobal("fetch", async (_url: string, init?: { body?: string; signal?: AbortSignal }) => {
    const asked = init?.body ? JSON.parse(init.body) : {};
    while (asked.type === "poll" && !queue.length) {
      await new Promise<void>((resolve, reject) => {
        wake = resolve;
        init?.signal?.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")));
      });
    }
    if (asked.type === "result") answers.get(asked.result.commandId)?.(asked.result);
    return { ok: true, json: async () => (asked.type === "poll" ? { command: queue.shift() } : { ok: true }) };
  });
  const initial = bodies.map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-gp40-04-rand", projectName: "RandomSessions", projectRevision: 1, initialShapes: initial,
    initialHistory: [editorHistoryEntry(initial, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {}, ...extraProps,
  } as never)));
  let count = 0;
  const run = async (action: string, params: object = {}) => {
    let answer!: Answer;
    await act(async () => {
      const id = `c${count += 1}`;
      const answered = new Promise<Answer>((resolve) => answers.set(id, resolve));
      queue.push({ id, action, params });
      wake();
      answer = await answered;
    });
    return answer;
  };
  const close = async () => {
    await act(async () => root?.unmount());
    root = null;
    container?.remove();
    container = null;
    capturedViewportProps = {};
    vi.unstubAllGlobals();
  };
  const key = async (k: string, opts: { ctrlKey?: boolean } = {}) => {
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts })); });
  };
  const mirror = async (axis: "x" | "y" | "z") => {
    const fn = capturedViewportProps.onMirrorSelection as ((a: "x" | "y" | "z") => void) | undefined;
    if (!fn) throw new Error("onMirrorSelection not captured");
    await act(async () => { fn(axis); });
  };
  const getScene = async () => {
    const res = await run("get_scene", { includeRawShapes: true });
    if (!res.ok || !res.data) throw new Error(`get_scene failed: ${res.error}`);
    return res.data as {
      rawShapes: WorkplaneShape[];
      selectedIds: string[];
      openGroups?: { groupId: string; name: string; partIds: string[] }[];
    };
  };
  const getHistory = async () => ((await run("set_history_view", {})).data ?? {}) as { states?: number; current?: number };
  return { run, key, mirror, getScene, getHistory, close };
}

describe("audit gp40-04: seeded random editor sessions (Manifold kernel)", () => {
  it("preserves all editor laws across fixed seeds covering create, transform, group, cut, paint, brick ruin, undo/redo, save/open, export", async () => {
    const runtime = await getManifoldRuntime();
    const COLORS = ["#cc8844", "#3b82f6", "#16a34a", "#ef4444"];
    const SEEDS = [4001, 4002, 4003];
    const opSuccess = new Map<string, number>();
    const bump = (op: string) => opSuccess.set(op, (opSuccess.get(op) ?? 0) + 1);

    for (const seed of SEEDS) {
      const rng = makeRng(seed * 7919 + 17);
      const refImg = referenceImageShape(
        { dataUrl: "data:image/png;base64,AAAA", mimeType: "image/png", pixelWidth: 8, pixelHeight: 8 },
        "Plan",
        `img-${seed}`,
      ) as WorkplaneShape;
      const editor = await openEditor([refImg]);
      const trace: string[] = [];
      const steps = 16;

      try {
        const initDigest = (await editor.getScene()).rawShapes.map(shapeDigest);

        for (let step = 0; step < steps; step++) {
          const beforeScene = await editor.getScene();
          const beforeRaw = beforeScene.rawShapes;
          const beforeHist = await editor.getHistory();
          const beforeKey = JSON.stringify({
            shapes: beforeRaw,
            selectedIds: beforeScene.selectedIds,
            openGroups: beforeScene.openGroups ?? [],
            current: beforeHist.current,
            states: beforeHist.states,
          });
          const lockedBefore = new Map<string, string>();
          for (const s of beforeRaw) if (s.locked) lockedBefore.set(s.id, JSON.stringify(s));

          const nonImg = beforeRaw.filter((s) => !s.imagePlate);
          const solids = nonImg.filter((s) => !isNonSolidShape(s) && !s.hole && !s.hidden);
          const groups = nonImg.filter((s) => Boolean(s.groupedShapes?.length));
          const looseBricks = nonImg.filter((s) => hasLooseBricks(s));

          let op: string;
          if (solids.length < 2) {
            op = "create";
          } else {
            const pool = [
              "create", "move_3d", "turn", "mirror", "resize", "name_color",
              "hole", "hide", "lock", "copy", "array", "align", "flush",
              "group", "bundle", "ungroup", "open_group", "close_group",
              "cut_out", "boolean_cut", "stretch_group", "taper_twist",
              "paint", "picture_paint", "brick_wall", "ruin", "split",
              "undo", "redo", "history_jump", "save_open", "export_vol",
            ];
            op = rng.pick(pool);
            if (op === "close_group" && !(beforeScene.openGroups?.length)) op = "open_group";
            if (op === "open_group" && !groups.length) op = "group";
            if (op === "ruin" && !looseBricks.length) op = "brick_wall";
          }

          let res: Answer = { ok: true };
          let desc = op;
          let unlocksId: string | null = null;
          let isHistoryOp = false;
          let expectErrorUnchanged = true;

          if (op === "create") {
            const kind = rng.pick(["box", "cylinder", "cone", "sphere", "text", "brick", "tube", "turningKnob"]);
            const p: Record<string, unknown> = {
              kind, x: rng.num(-8, 8, 4), z: rng.num(-8, 8, 4), elevation: rng.num(0, 4, 2), color: rng.pick(COLORS),
            };
            if (kind === "box" || kind === "cylinder" || kind === "cone") {
              p.width = rng.num(16, 24, 2); p.depth = rng.num(16, 24, 2); p.height = rng.num(12, 20, 2);
            } else if (kind === "text") { p.text = "HI"; p.height = 6; }
            desc = `create(${kind})`;
            res = await editor.run("create_shape", p);
          } else if (op === "move_3d") {
            const t = rng.pick(nonImg);
            desc = `move3d(${t.id})`;
            res = await editor.run("update_object", { id: t.id, x: (t.x ?? 0) + rng.num(-6, 6, 2), z: (t.z ?? 0) + rng.num(-6, 6, 2) });
          } else if (op === "turn") {
            const t = rng.pick(nonImg);
            desc = `turn(${t.id})`;
            res = await editor.run("update_object", { id: t.id, rotation: rng.pick([0, 30, 90, 180]) });
          } else if (op === "mirror") {
            const t = rng.pick(nonImg);
            await editor.run("select_objects", { ids: [t.id] });
            const ax = rng.pick(["x", "y", "z"] as const);
            desc = `mirror(${t.id},${ax})`;
            await editor.mirror(ax);
            expectErrorUnchanged = false;
          } else if (op === "resize") {
            const t = rng.pick(nonImg);
            desc = `resize(${t.id})`;
            res = await editor.run("update_object", { id: t.id, width: rng.num(14, 30, 2), depth: rng.num(14, 30, 2), height: rng.num(10, 22, 2) });
          } else if (op === "name_color") {
            const t = rng.pick(nonImg);
            desc = `name_color(${t.id})`;
            res = await editor.run("update_object", { id: t.id, name: `P_${seed}_${step}`, color: rng.pick(COLORS) });
          } else if (op === "hole") {
            const t = rng.pick(nonImg);
            desc = `hole(${t.id})`;
            res = await editor.run("update_object", { id: t.id, hole: !t.hole });
          } else if (op === "hide") {
            const t = rng.pick(nonImg);
            desc = `hide(${t.id})`;
            res = await editor.run("update_object", { id: t.id, hidden: !t.hidden });
          } else if (op === "lock") {
            const t = rng.pick(nonImg);
            const nextLocked = !t.locked;
            if (!nextLocked) unlocksId = t.id;
            desc = `lock(${t.id}->${nextLocked})`;
            res = await editor.run("update_object", { id: t.id, locked: nextLocked });
          } else if (op === "copy") {
            const t = rng.pick(nonImg);
            await editor.run("select_objects", { ids: [t.id] });
            desc = `copy(${t.id})`;
            await editor.key("d", { ctrlKey: true });
            expectErrorUnchanged = false;
          } else if (op === "array") {
            const t = rng.pick(nonImg);
            desc = `array(${t.id})`;
            res = await editor.run("array_objects", { ids: [t.id], kind: "linear", count: 2, stepX: 16 });
          } else if (op === "align") {
            const a = rng.pick(nonImg), b = rng.pick(nonImg.filter((s) => s.id !== a.id));
            desc = `align(${a.id},${b.id})`;
            res = await editor.run("align_objects", { ids: [a.id, b.id], axis: rng.pick(["x", "y", "z"]), target: rng.pick(["min", "center", "max"]) });
          } else if (op === "flush") {
            desc = `flush(${solids[0].id}->${solids[1].id})`;
            res = await editor.run("mate_faces", { id: solids[0].id, face: "top", targetId: solids[1].id, targetFace: "top", mode: "flush" });
          } else if (op === "group" || op === "bundle") {
            const a = rng.pick(solids), b = rng.pick(solids.filter((s) => s.id !== a.id));
            const actName = op === "bundle" ? "bundle_objects" : "group_objects";
            desc = `${actName}(${a.id},${b.id})`;
            res = await editor.run(actName, { ids: [a.id, b.id] });
          } else if (op === "ungroup") {
            if (groups.length) {
              const g = rng.pick(groups);
              desc = `ungroup(${g.id})`;
              res = await editor.run("ungroup_objects", { ids: [g.id] });
            } else { res = { ok: false, error: "skip" }; expectErrorUnchanged = false; }
          } else if (op === "open_group") {
            const g = rng.pick(groups);
            desc = `open_group(${g.id})`;
            res = await editor.run("open_group", { id: g.id });
          } else if (op === "close_group") {
            const cancel = rng.bool(0.3);
            desc = `close_group(cancel=${cancel})`;
            res = await editor.run("close_group", { cancel });
            if (cancel) isHistoryOp = true;
          } else if (op === "stretch_group") {
            if (groups.length) {
              const g = rng.pick(groups);
              desc = `stretch_group(${g.id})`;
              res = await editor.run("update_object", { id: g.id, groupResize: rng.pick(["stretch", "keepParts"]), width: Math.max(12, Math.round((g.width ?? 20) * 1.25)) });
            } else { res = { ok: false, error: "skip" }; expectErrorUnchanged = false; }
          } else if (op === "taper_twist") {
            const t = groups.length ? rng.pick(groups) : rng.pick(solids);
            desc = `taper_twist(${t.id})`;
            res = await editor.run("update_object", { id: t.id, taperTopWidth: Math.max(6, Math.round((t.width ?? 20) * 0.75)), extrudeTwist: rng.pick([0, 20]) });
          } else if (op === "cut_out") {
            desc = `cut_out(${solids[0].id},${solids[1].id})`;
            res = await editor.run("cut_out", { hostId: solids[0].id, partId: solids[1].id, clearance: 0 });
          } else if (op === "boolean_cut") {
            desc = `boolean_cut(${solids[0].id},${solids[1].id})`;
            res = await editor.run("boolean_cut", { solidIds: [solids[0].id], holeIds: [solids[1].id] });
          } else if (op === "paint") {
            const t = rng.pick(solids);
            const m = meshForShape(t);
            const f0 = m.faces[0];
            const pt = f0 ? [(m.vertices[f0[0]][0] + m.vertices[f0[1]][0] + m.vertices[f0[2]][0]) / 3, (m.vertices[f0[0]][1] + m.vertices[f0[1]][1] + m.vertices[f0[2]][1]) / 3, (m.vertices[f0[0]][2] + m.vertices[f0[1]][2] + m.vertices[f0[2]][2]) / 3] : [0, 10, 0];
            desc = `paint(${t.id})`;
            res = await editor.run("paint_object", { id: t.id, strokes: [{ mode: "fill", point: pt, color: rng.pick(COLORS) }] });
          } else if (op === "picture_paint") {
            desc = "picture_paint";
            res = await editor.run("reference_image", { id: `img-${seed}`, paint: { colors: 2 } });
          } else if (op === "brick_wall") {
            const t = solids.find((s) => s.kind === "box" && !s.groupedShapes?.length && !s.surfaceTexture) ?? rng.pick(solids);
            desc = `brick_wall(${t.id})`;
            res = await editor.run("texture_surface", { id: t.id, pattern: "bricks", patternPart: true, brickLoose: true, faces: ["front"] });
          } else if (op === "ruin") {
            const house = rng.pick(looseBricks);
            const cover = solids.find((s) => s.id !== house.id && !hasLooseBricks(s) && !s.groupedShapes?.length);
            if (cover) {
              desc = `ruin(${house.id},${cover.id})`;
              res = await editor.run("break_bricks", { id: house.id, shapeId: cover.id, seed: rng.int(1, 500), ragged: 0.4 });
            } else { res = { ok: false, error: "skip" }; expectErrorUnchanged = false; }
          } else if (op === "split") {
            const t = rng.pick(solids);
            desc = `split(${t.id})`;
            res = await editor.run("split_objects", { ids: [t.id], axis: rng.pick(["x", "z", "y"]) });
          } else if (op === "undo") {
            desc = "undo"; isHistoryOp = true; expectErrorUnchanged = false;
            await editor.key("z", { ctrlKey: true });
          } else if (op === "redo") {
            desc = "redo"; isHistoryOp = true; expectErrorUnchanged = false;
            await editor.key("y", { ctrlKey: true });
          } else if (op === "history_jump") {
            const states = beforeHist.states ?? 1;
            if (states > 1) {
              const idx = rng.int(0, states - 1);
              desc = `history_jump(${idx}/${states})`; isHistoryOp = true;
              res = await editor.run("set_history_view", { apply: true, index: idx });
            } else { res = { ok: false, error: "skip" }; expectErrorUnchanged = false; }
          } else if (op === "save_open") {
            desc = "save_open";
            res = await editor.run("save_project", {});
            if (res.ok && res.data?.base64) {
              const reopened = await importLylProject(base64ToUint8Array(res.data.base64 as string));
              expect(compareDigests(beforeRaw.map(shapeDigest), reopened.shapes.map(shapeDigest), `seed=${seed} step=${step} save_open`), trace.join(" -> ")).toBeNull();
            }
          } else if (op === "export_vol") {
            const fmt = rng.pick(["stl", "3mf", "obj"] as const);
            desc = `export(${fmt})`;
            res = await editor.run("export_mesh", { format: fmt });
            if (res.ok && res.data?.base64) {
              const bytes = base64ToUint8Array(res.data.base64 as string);
              let expVol = 0;
              if (fmt === "stl") expVol = meshVolume(meshForShape(importedShapeFromStl("o.stl", bytes.buffer as ArrayBuffer)));
              else if (fmt === "3mf") for (const s of importedShapesFrom3mf("o.3mf", bytes.buffer as ArrayBuffer).shapes) expVol += meshVolume(meshForShape(s));
              else for (const s of importedShapesFromObj("o.obj", new TextDecoder().decode(bytes)).shapes) expVol += meshVolume(meshForShape(s));
              const shownVol = manifoldVolOf(runtime, beforeRaw);
              if (shownVol !== null && shownVol > 1) {
                expect(Math.abs(shownVol - expVol), `seed=${seed} step=${step} ${fmt} shown=${shownVol} exp=${expVol} ${trace.join(" -> ")}`).toBeLessThanOrEqual(Math.max(3, Math.max(shownVol, expVol) * 0.03));
              }
            }
          }

          if (res.ok) bump(op);
          trace.push(`${step}:${desc}${res.ok ? "" : `[E]`}`);

          const afterScene = await editor.getScene();
          const afterRaw = afterScene.rawShapes;
          const afterHist = await editor.getHistory();

          // Law: error leaves document unchanged
          if (!res.ok && expectErrorUnchanged) {
            const afterKey = JSON.stringify({
              shapes: afterRaw,
              selectedIds: afterScene.selectedIds,
              openGroups: afterScene.openGroups ?? [],
              current: afterHist.current,
              states: afterHist.states,
            });
            expect(afterKey, `seed=${seed} step=${step} error_unchanged ${trace.join(" -> ")}`).toBe(beforeKey);
          }

          // Law: no NaN
          expect(findNaN(afterRaw, "shapes"), `seed=${seed} step=${step} no_nan ${trace.join(" -> ")}`).toBeNull();

          // Law: no duplicate ids & every ref exists (including openGroup.partIds)
          expect(checkIdsAndRefs(afterRaw, afterScene.selectedIds, afterScene.openGroups ?? []), `seed=${seed} step=${step} ids ${trace.join(" -> ")}`).toBeNull();

          // Law: locked shapes did not change
          if (!isHistoryOp && !(beforeScene.openGroups?.length && op === "close_group")) {
            const afterById = new Map(afterRaw.map((s) => [s.id, s]));
            for (const [lid, prevJson] of lockedBefore) {
              if (lid === unlocksId) continue;
              expect(JSON.stringify(afterById.get(lid)), `seed=${seed} step=${step} locked ${lid} ${trace.join(" -> ")}`).toBe(prevJson);
            }
          }

          // Law: undo then redo gives the same document
          if (!isHistoryOp && res.ok && (afterHist.current ?? 0) > (beforeHist.current ?? 0) && step % 2 === 0) {
            const preDig = afterRaw.map(shapeDigest);
            await editor.key("z", { ctrlKey: true });
            await editor.key("y", { ctrlKey: true });
            const postDig = (await editor.getScene()).rawShapes.map(shapeDigest);
            expect(compareDigests(preDig, postDig, `seed=${seed} step=${step} undo_redo`), trace.join(" -> ")).toBeNull();
          }
        }

        // End of session laws: save/open, plain-group volume vs kernel parts, export volume, undo to start & redo back
        const endScene = await editor.getScene();
        const endDig = endScene.rawShapes.map(shapeDigest);
        const sv = await editor.run("save_project", {});
        expect(sv.ok, `seed=${seed} end save`).toBe(true);
        const reopened = await importLylProject(base64ToUint8Array(sv.data!.base64 as string));
        expect(compareDigests(endDig, reopened.shapes.map(shapeDigest), `seed=${seed} end_save_open`), trace.join(" -> ")).toBeNull();

        for (const s of endScene.rawShapes) {
          if (
            s.groupedShapes?.length && s.groupOperation === "group" && !s.hidden
            && !shapeHasTaper(s) && !shapeHasExtrudeDeform(s) && !s.edgeTreatments?.length
            && !s.surfaceTexture && !hasLooseBricks(s)
            && !s.groupedShapes.some((c) => c.kind === "turningKnob" || c.kind === "tube")
          ) {
            const gVol = manifoldVolOf(runtime, [{ ...s, hole: false }]);
            const pVol = manifoldVolOf(runtime, restoreGroupedChildren(s));
            if (gVol !== null && pVol !== null && pVol > 1) {
              expect(Math.abs(gVol - pVol), `seed=${seed} group_vol ${s.id} g=${gVol} p=${pVol}`).toBeLessThanOrEqual(Math.max(2, Math.max(gVol, pVol) * 0.03));
            }
          }
        }

        const shownEnd = manifoldVolOf(runtime, endScene.rawShapes);
        if (shownEnd !== null && shownEnd > 1) {
          const ex = await editor.run("export_mesh", { format: "stl" });
          expect(ex.ok, `seed=${seed} end export`).toBe(true);
          const expVol = meshVolume(meshForShape(importedShapeFromStl("end.stl", base64ToUint8Array(ex.data!.base64 as string).buffer as ArrayBuffer)));
          expect(Math.abs(shownEnd - expVol), `seed=${seed} end export vol shown=${shownEnd} exp=${expVol}`).toBeLessThanOrEqual(Math.max(3, Math.max(shownEnd, expVol) * 0.03));
        }

        let undoCount = 0;
        for (let guard = 0; guard < 100; guard++) {
          const h = await editor.getHistory();
          const sc = await editor.getScene();
          if ((h.current ?? 0) === 0 && !(sc.openGroups?.length)) break;
          const prev = h.current ?? 0, prevO = sc.openGroups?.length ?? 0;
          await editor.key("z", { ctrlKey: true });
          const nextH = await editor.getHistory(), nextO = (await editor.getScene()).openGroups?.length ?? 0;
          if ((nextH.current ?? 0) === prev && nextO === prevO) break;
          undoCount += 1;
        }
        expect(compareDigests(initDigest, (await editor.getScene()).rawShapes.map(shapeDigest), `seed=${seed} undo_to_start`), trace.join(" -> ")).toBeNull();
        for (let i = 0; i < undoCount; i++) await editor.key("y", { ctrlKey: true });
        expect(compareDigests(endDig, (await editor.getScene()).rawShapes.map(shapeDigest), `seed=${seed} redo_to_end`), trace.join(" -> ")).toBeNull();
      } finally {
        await editor.close();
      }
    }

    // Verify the random sessions really reached diverse editor operations.
    expect(opSuccess.size).toBeGreaterThanOrEqual(10);
    expect(opSuccess.get("create") ?? 0).toBeGreaterThanOrEqual(6);
  });

  it("enforces deep-equal undo/redo across post-GP40 commands and transform laws (incl. stretched groups)", async () => {
    const createdProjects: unknown[] = [];
    const editor = await openEditor([], {
      onCreateProjectFromState: async (state: unknown) => {
        createdProjects.push(state);
        return { projectId: `p-new-${createdProjects.length}` };
      },
    });
    const assertUndoRedoExact = async (label: string, fn: () => Promise<Answer | void>, checkSelection = true) => {
      const before = await editor.getScene();
      const beforeShapes = JSON.stringify(before.rawShapes);
      const beforeSel = JSON.stringify(before.selectedIds);
      const res = await fn();
      if (res && !res.ok) throw new Error(`${label} failed: ${res.error}`);
      const after = await editor.getScene();
      const afterShapes = JSON.stringify(after.rawShapes);
      const afterSel = JSON.stringify(after.selectedIds);
      await editor.key("z", { ctrlKey: true });
      const undone = await editor.getScene();
      expect(JSON.stringify(undone.rawShapes), `${label}: undo shapes mismatch`).toBe(beforeShapes);
      if (checkSelection) expect(JSON.stringify(undone.selectedIds), `${label}: undo selection mismatch`).toBe(beforeSel);
      await editor.key("y", { ctrlKey: true });
      const redone = await editor.getScene();
      expect(JSON.stringify(redone.rawShapes), `${label}: redo shapes mismatch`).toBe(afterShapes);
      if (checkSelection) expect(JSON.stringify(redone.selectedIds), `${label}: redo selection mismatch`).toBe(afterSel);
      return { res, after };
    };

    try {
      // 1. Hinged egg
      const { after: eggAfter } = await assertUndoRedoExact("hinged_egg", () => editor.run("create_shape", { kind: "egg", x: -45, z: 0, width: 32, depth: 32, height: 42, eggParts: "hinge" }));
      expect(eggAfter.rawShapes.find((s) => s.kind === "egg")?.eggParts).toBe("hinge");

      // 2. Shelf connector
      await assertUndoRedoExact("shelf_connector", () => editor.run("create_shape", { kind: "shelfConnector", x: 45, z: 0, width: 40, depth: 40, height: 40 }));

      // 3. Bar along a measurement (bar_between_points)
      await assertUndoRedoExact("bar_between_points", () => editor.run("bar_between_points", { from: { x: -10, z: -20, elevation: 0 }, to: { x: 25, z: -20, elevation: 15 }, diameter: 6 }));

      // 4. Slotted profile bar + slot filler and snap-in strip (via ShapeInspector switches)
      const { res: barRes } = await assertUndoRedoExact("slotted_bar", () => editor.run("create_shape", { kind: "profileBar", x: -20, z: 35, width: 20, depth: 50, height: 20, profileBarType: "slotted" }));
      const barId = (barRes!.data!.object as { id: string }).id;
      await editor.run("select_objects", { ids: [barId] });
      await assertUndoRedoExact("profile_bar_fill", async () => {
        const ctrl = capturedViewportProps.profileBarFill as { onSwitch?: (on: boolean) => void } | undefined;
        expect(ctrl?.onSwitch).toBeTypeOf("function");
        await act(async () => { ctrl!.onSwitch!(true); });
      });
      await assertUndoRedoExact("profile_bar_snap", async () => {
        const ctrl = capturedViewportProps.profileBarSnap as { onSwitch?: (on: boolean) => void } | undefined;
        expect(ctrl?.onSwitch).toBeTypeOf("function");
        await act(async () => { ctrl!.onSwitch!(true); });
      });

      // 5. Building plates (add + move_objects + remove with undo/redo)
      const plateBoxId = ((await editor.run("create_shape", { kind: "box", x: 15, z: 35, elevation: 0, width: 24, depth: 24, height: 18 })).data!.object as { id: string }).id;
      expect((await editor.run("build_plates", { action: "add", name: "Second" })).ok).toBe(true);
      await assertUndoRedoExact("plate_move_objects", () => editor.run("build_plates", { action: "move_objects", ids: [plateBoxId], plate: 2 }));
      await assertUndoRedoExact("plate_remove", () => editor.run("build_plates", { action: "remove", plate: 2 }));

      // 6. New design from editor (remove: true creates an undoable step)
      await assertUndoRedoExact("new_design_from_selection", () => editor.run("new_design_from_selection", { ids: [plateBoxId], name: "Extracted", remove: true }));
      expect(createdProjects.length).toBeGreaterThanOrEqual(1);

      // 9. Transform laws: move +x/-x, mirror twice, align twice, group/ungroup, scale 200%->50% on stretched group
      const t1 = ((await editor.run("create_shape", { kind: "box", x: -12, z: -45, width: 16, depth: 12, height: 10, rotation: 25 })).data!.object as { id: string }).id;
      const t2 = ((await editor.run("create_shape", { kind: "box", x: 14, z: -40, width: 10, depth: 18, height: 14 })).data!.object as { id: string }).id;
      const digOf = async (id: string) => shapeDigest((await editor.getScene()).rawShapes.find((s) => s.id === id)!);

      // Move by +x then -x = nothing changed
      const t1Start = await digOf(t1);
      await editor.run("update_object", { id: t1, x: -12 + 17.5 });
      await editor.run("update_object", { id: t1, x: -12 });
      expect(compareDigests([t1Start], [await digOf(t1)], "move_roundtrip")).toBeNull();

      // Mirror twice = nothing changed
      await editor.run("select_objects", { ids: [t1] });
      await editor.mirror("x");
      await editor.mirror("x");
      expect(compareDigests([t1Start], [await digOf(t1)], "mirror_twice")).toBeNull();

      // Align twice = once
      await editor.run("align_objects", { ids: [t1, t2], axis: "z", target: "max" });
      const afterAlign1 = [(await digOf(t1)), (await digOf(t2))];
      await editor.run("align_objects", { ids: [t1, t2], axis: "z", target: "max" });
      const afterAlign2 = [(await digOf(t1)), (await digOf(t2))];
      expect(compareDigests(afterAlign1, afterAlign2, "align_twice")).toBeNull();

      // Group -> stretch -> scale 200% -> scale 50% = nothing changed, and group -> ungroup = same bodies in same place
      const preGroup = [(await digOf(t1)), (await digOf(t2))];
      const grpRes = await editor.run("group_objects", { ids: [t1, t2] });
      expect(grpRes.ok).toBe(true);
      const grpId = (grpRes.data!.object as { id: string }).id;
      const ungrpRes = await editor.run("ungroup_objects", { ids: [grpId] });
      expect(ungrpRes.ok).toBe(true);
      const ungrpIds = (ungrpRes.data!.objects as { id: string }[]).map((o) => o.id);
      const afterUngrp = await Promise.all(ungrpIds.map(digOf));
      expect(afterUngrp.map((d) => d.bounds)).toEqual(preGroup.map((d) => d.bounds));

      // Re-group, stretch unevenly, then scale 200% and back to 50%
      const grp2Id = ((await editor.run("group_objects", { ids: ungrpIds })).data!.object as { id: string }).id;
      const grp2Before = (await editor.getScene()).rawShapes.find((s) => s.id === grp2Id)!;
      expect((await editor.run("update_object", { id: grp2Id, width: (grp2Before.width ?? 20) * 1.4, depth: (grp2Before.depth ?? 20) * 0.8 })).ok).toBe(true);
      const stretchedDigest = await digOf(grp2Id);
      expect((await editor.run("scale_objects", { ids: [grp2Id], percent: 200, mode: "together" })).ok).toBe(true);
      expect((await editor.run("scale_objects", { ids: [grp2Id], percent: 50, mode: "together" })).ok).toBe(true);
      expect(compareDigests([stretchedDigest], [await digOf(grp2Id)], "scale_200_50_stretched_group")).toBeNull();
    } finally {
      await editor.close();
    }
  });
});
