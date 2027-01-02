#!/usr/bin/env node

import http from "node:http";
import https from "node:https";
import { readFile } from "node:fs/promises";
import { basename, resolve as resolvePath } from "node:path";
import { creatableShapeKinds, lookupSettingSchema, tools } from "./layerling-mcp-tools.mjs";
import { flattenShapeSettings, lookupShapeSettings, unknownShapeSettings } from "./layerling-mcp-shape-settings.mjs";
import { isLocalBridgeUrl, openEditorAndWait, parseEditorTarget, singleOpening } from "./layerling-mcp-open.mjs";
import { checkTarget, meshExportTarget, writeTarget } from "./layerling-mcp-files.mjs";
import { finalCheck } from "./layerling-mcp-final-check.mjs";
import { createNotesSeen, notesWaitOption, waitForNotes } from "./layerling-mcp-notes-wait.mjs";

const DEFAULT_BASE_URL = "http://127.0.0.1:3000";
const MCP_ROUTE = "/api/layerling-mcp";
const baseUrl = process.env.LAYERLING_URL || DEFAULT_BASE_URL;
// A copy on a NAS or home server that switched remote use on (LAYERLING_MCP_REMOTE and
// LAYERLING_MCP_TOKEN there) wants the same token from this client.
const accessToken = (process.env.LAYERLING_MCP_TOKEN || "").trim();
// With no editor open, a tool that needs one starts the browser itself - on this computer only.
// LAYERLING_MCP_OPEN_EDITOR=0 leaves that to the user.
const openEditorAutomatically = process.env.LAYERLING_MCP_OPEN_EDITOR !== "0" && isLocalBridgeUrl(baseUrl);
// Calls that come in side by side with no editor open share the one tab opened for the first of them.
const openEditorOnce = singleOpening(() => openEditorAndWait({ baseUrl, listEditors: bridgeGet }));

function bridgeUrl() {
  return new URL(MCP_ROUTE, baseUrl);
}

/**
 * One request to the bridge. Node's own fetch gives up on a server that has sent no headers after 5 minutes, whatever
 * timeout is asked for, and a hollowing may take longer (Discussion #2591), so this goes through node:http(s), whose
 * only timer is the one given here. It answers as much of a fetch Response as the callers use: ok, status, json().
 * A server that is not running only says "connect ECONNREFUSED": name what is missing instead, and never wait forever
 * on a server that hangs.
 */
function bridgeRequest(options, timeoutMs) {
  return new Promise((resolve, reject) => {
    const headers = { ...(options.headers || {}), ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) };
    const url = bridgeUrl();
    const transport = url.protocol === "https:" ? https : http;
    const request = transport.request(url, { method: options.method || "GET", headers }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("error", reject);
      response.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        const status = response.statusCode ?? 0;
        resolve({ ok: status >= 200 && status < 300, status, text: async () => text, json: async () => JSON.parse(text) });
      });
    });
    const timer = setTimeout(() => {
      const error = new Error("timeout");
      error.name = "TimeoutError";
      request.destroy(error);
    }, timeoutMs);
    request.on("close", () => clearTimeout(timer));
    request.on("error", reject);
    if (options.body !== undefined) request.write(options.body);
    request.end();
  });
}

async function bridgeFetch(options, timeoutMs) {
  try {
    return await bridgeRequest(options, timeoutMs);
  } catch (error) {
    if (error?.name === "TimeoutError") {
      throw new Error(`Layerling at ${baseUrl} did not answer within ${Math.round(timeoutMs / 1000)} s.`);
    }
    throw new Error(
      `Cannot reach Layerling at ${baseUrl}. Start it with "npm run dev" and open an editor tab` +
        ` (set LAYERLING_URL if it runs elsewhere; a copy on a NAS also needs LAYERLING_MCP_REMOTE and LAYERLING_MCP_TOKEN on the server).`,
    );
  }
}

async function bridgeGet() {
  const response = await bridgeFetch({}, 10000);
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error || `Layerling bridge returned HTTP ${response.status}`);
  }
  // Another program on that port may answer every address with a page of its own.
  if (!Array.isArray(payload?.editors)) {
    throw notLayerling();
  }
  return payload;
}

function notLayerling() {
  return new Error(`What answers at ${baseUrl} is not Layerling. Start Layerling with "npm run dev", or set LAYERLING_URL to the address it runs at.`);
}

