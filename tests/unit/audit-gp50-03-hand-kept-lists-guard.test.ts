import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { patchTouchesBodyParameters } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
// @ts-expect-error - plain JS module for MCP bridge
import { shapeSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - plain JS module for MCP bridge
import { bodySettingKeys, settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";

const REPO_ROOT = path.resolve(__dirname, "../..");
const readSource = (rel: string) => readFileSync(path.join(REPO_ROOT, rel), "utf8");

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
}

/** Extracts top-level property names from `export type <name> = { ... }`. */
function extractTypeFields(source: string, typeName: string): string[] {
  const match = new RegExp(`export\\s+(?:type|interface)\\s+${typeName}\\s*(?:=\\s*)?\\{`).exec(source);
  if (!match) throw new Error(`Type ${typeName} not found`);
  let depth = 1;
  let i = match.index + match[0].length;
  while (i < source.length && depth > 0) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") depth -= 1;
    i += 1;
  }
  const body = stripComments(source.slice(match.index + match[0].length, i - 1));
  const fields: string[] = [];
  let brace = 0;
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (brace === 0 && trimmed) {
      const fieldMatch = /^([A-Za-z_][A-Za-z0-9_]*)\??\s*:/.exec(trimmed);
      if (fieldMatch) fields.push(fieldMatch[1]);
    }
    for (const ch of line) {
      if (ch === "{" || ch === "[" || ch === "(") brace += 1;
      else if (ch === "}" || ch === "]" || ch === ")") brace -= 1;
    }
  }
  return fields;
}

/** Extracts the body of a function starting at its header regex. */
function extractFunctionBody(source: string, headerPattern: RegExp): string {
  const match = headerPattern.exec(source);
  if (!match) throw new Error(`Function matching ${headerPattern} not found`);
  const start = source.indexOf("{", match.index + match[0].length - 1);
  if (start < 0) throw new Error(`Opening brace not found for ${headerPattern}`);
  let depth = 1;
  let i = start + 1;
  while (i < source.length && depth > 0) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") depth -= 1;
    i += 1;
  }
  return stripComments(source.slice(start, i));
}

/** Extracts string literals from `const <name> = [ ... ]` or `new Set([ ... ])`. */
function extractStringList(source: string, constName: string): Set<string> {
  const match = new RegExp(`(?:export\\s+)?const\\s+${constName}\\s*=\\s*(?:new\\s+Set(?:<[^>]*>)?\\()?\\[`).exec(source);
  if (!match) throw new Error(`Constant list ${constName} not found`);
  let depth = 1;
  let i = match.index + match[0].length;
  while (i < source.length && depth > 0) {
    if (source[i] === "[") depth += 1;
    else if (source[i] === "]") depth -= 1;
    i += 1;
  }
  const body = stripComments(source.slice(match.index + match[0].length, i - 1));
  return new Set(Array.from(body.matchAll(/"([A-Za-z_][A-Za-z0-9_]*)"/g), (m) => m[1]));
}

function identifiersIn(code: string): Set<string> {
  return new Set(code.match(/\b[A-Za-z_][A-Za-z0-9_]*\b/g) ?? []);
}

