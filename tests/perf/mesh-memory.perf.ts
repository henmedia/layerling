/*
 * What a large imported mesh costs in memory and time (07.12.2026): held as a list, read from an STL, sent to the
 * worker, kept in the history, simplified, written to a file, shown. One scenario per process, so each one's peak
 * (the process's highest resident size) is its own:
 *
 *   MESH_SCN=export MESH_TRIS=500000 MESH_OUT=out.jsonl NODE_OPTIONS=--expose-gc  *     npx vitest run --config tests/vitest.perf.config.ts tests/perf/mesh-memory.perf.ts --pool forks
 *
 * Scenarios: idle, modules, repr-push | repr-push3 | repr-prealloc | repr-pushslice | repr-f64 | repr-f32 | repr-unpack,
 * import, import-obj, transfer, history, save, fp, simplify, export (MESH_FORMAT=stl|3mf|obj), export-old (the long way, same formats), index, display.
 * Without MESH_SCN it does nothing. "kept" is what is still held after a collection, "peakRise" how far the step
 * pushed the process's peak. Loading the modules alone keeps some 45 MB in a test run (their source), see "modules".
 */
import { appendFileSync } from "node:fs";
import { it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

const scenario = process.env.MESH_SCN ?? "idle";
const triangles = Number(process.env.MESH_TRIS ?? 500_000);
const out = process.env.MESH_OUT ?? "mesh-memory.jsonl";

const gc = () => { const run = (globalThis as { gc?: () => void }).gc; if (run) { run(); run(); } };
const MB = 1024 * 1024;
function mem() {
  gc();
  const usage = process.memoryUsage();
  return { heap: usage.heapUsed / MB, buffers: usage.arrayBuffers / MB, rss: usage.rss / MB, peak: process.resourceUsage().maxRSS / 1024 };
}
type Mem = ReturnType<typeof mem>;
const round = (value: number) => Math.round(value * 10) / 10;
function report(step: string, before: Mem, after: Mem, ms: number, extra: Record<string, unknown> = {}) {
  const row = {
    scenario, triangles, step, ms: round(ms),
    keptMb: round(after.heap + after.buffers - before.heap - before.buffers),
    keptHeapMb: round(after.heap - before.heap), keptBuffersMb: round(after.buffers - before.buffers),
    peakRiseMb: round(after.peak - before.peak), peakMb: round(after.peak), ...extra,
  };
  appendFileSync(out, `${JSON.stringify(row)}\n`);
}

/** A closed bumpy ball as a triangle soup at Float32 precision, 2 * nu * nv triangles. */
function ballGrid() {
  const nv = Math.max(4, Math.round(Math.sqrt(triangles / 2)));
  const nu = Math.max(4, Math.round(triangles / 2 / nv));
  const point = (u: number, v: number): [number, number, number] => {
    const a = (u / nu) * Math.PI * 2, b = (v / nv) * Math.PI;
    const r = 40 + 3 * Math.sin(a * 7) * Math.sin(b * 5) + 1.5 * Math.cos(a * 13 + b * 11);
    return [Math.fround(r * Math.sin(b) * Math.cos(a)), Math.fround(r * Math.cos(b) + 45), Math.fround(r * Math.sin(b) * Math.sin(a))];
  };
  return { nu, nv, point, count: nu * nv * 2 };
}

function ballPositions(): number[] {
  const { nu, nv, point, count } = ballGrid();
  const positions = new Array<number>(count * 9);
  let at = 0;
  const put = (p: [number, number, number]) => { positions[at] = p[0]; positions[at + 1] = p[1]; positions[at + 2] = p[2]; at += 3; };
  for (let v = 0; v < nv; v += 1) for (let u = 0; u < nu; u += 1) {
    const p00 = point(u, v), p10 = point(u + 1, v), p01 = point(u, v + 1), p11 = point(u + 1, v + 1);
    put(p00); put(p01); put(p10); put(p10); put(p01); put(p11);
  }
  return positions;
}

function ballStl(): ArrayBuffer {
  const { nu, nv, point, count } = ballGrid();
  const buffer = new ArrayBuffer(84 + count * 50);
  const view = new DataView(buffer);
  view.setUint32(80, count, true);
  let at = 84;
  const tri = (a: number[], b: number[], c: number[]) => {
    at += 12;
    for (const p of [a, b, c]) { view.setFloat32(at, p[0], true); view.setFloat32(at + 4, -p[2], true); view.setFloat32(at + 8, p[1], true); at += 12; }
    at += 2;
  };
  for (let v = 0; v < nv; v += 1) for (let u = 0; u < nu; u += 1) {
    const p00 = point(u, v), p10 = point(u + 1, v), p01 = point(u, v + 1), p11 = point(u + 1, v + 1);
    tri(p00, p01, p10); tri(p10, p01, p11);
  }
  return buffer;
}

function ballShape(positions: number[]): WorkplaneShape {
  return {
    id: "ball", name: "ball", kind: "mesh", color: "#0098c7", x: 0, z: 0, size: 86, width: 86, depth: 86, height: 86, rotation: 0, rotationX: 0, rotationZ: 0,
    importedMesh: { positions, baseWidth: 86, baseDepth: 86, baseHeight: 86, triangleCount: positions.length / 9, sourceFormat: "stl" },
    locked: false, hidden: false,
  } as WorkplaneShape;
}

it(`mesh memory: ${scenario}`, async () => {
  const start = mem();
  if (scenario === "idle") { report("idle", start, mem(), 0); return; }
  if (scenario === "modules") {
    for (const name of ["three", "@/lib/editorHistory", "@/lib/importedMeshDisplay", "@/lib/meshExportFile"]) {
      const before = mem();
      await import(name);
      report(`import ${name}`, before, mem(), 0);
    }
    return;
  }

  if (scenario.startsWith("repr-")) {
    const kind = scenario.slice(5);
    const n = triangles * 9;
    const t0 = performance.now();
    let held: unknown;
    if (kind === "push") { const list: number[] = []; for (let i = 0; i < n; i += 1) list.push(Math.fround(i * 0.37) - 0.123); held = list; }
    if (kind === "push3") { const list: number[] = []; for (let i = 0; i < n; i += 3) list.push(Math.fround(i * 0.37) - 0.123, i * 0.5 + 0.25, i * 0.25 + 0.125); held = list; }
    if (kind === "prealloc") { const list = new Array<number>(n); for (let i = 0; i < n; i += 1) list[i] = Math.fround(i * 0.37) - 0.123; held = list; }
    if (kind === "pushslice") { const list: number[] = []; for (let i = 0; i < n; i += 1) list.push(Math.fround(i * 0.37) - 0.123); held = list.slice(); }
    if (kind === "f64") { const list = new Float64Array(n); for (let i = 0; i < n; i += 1) list[i] = Math.fround(i * 0.37) - 0.123; held = list; }
    if (kind === "f32") { const list = new Float32Array(n); for (let i = 0; i < n; i += 1) list[i] = Math.fround(i * 0.37) - 0.123; held = list; }
    if (kind === "unpack") {
      const { packValue, unpackValue } = await import("@/lib/geometryTransfer");
      const list = new Array<number>(n); for (let i = 0; i < n; i += 1) list[i] = Math.fround(i * 0.37) - 0.123;
      const packed = packValue({ list });
      held = (unpackValue(packed.value, packed.buffers) as { list: number[] }).list;
    }
    const ms = performance.now() - t0;
    report(scenario, start, mem(), ms, { length: (held as { length: number }).length });
    return;
  }

  if (scenario === "import") {
    const { importedShapeFromStl } = await import("@/lib/stlImport");
    const stl = ballStl();
    const before = mem();
    const t0 = performance.now();
    const shape = importedShapeFromStl("ball.stl", stl);
    const ms = performance.now() - t0;
    report("stl import", before, mem(), ms, { fileMb: round(stl.byteLength / MB), got: shape.importedMesh!.triangleCount });
    return;
  }

  if (scenario === "import-obj") {
    const { importedShapeFromObj } = await import("@/lib/objImport");
    const { nu, nv, point } = ballGrid();
    const lines: string[] = [];
    for (let v = 0; v <= nv; v += 1) for (let u = 0; u <= nu; u += 1) { const p = point(u, v); lines.push(`v ${p[0]} ${p[1]} ${p[2]}`); }
    const at = (u: number, v: number) => v * (nu + 1) + u + 1;
    for (let v = 0; v < nv; v += 1) for (let u = 0; u < nu; u += 1) {
      lines.push(`f ${at(u, v)} ${at(u, v + 1)} ${at(u + 1, v)}`, `f ${at(u + 1, v)} ${at(u, v + 1)} ${at(u + 1, v + 1)}`);
    }
    const text = lines.join("\n");
    lines.length = 0;
    const before = mem();
    const t0 = performance.now();
    const made = importedShapeFromObj("ball.obj", text);
    const ms = performance.now() - t0;
    report("obj import", before, mem(), ms, { fileMb: round(text.length / MB), got: made.importedMesh!.triangleCount });
    return;
  }

  const positions = ballPositions();
  const shape = ballShape(positions);
  const loaded = mem();
  report("mesh in memory (number[], exact size)", start, loaded, 0);

  if (scenario === "transfer") {
    const { packValue, unpackValue, packedTransfer } = await import("@/lib/geometryTransfer");
    const { MessageChannel } = await import("node:worker_threads");
    const t0 = performance.now();
    const packed = packValue([shape]);
    const t1 = performance.now();
    // Across a real channel, as to the worker.
    const channel = new MessageChannel();
    const arrived = new Promise<{ value: unknown; buffers: Float64Array[] }>((resolve) => channel.port2.once("message", resolve));
    channel.port1.postMessage({ value: packed.value, buffers: packed.buffers }, packedTransfer(packed));
    const message = await arrived;
    const t2 = performance.now();
    const there = unpackValue(message.value, message.buffers) as WorkplaneShape[];
    const t3 = performance.now();
    channel.port1.close(); channel.port2.close();
    report("to the worker: pack + send + unpack", loaded, mem(), t3 - t0, { packMs: round(t1 - t0), sendMs: round(t2 - t1), unpackMs: round(t3 - t2), same: there[0].importedMesh!.positions.length === positions.length });
    return;
  }

  if (scenario === "history") {
    const { editorHistoryEntry, appendEditorHistorySnapshot } = await import("@/lib/editorHistory");
    let t0 = performance.now();
    let state = { entries: [editorHistoryEntry([shape], [])], index: 0 };
    const first = performance.now() - t0;
    const afterFirst = mem();
    report("history: first entry (fingerprint)", loaded, afterFirst, first);
    t0 = performance.now();
    for (let step = 1; step <= 10; step += 1) {
      const moved = { ...shape, x: step * 2 };
      const next = appendEditorHistorySnapshot(state.entries, state.index, editorHistoryEntry([moved], []));
      state = { entries: next.entries, index: next.index };
    }
    const shared = state.entries.every((entry) => entry.shapes[0].importedMesh!.positions === positions);
    report("history: 10 moves of the same mesh", afterFirst, mem(), performance.now() - t0, { entries: state.entries.length, positionsShared: shared });
    const afterMoves = mem();
    t0 = performance.now();
    for (let step = 1; step <= 10; step += 1) {
      const changed = positions.slice();
      changed[0] += step * 0.001;
      const other = { ...shape, importedMesh: { ...shape.importedMesh!, positions: changed } };
      const next = appendEditorHistorySnapshot(state.entries, state.index, editorHistoryEntry([other], []));
      state = { entries: next.entries, index: next.index };
    }
    report("history: 10 steps, each a new mesh", afterMoves, mem(), performance.now() - t0, { entries: state.entries.length });
    // What the old steps keep once their meshes have been packed (historyMeshRelief.ts), which the page does when idle.
    const { packRelievedHistoryMeshesNow, isHistoryMeshStandIn } = await import("@/lib/historyMeshRelief");
    t0 = performance.now();
    packRelievedHistoryMeshesNow();
    const packMs = performance.now() - t0;
    // A weak reference keeps its target until the running task ends: measured in the next one.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const standIns = new Set(state.entries.map((entry) => entry.shapes[0].importedMesh!).filter((mesh) => isHistoryMeshStandIn(mesh)));
    report("history: the same 20 steps, old meshes packed", afterMoves, mem(), packMs, { entries: state.entries.length, packedMeshes: standIns.size });
    t0 = performance.now();
    const back = state.entries[11].shapes[0].importedMesh!.positions.length;
    const readMs = performance.now() - t0;
    await new Promise((resolve) => setTimeout(resolve, 0));
    report("history: after reading one packed mesh back", afterMoves, mem(), readMs, { numbers: back });
    return;
  }

  if (scenario === "simplify") {
    const { simplifyTrianglePositions } = await import("@/lib/meshSimplify");
    for (const [label, share, keepEdges] of [["to 50 %", 0.5, false], ["to 10 %", 0.1, false], ["to 50 %, keep edges", 0.5, true]] as const) {
      const before = mem();
      const t0 = performance.now();
      const result = await simplifyTrianglePositions(positions, triangles * share, { keepEdges });
      const ms = performance.now() - t0;
      const got = result.triangleCount;
      report(`simplify ${label}`, before, mem(), ms, { got });
    }
    return;
  }

  if (scenario === "export") {
    const { meshExportFile } = await import("@/lib/meshExportFile");
    for (const format of [process.env.MESH_FORMAT ?? "stl"] as Array<"stl" | "3mf" | "obj">) {
      const before = mem();
      const t0 = performance.now();
      const file = await meshExportFile([shape], format, "ball");
      const ms = performance.now() - t0;
      const fileMb = round(file.bytes.byteLength / MB);
      report(`export ${format}`, before, mem(), ms, { fileMb, triangles: file.triangles });
    }
    return;
  }

  if (scenario === "export-old") {
    const { joinedMeshExportFile } = await import("@/lib/meshExportFile");
    const before = mem();
    const t0 = performance.now();
    const format = (process.env.MESH_FORMAT ?? "stl") as "stl" | "3mf" | "obj";
    const file = await joinedMeshExportFile([shape], format, "ball");
    const ms = performance.now() - t0;
    report(`export ${format}, the long way`, before, mem(), ms, { fileMb: round(file.bytes.byteLength / MB), triangles: file.triangles });
    return;
  }

  if (scenario === "index") {
    // Lossless: every corner's three numbers found again by their bits, kept once; a triangle is three numbers of corners.
    const t0 = performance.now();
    const corners = positions.length / 3;
    const bits = new Float64Array(3);
    const words = new Uint32Array(bits.buffer);
    let size = 1; while (size < corners * 2) size *= 2;
    const table = new Int32Array(size).fill(-1);
    const vertices = new Float64Array(positions.length);
    const indices = new Uint32Array(corners);
    let count = 0;
    for (let corner = 0; corner < corners; corner += 1) {
      const x = positions[corner * 3], y = positions[corner * 3 + 1], z = positions[corner * 3 + 2];
      bits[0] = x; bits[1] = y; bits[2] = z;
      let hash = 2166136261;
      for (let w = 0; w < 6; w += 1) hash = Math.imul(hash ^ words[w], 16777619);
      let slot = (hash >>> 0) & (size - 1);
      for (;;) {
        const found = table[slot];
        if (found < 0) { table[slot] = count; vertices[count * 3] = x; vertices[count * 3 + 1] = y; vertices[count * 3 + 2] = z; indices[corner] = count; count += 1; break; }
        if (Object.is(vertices[found * 3], x) && Object.is(vertices[found * 3 + 1], y) && Object.is(vertices[found * 3 + 2], z)) { indices[corner] = found; break; }
        slot = (slot + 1) & (size - 1);
      }
    }
    const kept = vertices.slice(0, count * 3);
    const packMs = performance.now() - t0;
    const t1 = performance.now();
    const back = new Array<number>(positions.length);
    for (let corner = 0; corner < corners; corner += 1) { const v = indices[corner] * 3; back[corner * 3] = kept[v]; back[corner * 3 + 1] = kept[v + 1]; back[corner * 3 + 2] = kept[v + 2]; }
    const unpackMs = performance.now() - t1;
    let same = true;
    for (let index = 0; index < positions.length; index += 1) if (!Object.is(back[index], positions[index])) { same = false; break; }
    const f32 = new Float32Array(positions);
    let worst = 0;
    for (let index = 0; index < positions.length; index += 1) worst = Math.max(worst, Math.abs(f32[index] - positions[index]));
    appendFileSync(out, `${JSON.stringify({ scenario, triangles, soupMb: round(positions.length * 8 / MB), indexedMb: round((kept.byteLength + indices.byteLength) / MB), vertices: count, packMs: round(packMs), unpackMs: round(unpackMs), same, float32Mb: round(f32.byteLength / MB), float32WorstErrorMm: worst })}
`);
    return;
  }

  if (scenario === "display") {
    const { buildImportedMeshGeometry } = await import("@/lib/importedMeshDisplay");
    const t0 = performance.now();
    const geometry = buildImportedMeshGeometry(shape.importedMesh!);
    const ms = performance.now() - t0;
    report("view geometry (three)", loaded, mem(), ms, { attributes: Object.keys(geometry.attributes).join("+") });
    return;
  }


  if (scenario === "save") {
    // What autosaving a history of large meshes keeps between saves: 10 steps, each a new mesh, saved three times.
    const { editorHistoryEntry, appendEditorHistorySnapshot } = await import("@/lib/editorHistory");
    const { packRelievedHistoryMeshesNow } = await import("@/lib/historyMeshRelief");
    const { exportLylProject } = await import("@/lib/lylProject");
    const { DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
    let state = { entries: [editorHistoryEntry([shape], [])], index: 0 };
    for (let step = 1; step <= 10; step += 1) {
      const changed = positions.slice();
      changed[0] += step * 0.001;
      const other = { ...shape, importedMesh: { ...shape.importedMesh!, positions: changed, sourceFormat: "json" as const } };
      const next = appendEditorHistorySnapshot(state.entries, state.index, editorHistoryEntry([other], []));
      state = { entries: next.entries, index: next.index };
    }
    packRelievedHistoryMeshesNow();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const built = mem();
    report("save: history of 11 meshes built and packed", loaded, built, 0);
    const save = () => exportLylProject({
      projectName: "perf", createdAt: 1, modifiedAt: 2, shapes: state.entries[state.index].shapes, history: state.entries, historyIndex: state.index,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: 1, placementElevation: 0, compressionLevel: 1,
    });
    for (const name of ["first", "second", "third"]) {
      const before = mem();
      const t0 = performance.now();
      const bytes = (await save()).byteLength;
      const ms = performance.now() - t0;
      await new Promise((resolve) => setTimeout(resolve, 0));
      report(`save: ${name} save`, before, mem(), ms, { fileMb: round(bytes / MB), keptSinceBuiltMb: round(mem().heap + mem().buffers - built.heap - built.buffers) });
    }
    return;
  }

  if (scenario === "fp") {
    const history = await import("@/lib/editorHistory");
    const imported = mem();
    report("module loaded", loaded, imported, 0);
    let t0 = performance.now();
    history.immutableResourceFingerprint(shape.importedMesh!);
    const a = mem();
    report("fingerprint of the mesh alone", imported, a, performance.now() - t0);
    await new Promise((resolve) => setTimeout(resolve, 300));
    report("a moment later", a, mem(), 0);
    t0 = performance.now();
    const list = history.canonicalShapeList([shape]);
    const b = mem();
    report("canonicalShapeList", a, b, performance.now() - t0, { samePositions: list[0].importedMesh!.positions === positions });
    t0 = performance.now();
    history.projectShapesFingerprint(list);
    const c = mem();
    report("projectShapesFingerprint", b, c, performance.now() - t0);
    const v8 = await import("node:v8");
    appendFileSync(out, `${JSON.stringify(v8.getHeapSpaceStatistics().map((space) => [space.space_name, Math.round(space.space_used_size / MB)]))}
`);
    return;
  }

  throw new Error(`unknown scenario ${scenario}`);
});
