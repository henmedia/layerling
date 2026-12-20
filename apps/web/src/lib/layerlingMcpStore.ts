import type {
  LayerlingMcpCommand,
  LayerlingMcpCommandName,
  LayerlingMcpCommandResult,
  LayerlingMcpEditorSummary,
} from "@/lib/layerlingMcpProtocol";
import { LAYERLING_MCP_BUSY_STALE_MS, LAYERLING_MCP_STALE_MS } from "@/lib/layerlingMcpProtocol";

type PendingCommand = {
  editorId: string;
  resolve: (value: LayerlingMcpCommandResult) => void;
  timer: ReturnType<typeof setTimeout>;
};

type PollWaiter = {
  resolve: (command: LayerlingMcpCommand | null) => void;
  timer: ReturnType<typeof setTimeout>;
  signal?: AbortSignal;
  onAbort?: () => void;
};

type LayerlingMcpStore = {
  editors: Map<string, LayerlingMcpEditorSummary>;
  queues: Map<string, LayerlingMcpCommand[]>;
  pending: Map<string, PendingCommand>;
  pollWaiters: Map<string, PollWaiter>;
  /** Editors whose page said it is going away and has not been heard from since. */
  leaving: Set<string>;
  /** Fires at the earliest stale deadline of an editor with a pending command so it is pruned even with no other traffic. */
  pruneTimer: ReturnType<typeof setTimeout> | null;
};

declare global {
  // eslint-disable-next-line no-var
  var __layerlingMcpStore: LayerlingMcpStore | undefined;
}

function store() {
  const state = globalThis.__layerlingMcpStore ??= {
    editors: new Map<string, LayerlingMcpEditorSummary>(),
    queues: new Map<string, LayerlingMcpCommand[]>(),
    pending: new Map<string, PendingCommand>(),
    pollWaiters: new Map<string, PollWaiter>(),
    leaving: new Set<string>(),
    pruneTimer: null,
  };
  // Development hot reload can preserve a store created before pollWaiters
  // existed. Initialize it lazily so an already-open editor keeps working.
  state.pollWaiters ??= new Map<string, PollWaiter>();
  state.leaving ??= new Set<string>();
  state.pruneTimer ??= null;
  return state;
}