async function bridgeCommand(action, args = {}, defaultTimeoutMs = 15000) {
  const { editorNumber, editorId, timeoutMs, ...params } = args || {};
  let { targetNumber, targetId } = parseEditorTarget({ editorNumber, editorId });

  if (!targetNumber && !targetId) {
    let { editors } = await bridgeGet();
    if (editors.length === 0 && openEditorAutomatically) {
      editors = (await openEditorOnce()).editors;
    }
    if (editors.length === 1) {
      targetNumber = editors[0].editorNumber;
    } else {
      throw new Error(editors.length === 0 ? "No open Layerling editors found" : "Provide editorNumber because multiple Layerling editors are open");
    }
  }

  // Held to what the bridge waits at most (1 s to 13 min, layerlingMcpStore.ts): a negative or endless timeoutMs made
  // AbortSignal.timeout throw, and that read as "Cannot reach Layerling" (Antigravity round 37).
  const commandTimeoutMs = typeof timeoutMs === "number" && Number.isFinite(timeoutMs) ? Math.max(1000, Math.min(timeoutMs, 780000)) : defaultTimeoutMs;
  const response = await bridgeFetch({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "command",
      editorNumber: targetNumber,
      editorId: targetId,
      action,
      params,
      timeoutMs: commandTimeoutMs,
    }),
  }, commandTimeoutMs + 10000);
  const payload = await response.json().catch(() => null);
  // With an editor named, the list was not asked for first, which finds out about another program on that port.
  if (response.ok && typeof payload?.ok !== "boolean") throw notLayerling();
  if (!payload?.ok) {
    throw new Error(payload?.error || `Layerling command failed with HTTP ${response.status}`);
  }
  return payload.data;
}

// The requests layerling_wait_for_notes has handed over, and the notes the agent wrote itself (#1191).
const notesSeen = createNotesSeen();

function flatSettings(toolName, args, kind) {
  const toolProperties = tools.find((tool) => tool.name === toolName).inputSchema.properties;
  return flattenShapeSettings(args, { schema: lookupSettingSchema, toolProperties, kind });
}

/** Nur wenn ein Name nicht stimmt: die Art des Objekts holen, damit die Fehlermeldung seine Einstellungen nennen kann. */
async function kindForUnknownSettings(toolName, args) {
  const toolProperties = tools.find((tool) => tool.name === toolName).inputSchema.properties;
  if (!unknownShapeSettings(args, { schema: lookupSettingSchema, toolProperties }).length) return undefined;
  try {
    const listed = await bridgeCommand("list_objects", { editorNumber: args.editorNumber, editorId: args.editorId });
    return (listed?.objects ?? listed?.shapes ?? []).find((object) => object.id === args.id)?.kind;
  } catch {
    return undefined;
  }
}

