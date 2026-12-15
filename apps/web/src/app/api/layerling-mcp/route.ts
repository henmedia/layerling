import { NextResponse } from "next/server";
import type { LayerlingMcpApiPayload } from "@/lib/layerlingMcpProtocol";
import {
  completeLayerlingMcpCommand,
  dispatchLayerlingMcpCommand,
  listLayerlingMcpEditors,
  leaveLayerlingMcpEditor,
  registerLayerlingMcpEditor,
  waitForLayerlingMcpCommand,
} from "@/lib/layerlingMcpStore";
import { LAYERLING_MCP_LONG_POLL_TIMEOUT_MS } from "@/lib/layerlingMcpProtocol";
import { isLocalRequest } from "@/lib/layerlingMcpLocalRequest";
import { authorizeRemoteRequest, mcpRemoteEnabled, mcpRemoteSettings, type McpRole } from "@/lib/layerlingMcpRemote";

export const revalidate = false;

/**
 * Who may use the bridge. Where the server switched remote use on
 * (LAYERLING_MCP_REMOTE and LAYERLING_MCP_TOKEN, read per request so the
 * ready-made image needs no rebuild) the MCP client brings the token and an
 * editor page has to be a page of this very site; see layerlingMcpRemote.ts.
 * Otherwise the bridge is for localhost in development only.
 */
function localOnly(request: Request, role: McpRole = "client") {
  const remote = mcpRemoteSettings();
  if (remote.requested) {
    const access = authorizeRemoteRequest(request, role, remote);
    return access.ok ? null : NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "layerling MCP is only available in local development." }, { status: 404 });
  }
  if (!isLocalRequest(request)) {
    return NextResponse.json({ error: "layerling MCP only accepts localhost requests." }, { status: 403 });
  }
  return null;
}

/**
 * The most a request body may hold. V8 holds no longer string (2^29 - 24 characters), so request.json() never read a
 * longer one either: nothing that worked is refused (Antigravity round 32).
 */
const MAX_MCP_BODY_BYTES = 536_870_888;
const TOO_LARGE = Symbol("tooLarge");

/**
 * The body as JSON, read no further than MAX_MCP_BODY_BYTES; TOO_LARGE past it, null when it is no JSON.
 * Content-Length alone is no limit: a request sent in chunks declares none.
 */
async function limitedJson(request: Request): Promise<unknown | typeof TOO_LARGE> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > MAX_MCP_BODY_BYTES) return TOO_LARGE;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_MCP_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      return TOO_LARGE;
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    return null;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export async function GET(request: Request) {
  // Whether editors should connect at all; says nothing else, so it needs no token.
  if (new URL(request.url).searchParams.has("status")) {
    return NextResponse.json({ remote: mcpRemoteEnabled() });
  }
  const blocked = localOnly(request);
  if (blocked) return blocked;
  return NextResponse.json({ editors: listLayerlingMcpEditors() });
}

export async function POST(request: Request) {
  // Without remote use the role does not matter: turn the request away before
  // reading its body at all (the production 404, the non-local 403).
  if (!mcpRemoteSettings().requested) {
    const blocked = localOnly(request);
    if (blocked) return blocked;
  } else {
    // With remote use the role comes from the body, but the body is not read for whoever has no business here: a
    // request that passes neither as an editor page nor with the token is turned away first. "editor" lets both
    // through (the token, or a page of this site); the role's own check below still decides (Antigravity round 32).
    const blocked = localOnly(request, "editor");
    if (blocked) return blocked;
  }
  const read = await limitedJson(request);
  if (read === TOO_LARGE) return NextResponse.json({ error: "The layerling MCP request is too large." }, { status: 413 });
  const body = read as LayerlingMcpApiPayload | null;

  // Open editor pages heartbeat, poll, answer and take their leave; whoever commands them is the MCP client.
  const role: McpRole = isObject(body) && (body.type === "heartbeat" || body.type === "poll" || body.type === "result" || body.type === "leave") ? "editor" : "client";
  const blocked = localOnly(request, role);
  if (blocked) return blocked;

  if (!isObject(body) || typeof body.type !== "string") {
    return NextResponse.json({ error: "Invalid layerling MCP request." }, { status: 400 });
  }

  if (body.type === "heartbeat") {
    if (
      !isObject(body.editor) ||
      typeof body.editor.editorId !== "string" ||
      body.editor.editorId.length === 0 ||
      typeof body.editor.editorNumber !== "number" ||
      !Number.isFinite(body.editor.editorNumber)
    ) {
      return NextResponse.json({ error: "Invalid editor heartbeat." }, { status: 400 });
    }
    registerLayerlingMcpEditor(body.editor);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "leave") {
    if (typeof body.editorId !== "string") {
      return NextResponse.json({ error: "Invalid editor leave." }, { status: 400 });
    }
    return NextResponse.json({ ok: leaveLayerlingMcpEditor(body.editorId) });
  }

  if (body.type === "poll") {
    if (typeof body.editorId !== "string") {
      return NextResponse.json({ error: "Invalid editor poll." }, { status: 400 });
    }
    const command = await waitForLayerlingMcpCommand(body.editorId, {
      timeoutMs: LAYERLING_MCP_LONG_POLL_TIMEOUT_MS,
      signal: request.signal,
    });
    return NextResponse.json({ command });
  }

  if (body.type === "result") {
    if (typeof body.editorId !== "string" || !isObject(body.result) || typeof body.result.commandId !== "string" || typeof body.result.ok !== "boolean") {
      return NextResponse.json({ error: "Invalid command result." }, { status: 400 });
    }
    return NextResponse.json({ ok: completeLayerlingMcpCommand(body.editorId, body.result) });
  }

  if (body.type === "command") {
    if (typeof body.action !== "string") {
      return NextResponse.json({ error: "Invalid command action." }, { status: 400 });
    }
    const result = await dispatchLayerlingMcpCommand({
      editorId: typeof body.editorId === "string" ? body.editorId : undefined,
      editorNumber: typeof body.editorNumber === "number" ? body.editorNumber : undefined,
      action: body.action,
      params: isObject(body.params) ? body.params : {},
      timeoutMs: typeof body.timeoutMs === "number" ? body.timeoutMs : undefined,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 504 });
  }

  return NextResponse.json({ error: "Unknown layerling MCP request." }, { status: 400 });
}