function createCommandId() {
  return globalThis.crypto?.randomUUID?.() ?? `layerling-mcp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function settlePollWaiter(
  state: LayerlingMcpStore,
  editorId: string,
  waiter: PollWaiter,
  command: LayerlingMcpCommand | null,
  refreshLastSeen = false,
) {
  if (state.pollWaiters.get(editorId) !== waiter) return false;
  state.pollWaiters.delete(editorId);
  clearTimeout(waiter.timer);
  if (waiter.signal && waiter.onAbort) {
    waiter.signal.removeEventListener("abort", waiter.onAbort);
  }
  if (refreshLastSeen) {
    const editor = state.editors.get(editorId);
    if (editor) state.editors.set(editorId, { ...editor, lastSeen: Date.now() });
  }
  schedulePrune(state);
  waiter.resolve(command);
  return true;
}

function schedulePrune(state: LayerlingMcpStore, current = Date.now()) {
  if (state.pruneTimer) {
    clearTimeout(state.pruneTimer);
    state.pruneTimer = null;
  }
  if (state.pending.size === 0) return;

  let earliestDeadline = Infinity;
  const seenEditors = new Set<string>();
  for (const pending of state.pending.values()) {
    if (seenEditors.has(pending.editorId)) continue;
    seenEditors.add(pending.editorId);
    if (state.pollWaiters.has(pending.editorId)) continue;
    const editor = state.editors.get(pending.editorId);
    if (!editor) continue;
    const deadline = editor.lastSeen + staleAfterMs(state, pending.editorId) + 1;
    if (deadline < earliestDeadline) earliestDeadline = deadline;
  }
  if (!Number.isFinite(earliestDeadline)) return;

  const timer = setTimeout(() => {
    if (globalThis.__layerlingMcpStore !== state) return;
    state.pruneTimer = null;
    prune();
  }, Math.max(0, earliestDeadline - current));
  if (typeof timer === "object" && timer && "unref" in timer && typeof timer.unref === "function") {
    timer.unref();
  }
  state.pruneTimer = timer;
}

/**
 * How long an editor may be silent before it counts as closed. One that works on a command does not poll, and the
 * timer of a hidden tab runs about once a minute: the usual 15 s reported a command as failed that went on and
 * succeeded. A page that said it is going away gets no such patience.
 */
function staleAfterMs(state: LayerlingMcpStore, editorId: string) {
  if (state.leaving.has(editorId)) return LAYERLING_MCP_STALE_MS;
  for (const pending of state.pending.values()) {
    if (pending.editorId === editorId) return LAYERLING_MCP_BUSY_STALE_MS;
  }
  return LAYERLING_MCP_STALE_MS;
}

function prune(current = Date.now()) {
  const state = store();
  for (const [editorId, editor] of state.editors) {
    if (state.pollWaiters.has(editorId) || current - editor.lastSeen <= staleAfterMs(state, editorId)) {
      continue;
    }
    state.editors.delete(editorId);
    state.leaving.delete(editorId);
    state.queues.delete(editorId);
    for (const [commandId, pending] of state.pending) {
      if (pending.editorId !== editorId) {
        continue;
      }
      clearTimeout(pending.timer);
      state.pending.delete(commandId);
      pending.resolve({
        commandId,
        ok: false,
        error: `Layerling editor ${editor.editorNumber} is no longer open`,
        completedAt: current,
      });
    }
  }
  schedulePrune(state, current);
}

export function registerLayerlingMcpEditor(editor: Omit<LayerlingMcpEditorSummary, "lastSeen">) {
  const current = Date.now();
  const state = store();
  // Seen first, then the others pruned, as a poll does: a heartbeat that came late (a hidden tab's throttled timer, a
  // long step on the page) must not prune its own editor and fail the command it is still running.
  state.editors.set(editor.editorId, { ...editor, lastSeen: current });
  state.leaving.delete(editor.editorId);
  prune(current);
  state.queues.set(editor.editorId, state.queues.get(editor.editorId) ?? []);
}

/**
 * The page is being closed or reloaded. The editor stays listed for the usual 15 s, so a reload finds its place (and
 * a command sent meanwhile) again; only the longer patience with a busy editor ends.
 */
export function leaveLayerlingMcpEditor(editorId: string) {
  const state = store();
  if (!state.editors.has(editorId)) return false;
  state.leaving.add(editorId);
  const waiter = state.pollWaiters.get(editorId);
  if (waiter) {
    settlePollWaiter(state, editorId, waiter, null, false);
  } else {
    schedulePrune(state);
  }
  return true;
}

export function listLayerlingMcpEditors() {
  prune();
  return [...store().editors.values()].sort((a, b) => a.editorNumber - b.editorNumber);
}

export function pollLayerlingMcpCommand(editorId: string) {
  prune();
  const queue = store().queues.get(editorId);
  return queue?.shift() ?? null;
}

export function waitForLayerlingMcpCommand(
  editorId: string,
  { timeoutMs, signal }: { timeoutMs: number; signal?: AbortSignal },
) {
  const state = store();
  const current = Date.now();
  const editor = state.editors.get(editorId);
  if (editor) state.editors.set(editorId, { ...editor, lastSeen: current });
  state.leaving.delete(editorId);
  prune(current);
  const queued = state.queues.get(editorId)?.shift();
  if (queued) return Promise.resolve(queued);
  if (signal?.aborted) return Promise.resolve(null);

  const existing = state.pollWaiters.get(editorId);
  if (existing) settlePollWaiter(state, editorId, existing, null);

  return new Promise<LayerlingMcpCommand | null>((resolve) => {
    let waiter: PollWaiter;
    const pollTimeoutMs = Number.isFinite(timeoutMs) ? Math.max(1_000, Math.min(timeoutMs, 30_000)) : 25_000;
    const timer = setTimeout(() => settlePollWaiter(state, editorId, waiter, null, true), pollTimeoutMs);
    const onAbort = () => settlePollWaiter(state, editorId, waiter, null, false);
    waiter = { resolve, timer, signal, onAbort };
    state.pollWaiters.set(editorId, waiter);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function completeLayerlingMcpCommand(editorId: string, result: LayerlingMcpCommandResult) {
  const state = store();
  const editor = state.editors.get(editorId);
  if (editor) state.editors.set(editorId, { ...editor, lastSeen: Date.now() });
  const pending = state.pending.get(result.commandId);
  if (!pending || pending.editorId !== editorId) {
    return false;
  }
  clearTimeout(pending.timer);
  state.pending.delete(result.commandId);
  schedulePrune(state);
  pending.resolve({ ...result, completedAt: result.completedAt ?? Date.now() });
  return true;
}

/**
 * The longest a command may wait for the editor. Long commands ask for more than the 15 s default: make_exact waits
 * up to 260 s on the MCP server (scripts/layerling-mcp-server.mjs); capped at 60 s here it was reported as timed out
 * while the editor was still working (Runde 17).
 */
export const LAYERLING_MCP_COMMAND_TIMEOUT_LIMIT_MS = 780_000;

export function dispatchLayerlingMcpCommand({
  editorId,
  editorNumber,
  action,
  params = {},
  timeoutMs = 15000,
}: {
  editorId?: string;
  editorNumber?: number;
  action: LayerlingMcpCommandName;
  params?: Record<string, unknown>;
  timeoutMs?: number;
}) {
  prune();
  const state = store();
  const byId = editorId ? state.editors.get(editorId) ?? null : null;
  const byNumber = typeof editorNumber === "number"
    ? [...state.editors.values()].find((candidate) => candidate.editorNumber === editorNumber) ?? null
    : null;
  if (editorId && typeof editorNumber === "number" && (!byId || !byNumber || byId.editorId !== byNumber.editorId)) {
    return Promise.resolve({
      commandId: "",
      ok: false,
      error: `editorId ${editorId} and editorNumber ${editorNumber} do not match the same open Layerling editor`,
      completedAt: Date.now(),
    } satisfies LayerlingMcpCommandResult);
  }
  const editor = editorId ? byId : byNumber;
  if (!editor) {
    return Promise.resolve({
      commandId: "",
      ok: false,
      error: typeof editorNumber === "number" ? `No open Layerling editor ${editorNumber}` : "No matching open Layerling editor",
      completedAt: Date.now(),
    } satisfies LayerlingMcpCommandResult);
  }

  const command: LayerlingMcpCommand = {
    id: createCommandId(),
    action,
    params,
    createdAt: Date.now(),
  };
  const waiter = state.pollWaiters.get(editor.editorId);
  if (!waiter || !settlePollWaiter(state, editor.editorId, waiter, command, true)) {
    const queue = state.queues.get(editor.editorId) ?? [];
    queue.push(command);
    state.queues.set(editor.editorId, queue);
  }

  return new Promise<LayerlingMcpCommandResult>((resolve) => {
    const effectiveTimeoutMs = Number.isFinite(timeoutMs) ? Math.max(1000, Math.min(timeoutMs, LAYERLING_MCP_COMMAND_TIMEOUT_LIMIT_MS)) : 15000;
    const timer = setTimeout(() => {
      state.pending.delete(command.id);
      // Not yet picked up by the editor (a tab in the background polls rarely): it must not run later, when the caller has
      // been told it timed out and may well have sent it again.
      const queue = state.queues.get(editor.editorId);
      const waiting = queue?.findIndex((entry) => entry.id === command.id) ?? -1;
      if (queue && waiting >= 0) {
        queue.splice(waiting, 1);
        if (queue.length === 0) state.queues.delete(editor.editorId);
      }
      resolve({
        commandId: command.id,
        ok: false,
        error: `Timed out waiting for Layerling editor ${editor.editorNumber}`,
        completedAt: Date.now(),
      });
      schedulePrune(state);
    }, effectiveTimeoutMs);
    state.pending.set(command.id, { editorId: editor.editorId, resolve, timer });
    schedulePrune(state);
  });
}