async function callTool(name, args) {
  switch (name) {
    case "layerling_list_editors":
      return bridgeGet();
    case "layerling_open_editor":
      return openEditorAndWait({ baseUrl, listEditors: bridgeGet });
    case "layerling_read_scene":
      return bridgeCommand("get_scene", args);
    case "layerling_list_objects":
      return bridgeCommand("list_objects", args);
    case "layerling_select_objects":
      return bridgeCommand("select_objects", args);
    case "layerling_hide_others":
      return bridgeCommand("hide_others", args);
    case "layerling_rename_project":
      return bridgeCommand("rename_project", args);
    case "layerling_delete_objects":
      return bridgeCommand("delete_objects", args);
    case "layerling_move_object":
      return bridgeCommand("move_object", args);
    case "layerling_shape_settings":
      return lookupShapeSettings(lookupSettingSchema, creatableShapeKinds, args?.kinds ?? args?.kind, args?.topics);
    case "layerling_create_shape":
      return bridgeCommand("create_shape", flatSettings(name, args, args?.kind ?? "box"), 60000);
    case "layerling_import_mesh":
      return bridgeCommand("import_mesh", args, 60000);
    case "layerling_update_object":
      return bridgeCommand("update_object", flatSettings(name, args, await kindForUnknownSettings(name, args)), 120000);
    case "layerling_align_objects":
      return bridgeCommand("align_objects", args, 30000);
    case "layerling_match_threads":
      return bridgeCommand("match_threads", args, 120000);
    case "layerling_scale_objects":
      return bridgeCommand("scale_objects", args, 30000);
    case "layerling_lay_flat":
      return bridgeCommand("lay_flat", args, 30000);
    case "layerling_place_on_face":
      return bridgeCommand("place_on_face", args, 30000);
    case "layerling_perforate_face":
      return bridgeCommand("perforate_face", args, 60000);
    case "layerling_thread_insert":
      return bridgeCommand("thread_insert", args, 60000);
    case "layerling_magnet_pocket":
      return bridgeCommand("magnet_pocket", args, 120000);
    case "layerling_drilling_jig":
      return bridgeCommand("drilling_jig", args, 120000);
    case "layerling_sweep_sketch":
      return bridgeCommand("sweep_sketch", args, 60000);
    case "layerling_push_face":
      return bridgeCommand("push_face", args, 60000);
    case "layerling_paint":
      return bridgeCommand("paint_object", args, 120000);
    case "layerling_support_rib":
      return bridgeCommand("support_rib", args, 60000);
    case "layerling_stencil_bridges":
      return bridgeCommand("stencil_bridges", args, 120000);
    case "layerling_mate_faces":
      return bridgeCommand("mate_faces", args, 30000);
    case "layerling_open_group":
      return bridgeCommand("open_group", args);
    case "layerling_close_group":
      return bridgeCommand("close_group", args, 45000);
    case "layerling_add_to_group":
      return bridgeCommand("add_to_group", args, 45000);
    case "layerling_take_out_of_group":
      return bridgeCommand("take_out_of_group", args, 45000);
    case "layerling_group_objects":
      return bridgeCommand("group_objects", args, 30000);
    case "layerling_intersect_objects":
      return bridgeCommand("intersect_objects", args, 30000);
    case "layerling_blend_objects":
      return bridgeCommand("blend_objects", args, 120000);
    case "layerling_hull_objects":
      return bridgeCommand("hull_objects", args, 30000);
    case "layerling_cookie_cutter":
      return bridgeCommand("cookie_cutter", args, 60000);
    case "layerling_make_adapter":
      return bridgeCommand("make_adapter", args, 60000);
    case "layerling_flexi_joints":
      return bridgeCommand("flexi_joints", args, 120000);
    case "layerling_jigsaw_puzzle":
      return bridgeCommand("jigsaw_puzzle", args, 180000);
    case "layerling_make_lid":
      return bridgeCommand("make_lid", args, 120000);
    case "layerling_make_mold":
      return bridgeCommand("make_mold", args, 120000);
    case "layerling_bar_between_points":
      return bridgeCommand("bar_between_points", args);
    case "layerling_make_cable_channel":
      return bridgeCommand("make_cable_channel", args, 120000);
    case "layerling_loft_sketches":
      return bridgeCommand("loft_sketches", args, 130000);
    case "layerling_ungroup_objects":
      return bridgeCommand("ungroup_objects", args);
    case "layerling_boolean_cut":
      return bridgeCommand("boolean_cut", args, 45000);
    case "layerling_separate_parts":
      return bridgeCommand("separate_parts", args, 60000);
    case "layerling_split_objects":
      return bridgeCommand("split_objects", args, args?.pieces > 2 || args?.byColor === true || args?.fitPrinter === true ? 240000 : 90000);
    case "layerling_wrap_around_cylinder":
      return bridgeCommand("wrap_around_cylinder", args, 120000);
    case "layerling_take_rotation_as_zero":
      return bridgeCommand("take_rotation_as_zero", args, 45000);
    case "layerling_texture_surface":
      return bridgeCommand("texture_surface", args, 120000);
    case "layerling_simplify_mesh":
      return bridgeCommand("simplify_mesh", args, 60000);
    case "layerling_make_exact":
      return bridgeCommand("make_exact", args, 260000);
    case "layerling_save_custom_shape":
      return bridgeCommand("save_custom_shape", args, 30000);
    case "layerling_new_design_from_selection":
      return bridgeCommand("new_design_from_selection", args, 30000);
    case "layerling_list_custom_shapes":
      return bridgeCommand("list_custom_shapes", args);
    case "layerling_insert_custom_shape":
      return bridgeCommand("insert_custom_shape", args, 30000);
    case "layerling_delete_custom_shape":
      return bridgeCommand("delete_custom_shape", args);
    case "layerling_list_edges":
      return bridgeCommand("list_edges", args, 30000);
    case "layerling_list_faces":
      return bridgeCommand("list_faces", args, 30000);
    case "layerling_delete_faces":
      return bridgeCommand("delete_faces", args, 90000);
    case "layerling_hollow_object":
      // A large body of many exact parts takes minutes to prepare and hollow (Discussion #2591): the bridge's most by default.
      return bridgeCommand("hollow_object", args, 780000);
    case "layerling_offset_object":
      // A large body of many exact parts takes minutes to prepare and hollow (Discussion #2591): the bridge's most by default.
      return bridgeCommand("offset_object", args, 780000);
    case "layerling_cut_out":
      return bridgeCommand("cut_out", args, 90000);
    case "layerling_break_bricks":
      return bridgeCommand("break_bricks", args, 120000);
    case "layerling_punch":
      return bridgeCommand("punch", args, 90000);
    case "layerling_array_objects":
      return bridgeCommand("array_objects", args, 30000);
    case "layerling_apply_edge_treatment":
      return bridgeCommand("apply_edge_treatment", args, 120000);
    case "layerling_add_moulding":
      return bridgeCommand("add_moulding", args, 120000);
    case "layerling_change_edge_treatment":
      return bridgeCommand("change_edge_treatment", args, 180000);
    case "layerling_inspect_errors":
      return bridgeCommand("inspect_errors", args);
    case "layerling_bundle_objects":
      return bridgeCommand("bundle_objects", args);
    case "layerling_layer_text":
      return bridgeCommand("layer_text", args, 30000);
    case "layerling_text_block":
      return bridgeCommand("text_block", args, 30000);
    case "layerling_clear_history":
      return bridgeCommand("clear_history", args);
    case "layerling_delete_history_steps":
      return bridgeCommand("delete_history_steps", args);
    case "layerling_list_backups":
      return bridgeCommand("list_backups", args);
    case "layerling_open_backup":
      return bridgeCommand("open_backup", args, 60000);
    case "layerling_layer_icon":
      return bridgeCommand("layer_icon", args, 60000);
    case "layerling_reference_image":
      return bridgeCommand("reference_image", args, 60000);
    case "layerling_create_qr_code":
      return bridgeCommand("create_qr_code", args, 60000);
    case "layerling_create_light_letters":
      return bridgeCommand("create_light_letters", args, 180000);
    case "layerling_create_tool_insert":
      return bridgeCommand("create_tool_insert", args, 120000);
    case "layerling_create_sbc_board":
      return bridgeCommand("create_sbc_board", args, 60000);
    case "layerling_create_fan":
      return bridgeCommand("create_fan", args, 60000);
    case "layerling_create_stepper_motor":
      return bridgeCommand("create_stepper_motor", args, 60000);
    case "layerling_create_linear_rail":
      return bridgeCommand("create_linear_rail", args, 60000);
    case "layerling_create_linear_carriage":
      return bridgeCommand("create_linear_carriage", args, 60000);
    case "layerling_create_folding_handle":
      return bridgeCommand("create_folding_handle", args, 60000);
    case "layerling_create_french_cleat":
      return bridgeCommand("create_french_cleat", args, 60000);
    case "layerling_create_energy_chain":
      return bridgeCommand("create_energy_chain", args, 120000);
    case "layerling_measure_section":
      return bridgeCommand("measure_section", args, 30000);
    case "layerling_show_overhangs":
      return bridgeCommand("show_overhangs", args, 30000);
    case "layerling_estimate_print":
      return bridgeCommand("estimate_print", args, 30000);
    case "layerling_check_clearance":
      return bridgeCommand("check_clearance", args, 180000);
    case "layerling_fit_piece":
      return bridgeCommand("fit_piece", args, 180000);
    case "layerling_printer_play":
      return bridgeCommand("printer_play", args, 60000);
    case "layerling_brick_fit_test":
      return bridgeCommand("brick_fit_test", args, 60000);
    case "layerling_pipe_test_rings":
      return bridgeCommand("pipe_test_rings", args, 60000);
    case "layerling_check_print":
      return bridgeCommand("check_print", args, 180000);
    case "layerling_check_layers":
      return bridgeCommand("check_layers", args, 180000);
    case "layerling_final_check": {
      const { editorNumber, editorId, timeoutMs, ...params } = args || {};
      return finalCheck((action, given) => bridgeCommand(action, { editorNumber, editorId, timeoutMs, ...given }, 180000), params);
    }
    case "layerling_split_bolt":
      return bridgeCommand("split_bolt", args, 120000);
    case "layerling_add_reference_points":
      return bridgeCommand("add_reference_points", args);
    case "layerling_list_reference_points":
      return bridgeCommand("list_reference_points", args);
    case "layerling_remove_reference_points":
      return bridgeCommand("remove_reference_points", args);
    case "layerling_add_guide_lines":
      return bridgeCommand("add_guide_lines", args);
    case "layerling_list_guide_lines":
      return bridgeCommand("list_guide_lines", args);
    case "layerling_remove_guide_lines":
      return bridgeCommand("remove_guide_lines", args);
    case "layerling_list_notes":
      return bridgeCommand("list_notes", args);
    case "layerling_wait_for_notes": {
      const { seconds, ...target } = args || {};
      const { timeoutMs, note } = notesWaitOption(seconds);
      const result = await waitForNotes({ listNotes: () => bridgeCommand("list_notes", { ...target, onlyForAi: true }), seen: notesSeen, timeoutMs });
      return note ? { ...result, note } : result;
    }
    case "layerling_add_note": {
      const data = await bridgeCommand("add_note", args);
      notesSeen.mark(data?.added);
      return data;
    }
    case "layerling_update_note": {
      const data = await bridgeCommand("update_note", args);
      notesSeen.mark(data?.updated);
      return data;
    }
    case "layerling_remove_notes":
      return bridgeCommand("remove_notes", args);
    case "layerling_set_section_view":
      return bridgeCommand("set_section_view", args);
    case "layerling_set_history_view":
      return bridgeCommand("set_history_view", args);
    case "layerling_restore_from_history":
      return bridgeCommand("restore_from_history", args);
    case "layerling_show_workplane":
      return bridgeCommand("show_workplane", args);
    case "layerling_focus_mode":
      return bridgeCommand("focus_mode", args);
    case "layerling_view_mode":
      // A film of the turn (Discussion #3031) is drawn picture by picture: minutes with a large design on a slow computer.
      return args?.save ? bridgeCommand("view_mode", args, 600000) : bridgeCommand("view_mode", args);
    case "layerling_detail_level":
      return bridgeCommand("detail_level", args);
    case "layerling_measurements":
      return bridgeCommand("measurements", args);
    case "layerling_measure_angle":
      return bridgeCommand("measure_angle", args, 30000);
    case "layerling_saved_view":
      return bridgeCommand("saved_view", args);
    case "layerling_build_plates":
      return bridgeCommand("build_plates", args);
    case "layerling_export_section_svg":
      return bridgeCommand("export_section_svg", args, 60000);
    case "layerling_sketch_from_section":
      return bridgeCommand("sketch_from_section", args, 60000);
    case "layerling_sketch_from_face":
      return bridgeCommand("sketch_from_face", args, 60000);
    case "layerling_sketch_from_outline":
      return bridgeCommand("sketch_from_outline", args, 60000);
    case "layerling_export_drawing":
      return bridgeCommand("export_drawing", args, 120000);
    case "layerling_export_mesh": {
      // With a path the file is written here, by this server, and the answer carries no file content.
      const { path: outputPath, overwrite, ...rest } = args || {};
      // Left out, null or blank (some clients fill unused fields with ""): the file comes back as base64, as before.
      if (outputPath === undefined || outputPath === null || (typeof outputPath === "string" && !outputPath.trim())) return bridgeCommand("export_mesh", rest, 180000);
      if (typeof outputPath !== "string") throw new Error("path must be a file path string");
      const { target, format } = meshExportTarget(outputPath, rest.format);
      // Before the editor works on it: a big design takes a while.
      await checkTarget(target, overwrite);
      const { base64, ...summary } = (await bridgeCommand("export_mesh", { ...rest, format }, 180000)) || {};
      if (typeof base64 !== "string") throw new Error("The editor sent no file to write");
      const overwritten = await writeTarget(target, Buffer.from(base64, "base64"), overwrite);
      return { ...summary, path: target, overwritten };
    }
    case "layerling_save_project": {
      // The editor packs the project; this server writes it, so the path is one on this computer (#494).
      const { path: outputPath, overwrite, ...rest } = args || {};
      if (typeof outputPath !== "string" || !outputPath.trim()) throw new Error("path is required");
      let target = resolvePath(outputPath.trim());
      if (!/\.lyl$/i.test(target)) target += ".lyl";
      await checkTarget(target, overwrite);
      const { base64, ...summary } = (await bridgeCommand("save_project", rest, 180000)) || {};
      if (typeof base64 !== "string") throw new Error("The editor sent no file to write");
      const overwritten = await writeTarget(target, Buffer.from(base64, "base64"), overwrite);
      return { ...summary, path: target, overwritten };
    }
    case "layerling_open_project": {
      // The counterpart of save_project: this server reads the file, so the path is one on this computer, and the
      // AI never carries the file's content. Only project files are read.
      const { path: inputPath, ...rest } = args || {};
      if (typeof inputPath !== "string" || !inputPath.trim()) throw new Error("path is required");
      const source = resolvePath(inputPath.trim());
      if (!/\.(lyl|skf)$/i.test(source)) throw new Error("path must name a layerling project (.lyl); other files go through layerling_import_file");
      const bytes = await readFile(source).catch((error) => {
        throw new Error(`Could not read ${source}: ${error instanceof Error ? error.message : String(error)}`);
      });
      const data = await bridgeCommand("open_project", { ...rest, fileName: basename(source), base64: bytes.toString("base64") }, 180000);
      return { ...data, path: source };
    }
    case "layerling_list_attachments":
      return bridgeCommand("list_attachments", args);
    case "layerling_get_attachment":
      return bridgeCommand("get_attachment", args, 30000);
    case "layerling_add_attachment":
      return bridgeCommand("add_attachment", args, 30000);
    case "layerling_rename_attachment":
      return bridgeCommand("rename_attachment", args);
    case "layerling_remove_attachment":
      return bridgeCommand("remove_attachment", args);
    case "layerling_import_file":
      return bridgeCommand("import_file", args, 180000);
    case "layerling_add_font":
      return bridgeCommand("add_font", args, 60000);
    case "layerling_list_fonts":
      return bridgeCommand("list_fonts", args);
    case "layerling_set_workplane":
      return bridgeCommand("set_workplane", args);
    case "layerling_capture_image":
      return bridgeCommand("capture_image", args, 30000);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function textContent(value) {
  return {
    type: "text",
    // A command may answer without data; a text block without a text is no valid answer.
    text: typeof value === "string" ? value : JSON.stringify(value ?? null, null, 2),
  };
}

function toolResult(value) {
  if (value?.dataUrl?.startsWith?.("data:image/png;base64,")) {
    return {
      content: [
        textContent({ face: value.face, bytesApprox: value.bytesApprox }),
        {
          type: "image",
          data: value.dataUrl.slice("data:image/png;base64,".length),
          mimeType: "image/png",
        },
      ],
    };
  }
  return { content: [textContent(value)] };
}

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function sendError(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

async function handleMessage(message) {
  if (!message || typeof message !== "object") return;
  const { id, method, params } = message;
  // A message without an id is a notification; JSON-RPC forbids answering it.
  if (id === undefined || id === null) return;
  try {
    if (method === "initialize") {
      sendResult(id, {
        protocolVersion: params?.protocolVersion || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "layerling-mcp", version: "0.1.0" },
      });
      return;
    }
    if (method === "ping") {
      sendResult(id, {});
      return;
    }
    if (method === "tools/list") {
      sendResult(id, { tools });
      return;
    }
    if (method === "tools/call") {
      const name = params?.name;
      if (typeof name !== "string") {
        sendError(id, -32602, "Expected tool name");
        return;
      }
      const result = await callTool(name, params?.arguments || {});
      sendResult(id, toolResult(result));
      return;
    }
    if (method === "resources/list") {
      sendResult(id, { resources: [] });
      return;
    }
    sendError(id, -32601, `Unknown method: ${method}`);
  } catch (error) {
    if (method === "tools/call") {
      sendResult(id, { isError: true, content: [textContent(error instanceof Error ? error.message : String(error))] });
      return;
    }
    sendError(id, -32000, error instanceof Error ? error.message : String(error));
  }
}

function handleLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    void handleMessage(JSON.parse(trimmed));
  } catch (error) {
    sendError(null, -32700, error instanceof Error ? error.message : String(error));
  }
}
process.stdin.setEncoding("utf8");
// The start of a line whose end has not come yet. Only the new piece is searched for a line break: a file sent as text is
// one line of many megabytes, and searching all of it again with every piece held the server up for 7 s at 40 MB.
let pieces = [];
process.stdin.on("data", (chunk) => {
  let start = 0;
  for (let end = chunk.indexOf("\n"); end >= 0; end = chunk.indexOf("\n", start)) {
    pieces.push(chunk.slice(start, end));
    const line = pieces.join("");
    pieces = [];
    start = end + 1;
    handleLine(line);
  }
  if (start < chunk.length) pieces.push(chunk.slice(start));
});
// A last message without a line break after it is still answered when the input ends.
process.stdin.on("end", () => {
  const rest = pieces.join("");
  pieces = [];
  handleLine(rest);
});