/** Names read in a signature, with those of the wheel helper where the signature calls it. */
function signatureFields(source: string, headerPattern: RegExp): Set<string> {
  const fields = identifiersIn(extractFunctionBody(source, headerPattern));
  if (fields.has("wheelSignatureFields")) {
    for (const field of identifiersIn(extractFunctionBody(source, /function wheelSignatureFields\(/))) fields.add(field);
  }
  return fields;
}

function assertListCoverage(
  listName: string,
  requiredFields: Iterable<string>,
  presentFields: Set<string>,
  allowedExceptions: Record<string, string>,
) {
  const missing: string[] = [];
  for (const field of requiredFields) {
    if (!presentFields.has(field) && !(field in allowedExceptions)) {
      missing.push(field);
    }
  }
  expect(missing, `Missing from ${listName}: ${missing.join(", ")}`).toEqual([]);
}

/** Fields on WorkplaneShape that are ephemeral/internal and intentionally omitted from workplaneShapesEqual. */
const WORKPLANE_SHAPES_EQUAL_EXCEPTIONS: Record<string, string> = {
  slopeSpan: "ephemeral internal bore-cutter span created only inside splitBoreTubeParts",
  tClipSeatCut: "ephemeral internal T-Clip cutter wall created only inside splitBoreTubeParts",
  previewOnly: "ephemeral viewport preview flag, never persisted",
  cadMeshDeflection: "cached tessellation tolerance derived from the CAD kernel",
};

/** Settings in MCP_SHAPE_SETTING_KEYS that do not directly change a standalone shape's mesh in shapeGeometrySignature. */
const GEOMETRY_SIGNATURE_EXCEPTIONS: Record<string, string> = {
  archPartSmoothTexture: "only controls wall surface-texture smoothing when placed on a wall",
  gridfinityClipCount: "controls number of separate clip/key pieces generated, not the baseplate mesh",
  gridfinitySwallowtailClearance: "applies to the separate swallowtail key piece, not the baseplate mesh",
  polygonRoof: "card/naming flag on 3-sided polygon, does not alter geometry",
  portClearance: "adjusts width/depth/height when edited, not read during standalone port mesh build",
  tClipSeatWall: "only used when tubeBoreHole cuts a wall in a group",
  towerScale: "scales the other tower* dimensions when edited, not read directly by mesh build",
  tubeBoreHole: "only cuts a bore when grouped with another body",
  taperAngleWidth: "worked into taperTopWidth/taperBottomWidth when set (taperAngle.ts), not read during mesh build",
  taperAngleDepth: "worked into taperTopDepth/taperBottomDepth when set (taperAngle.ts), not read during mesh build",
  // Read indirectly via dedicated helpers called inside shapeGeometrySignature:
  boxFrame: "read via shapeBoxFrame(shape)",
  boxFrameX: "read via shapeBoxFrame(shape)",
  boxFrameY: "read via shapeBoxFrame(shape)",
  boxFrameZ: "read via shapeBoxFrame(shape)",
  boxFrameEven: "read via shapeBoxFrame(shape)",
  boxFrameInnerOwn: "read via shapeBoxFrame(shape)",
  boxFrameInnerRadius: "read via shapeBoxFrame(shape)",
  boxFrameInnerEach: "read via shapeBoxFrame(shape)",
  boxFrameInnerTop: "read via shapeBoxFrame(shape)",
  boxFrameInnerFront: "read via shapeBoxFrame(shape)",
  boxFrameInnerSide: "read via shapeBoxFrame(shape)",
  cornerRelief: "read via shapeCornerReliefDiameter(shape)",
  cylinderAngle: "read via shapeCylinderSlice(shape)",
  drillPointAngle: "read via shapeDrillPointAngle(shape)",
  flareBottom: "read via shapeFlare(shape)",
  flareTop: "read via shapeFlare(shape)",
  flareChamfer: "read via shapeFlare(shape)",
};

/** Settings in MCP_SHAPE_SETTING_KEYS intentionally omitted from tapeShapeTopologyText. */
const TAPE_SIGNATURE_EXCEPTIONS: Record<string, string> = {
  archPartSmoothTexture: "only controls wall surface-texture smoothing, not topology",
  gridfinityClipCount: "only controls generated clip count, not baseplate topology",
  gridfinityLabelColor: "colour/material property, does not change edge topology",
  gridfinitySwallowtailClearance: "applies to separate key piece, not baseplate topology",
  polygonRoof: "card/naming flag, does not change topology",
  portClearance: "adjusts width/depth/height when edited, not read during mesh build",
  tClipSeatWall: "only used when tubeBoreHole cuts a wall in a group",
  towerScale: "scales tower* dimensions when edited, not read directly",
  tubeBoreHole: "only cuts a bore when grouped with another body",
  taperAngleWidth: "worked into taperTopWidth/taperBottomWidth when set (taperAngle.ts), not read during mesh build",
  taperAngleDepth: "worked into taperTopDepth/taperBottomDepth when set (taperAngle.ts), not read during mesh build",
  // Read indirectly via dedicated helpers called inside tapeShapeTopologyText:
  drillPointAngle: "read via shapeDrillPointAngle(shape)",
  flareBottom: "read via shapeFlare(shape)",
  flareTop: "read via shapeFlare(shape)",
  flareChamfer: "read via shapeFlare(shape)",
};

/** Settings in MCP_SHAPE_SETTING_KEYS (for kinds with Save as Default) intentionally excluded from SHAPE_DEFAULT_FIELDS. */
const SHAPE_DEFAULT_FIELDS_EXCEPTIONS: Record<string, string> = {
  // Body deformations apply per instance, not as shape-kind defaults:
  ...Object.fromEntries((bodySettingKeys as string[]).map((k) => [k, "per-instance body deformation, not a shape-kind default"])),
  // Per-instance text, paths, sections, layouts, and card selectors:
  text: "per-instance text string",
  brailleText: "per-instance braille text string",
  gridfinityLabelBackText: "per-instance label text",
  gridfinityLabelFrontText: "per-instance label text",
  gridfinityLabelLeftText: "per-instance label text",
  gridfinityLabelRightText: "per-instance label text",
  hingeAngle: "new hinges intentionally start flat (#1336)",
  bentTubeSegments: "per-instance bend path",
  loftSections: "per-instance middle sections",
  loftThrough: "only applies when per-instance loftSections are present",
  gridfinityCompartmentLabels: "per-instance compartment labels",
  gridfinityCompartmentSplits: "per-instance compartment splits",
  gridfinityDividerPositionsX: "per-instance divider positions",
  gridfinityDividerPositionsZ: "per-instance divider positions",
  gridfinityOpenings: "per-instance wall openings",
  gridfinityOutline: "per-instance custom outline",
  gridfinityPuzzleSides: "per-instance puzzle join sides",
  gridfinityStrip: "per-instance baseplate strip cuts",
  vase: "vase uses its own dedicated settings panel",
  skadisPart: "part selector belongs to individual library cards",
  skadisHookStyle: "holder style carries arm reach inside depth",
  polygonRoof: "card/naming flag on 3-sided polygon",
  vesaSpacing: "handled explicitly in shapeDefaultsFromShape for the 75/100 mm cards",
};

const EDGE_METADATA_FIELDS = [
  "edgeTreatments",
  "edgeTreatmentHistory",
  "edgeResizeMode",
  "cadDisplayEdges",
  "cadDisplayEdgesVersion",
  "cadBrep",
  "cadBrepFrame",
  "cadPrimitiveFrame",
  "sketchPose",
  "cadMeshDeflection",
] as const;

describe("Guard: shape settings present in every hand-kept list", () => {
  const layerlingTs = readSource("apps/web/src/types/layerling.ts");
  const viewportTs = readSource("apps/web/src/components/workplane/viewportShapeObjects.ts");
  const workplaneShapesTs = readSource("apps/web/src/lib/workplaneShapes.ts");
  const shapeDefaultsTs = readSource("apps/web/src/lib/shapeDefaults.ts");
  const historyDescTs = readSource("apps/web/src/lib/historyStepDescription.ts");

  const workplaneShapeFields = extractTypeFields(layerlingTs, "WorkplaneShape");
  const mcpKeys = new Set<string>(MCP_SHAPE_SETTING_KEYS);
  const shapeDefaultFields = extractStringList(shapeDefaultsTs, "SHAPE_DEFAULT_FIELDS");

  it("checks every WorkplaneShape field in workplaneShapesEqual", () => {
    const eqBody = extractFunctionBody(workplaneShapesTs, /export function workplaneShapesEqual\(/);
    assertListCoverage("workplaneShapesEqual", workplaneShapeFields, identifiersIn(eqBody), WORKPLANE_SHAPES_EQUAL_EXCEPTIONS);
  });

  it("checks every MCP setting in shapeGeometrySignature", () => {
    const geomBody = signatureFields(viewportTs, /export function shapeGeometrySignature\(/);
    assertListCoverage("shapeGeometrySignature", mcpKeys, geomBody, GEOMETRY_SIGNATURE_EXCEPTIONS);
  });

  it("checks every MCP setting in tapeShapeTopologyText", () => {
    const tapeBody = signatureFields(viewportTs, /export function tapeShapeTopologyText\(/);
    assertListCoverage("tapeShapeTopologyText", mcpKeys, tapeBody, TAPE_SIGNATURE_EXCEPTIONS);
  });

  it("checks every Save-as-Default-eligible MCP setting in SHAPE_DEFAULT_FIELDS", () => {
    const table = settingKinds as Record<string, string[]>;
    const eligible: string[] = [];
    for (const key of mcpKeys) {
      const kinds = table[key] ?? [];
      const hasDefaultAsset = kinds.some((k) => {
        const real = (k === "cube" ? "box" : k === "roof" ? "polygon" : k) as WorkplaneShape["kind"];
        return shapeDefaultsAsset(real) !== null;
      });
      if (hasDefaultAsset) eligible.push(key);
    }
    assertListCoverage("SHAPE_DEFAULT_FIELDS", eligible, shapeDefaultFields, SHAPE_DEFAULT_FIELDS_EXCEPTIONS);
  });

  it("keeps MCP_SHAPE_SETTING_KEYS and scripts/layerling-mcp-tools.mjs shapeSettingSchema in 1:1 lockstep", () => {
    const schemaKeys = new Set(Object.keys(shapeSettingSchema as Record<string, unknown>));
    assertListCoverage("shapeSettingSchema (scripts/layerling-mcp-tools.mjs)", mcpKeys, schemaKeys, {});
    assertListCoverage("MCP_SHAPE_SETTING_KEYS (apps/web/src/lib/mcpShapeSettings.ts)", schemaKeys, mcpKeys, {});
  });

  it("recognizes every SHAPE_DEFAULT_FIELDS and MCP_SHAPE_SETTING_KEYS entry in patchTouchesBodyParameters", () => {
    const missing: string[] = [];
    for (const key of new Set([...mcpKeys, ...shapeDefaultFields])) {
      if (!patchTouchesBodyParameters({ [key]: 1 } as Partial<WorkplaneShape>)) {
        missing.push(key);
      }
    }
    expect(missing, `Missing from patchTouchesBodyParameters: ${missing.join(", ")}`).toEqual([]);
  });

  it("includes every CAD/edge metadata field in historyStepDescription EDGE_FIELDS", () => {
    const edgeFields = extractStringList(historyDescTs, "EDGE_FIELDS");
    assertListCoverage("EDGE_FIELDS (apps/web/src/lib/historyStepDescription.ts)", EDGE_METADATA_FIELDS, edgeFields, {});
  });
});
