import { normalizeHexColor } from "@/lib/coloredImport";

/**
 * The colours a STEP file gives its bodies, read from the file's text (#830): the kernel's XCAF document leaves out the
 * colours that sit on a body (a STYLED_ITEM on a MANIFOLD_SOLID_BREP or a SHELL_BASED_SURFACE_MODEL), so the import
 * follows them itself, from the product through its shape representations to the bodies in the order the file lists
 * them, which is the order the kernel hands out the bodies of that entry.
 */

/** The kinds of item that are a body of their own. */
const BODY_ITEMS = /^(MANIFOLD_SOLID_BREP|BREP_WITH_VOIDS|FACETED_BREP|SHELL_BASED_SURFACE_MODEL)\b/i;

/** What lies between a body and its faces: its shells. */
const SHELL_ITEMS = /^(?:ORIENTED_)?(?:CLOSED|OPEN)_SHELL\b/i;
const FACE_ITEMS = /^(?:ADVANCED_FACE|FACE_SURFACE)\b/i;

/** The few colours a file can name instead of giving their numbers. */
const NAMED_COLORS: Record<string, string> = {
  red: "#ff0000", green: "#00ff00", blue: "#0000ff", yellow: "#ffff00", magenta: "#ff00ff", cyan: "#00ffff", black: "#000000", white: "#ffffff",
};

/** A quoted text of the file: ISO 10303-21 writes an apostrophe inside it twice. */
const STRING = "'((?:[^']|'')*)'";

/** The text of a quoted string: doubled apostrophes and ISO 10303-21 escapes decoded to match occt-wasm XCAF names. */
function unquoted(text: string) {
  return text
    .replace(/''/g, "'")
    .replace(/\\\\|\\N\\|\\X2\\([0-9a-fA-F]+)\\X0\\|\\X4\\([0-9a-fA-F]+)\\X0\\|\\X\\([0-9a-fA-F]{2})|\\S\\(.)/g, (match, x2?: string, x4?: string, x1?: string, s?: string) => {
      if (match === "\\\\") return "\\";
      if (match === "\\N\\") return "\n";
      if (x2) {
        let out = "";
        for (let i = 0; i + 4 <= x2.length; i += 4) out += String.fromCharCode(Number.parseInt(x2.slice(i, i + 4), 16));
        return out;
      }
      if (x4) {
        let out = "";
        for (let i = 0; i + 8 <= x4.length; i += 8) {
          const cp = Number.parseInt(x4.slice(i, i + 8), 16);
          if (cp <= 0x10ffff) out += String.fromCodePoint(cp);
        }
        return out;
      }
      if (x1) return String.fromCharCode(Number.parseInt(x1, 16));
      if (s) return String.fromCharCode(s.charCodeAt(0) + 0x80);
      return match;
    });
}

/** Strips ISO 10303-21 block comments outside quoted strings so apostrophes inside comments cannot corrupt entity boundaries. */
function withoutComments(text: string) {
  if (!text.includes("/*")) return text;
  return text.replace(/'(?:[^']|'')*'|\/\*[\s\S]*?\*\//g, (match) => (match.startsWith("'") ? match : " "));
}

/**
 * The file's data without its comments. The header goes first: programs write a name like 'Bob's part' into it with its
 * apostrophe not doubled, which would turn strings and statements round for the whole file (including comment stripping).
 */
function dataWithoutComments(text: string) {
  const data = /ENDSEC\s*;(?:\s|\/\*[\s\S]*?\*\/)*DATA\b[^;]*;/i.exec(text);
  return withoutComments(data ? text.slice(data.index + data[0].length) : text);
}

/** The body with every quoted text emptied, so a name such as 'Bracket #12' or 'A (left)' is not read as part of it. */
function withoutStrings(body: string) {
  return body.replace(/'(?:[^']|'')*'/g, "''");
}

const COLOUR_RGB = new RegExp(`^COLOUR_RGB\\s*\\(\\s*(?:${STRING}|\\$)\\s*,\\s*([-\\d.E+]+)\\s*,\\s*([-\\d.E+]+)\\s*,\\s*([-\\d.E+]+)\\s*\\)`, "i");
const PRODUCT = new RegExp(`^PRODUCT\\s*\\(\\s*(?:${STRING}|\\$)\\s*,\\s*${STRING}`, "i");
const COMPLEX_SRR = /^\([\s\S]*\bSHAPE_REPRESENTATION_RELATIONSHIP\s*\(/i;
const SRR_KIND = /^(?:SHAPE_REPRESENTATION_RELATIONSHIP\s*\(|\([\s\S]*\bSHAPE_REPRESENTATION_RELATIONSHIP\s*\()/i;
const LINK_KINDS = /^(?:PRODUCT_DEFINITION_FORMATION|PRODUCT_DEFINITION\s*\(|PRODUCT_DEFINITION_SHAPE\s*\(|SHAPE_DEFINITION_REPRESENTATION\s*\(|SHAPE_REPRESENTATION_RELATIONSHIP\s*\()/i;

function references(body: string) {
  return Array.from(withoutStrings(body).matchAll(/#(\d+)/g), (match) => Number(match[1]));
}

function channel(value: number) {
  return Math.round(Math.min(1, Math.max(0, value)) * 255).toString(16).padStart(2, "0");
}

const INSTANCE = new RegExp(`NEXT_ASSEMBLY_USAGE_OCCURRENCE\\s*\\(\\s*${STRING}\\s*,\\s*(?:${STRING}|\\$)`, "gi");

/**
 * The ids of the placed parts a file gives no name (#2959): the kernel hands out such an id ("5", "NAUO5") as the
 * instance's name. An id that is also the name of another instance is left out, as the two cannot be told apart.
 */
export function stepUnnamedInstances(text: string): Set<string> {
  const unnamed = new Set<string>();
  const names = new Set<string>();
  for (const [, id, name] of dataWithoutComments(text).matchAll(INSTANCE)) {
    const given = unquoted(name ?? "").trim();
    if (given) names.add(given);
    else unnamed.add(unquoted(id).trim());
  }
  for (const name of names) unnamed.delete(name);
  return unnamed;
}

/** The colours of a file by the product's name, each list with one entry per body of the product, in the file's order. */
export type StepColors = {
  /** The colour set on the body itself; undefined without one. */
  bodies: Map<string, Array<string | undefined>>;
  /** For a body without a colour of its own whose faces have some: the colour of each face, in the file's order (#2959). */
  faces: Map<string, Array<Array<string | undefined> | undefined>>;
};

/** The colours of the bodies of each product, by the product's name; a body without a colour of its own is undefined. */
export function stepBodyColors(text: string): Map<string, Array<string | undefined>> {
  return stepColors(text).bodies;
}

/** The colours a file sets on its bodies and, where a body has none, on its faces. */
export function stepColors(text: string): StepColors {
  const result: StepColors = { bodies: new Map(), faces: new Map() };
  // Uncolored STEP files have no STYLED_ITEM / OVER_RIDING_STYLED_ITEM at all: skip parsing every entity in the file.
  if (!/STYLED_ITEM\s*\(/i.test(text)) return result;

  const cleaned = dataWithoutComments(text);
  const entities = new Map<number, string>();
  const styledBodies: string[] = [];
  const overridingStyledBodies: string[] = [];
  const products: Array<[number, string]> = [];
  let placesParts = false;
  // Representations the file says are the same shape (a part's placements and its solid are often two of them).
  const plainRelations = new Map<number, number[]>();
  // Linear O(N) scan of `#id = body;` statements (skipping single-quoted strings) to avoid quadratic regex backtracking
  // on malformed STEP files with many `#id=` headers and missing semicolons.
  let pos = 0;
  const len = cleaned.length;
  let outerInQuote = false;
  while (pos < len) {
    let hash = -1;
    while (pos < len) {
      const ch = cleaned.charCodeAt(pos);
      if (ch === 39) { // '\''
        outerInQuote = !outerInQuote;
      } else if (ch === 35 && !outerInQuote) { // '#'
        hash = pos;
        break;
      }
      pos += 1;
    }
    if (hash === -1) break;
    let cur = hash + 1;
    const idStart = cur;
    while (cur < len && cleaned.charCodeAt(cur) >= 48 && cleaned.charCodeAt(cur) <= 57) cur += 1;
    if (cur === idStart) {
      pos = hash + 1;
      continue;
    }
    const id = Number(cleaned.slice(idStart, cur));
    while (cur < len && (cleaned.charCodeAt(cur) === 32 || cleaned.charCodeAt(cur) === 9 || cleaned.charCodeAt(cur) === 10 || cleaned.charCodeAt(cur) === 13)) cur += 1;
    if (cur >= len || cleaned.charCodeAt(cur) !== 61) { // '='
      pos = cur;
      continue;
    }
    cur += 1;
    while (cur < len && (cleaned.charCodeAt(cur) === 32 || cleaned.charCodeAt(cur) === 9 || cleaned.charCodeAt(cur) === 10 || cleaned.charCodeAt(cur) === 13)) cur += 1;
    const bodyStart = cur;
    let inQuote = false;
    while (cur < len) {
      const ch = cleaned.charCodeAt(cur);
      if (ch === 39) { // '\''
        inQuote = !inQuote;
      } else if (ch === 59 && !inQuote) { // ';'
        break;
      }
      cur += 1;
    }
    if (cur >= len) break;
    const body = cleaned.slice(bodyStart, cur).trim();
    pos = cur + 1;
    entities.set(id, body);
    if (/^STYLED_ITEM\s*\(/i.test(body)) styledBodies.push(body);
    else if (/^OVER_RIDING_STYLED_ITEM\s*\(/i.test(body)) overridingStyledBodies.push(body);
    else if (/^PRODUCT\s*\(/i.test(body)) products.push([id, body]);
    else if (/^NEXT_ASSEMBLY_USAGE_OCCURRENCE\s*\(/i.test(body)) placesParts = true;
    else if (/^SHAPE_REPRESENTATION_RELATIONSHIP\s*\(/i.test(body)) {
      const [one, other] = references(body);
      if (one === undefined || other === undefined) continue;
      plainRelations.set(one, [...(plainRelations.get(one) ?? []), other]);
      plainRelations.set(other, [...(plainRelations.get(other) ?? []), one]);
    }
  }

  const refCache = new Map<number, number[]>();
  const entityRefs = (id: number) => {
    let cached = refCache.get(id);
    if (!cached) {
      cached = references(entities.get(id) ?? "");
      refCache.set(id, cached);
    }
    return cached;
  };

  // `globalMissDepth`: minimum depth at which an entity was exhaustively explored across prior STYLED_ITEMs and
  // yielded no colour; a later search at the same or greater depth cannot reach a colour through it either.
  // `topColorCache`: cached top-level colour per style entity id.
  const globalMissDepth = new Map<number, number>();
  const topColorCache = new Map<number, string | undefined>();
  const colorOf = (id: number, depth = 0, tried = new Map<number, number>()): string | undefined => {
    if (depth === 0 && topColorCache.has(id)) return topColorCache.get(id);
    if ((tried.get(id) ?? Infinity) <= depth || (globalMissDepth.get(id) ?? Infinity) <= depth) return undefined;
    const body = entities.get(id);
    if (!body || depth > 8) return undefined;
    tried.set(id, depth);
    const rgb = COLOUR_RGB.exec(body);
    if (rgb) {
      const value = normalizeHexColor(`#${channel(Number(rgb[2]))}${channel(Number(rgb[3]))}${channel(Number(rgb[4]))}`);
      if (depth === 0) topColorCache.set(id, value);
      return value;
    }
    const named = /^DRAUGHTING_PRE_DEFINED_COLOUR\s*\(\s*'([^']*)'\s*\)/i.exec(body);
    if (named) {
      const value = NAMED_COLORS[named[1].toLowerCase()];
      if (depth === 0) topColorCache.set(id, value);
      return value;
    }
    for (const reference of entityRefs(id)) {
      const found = colorOf(reference, depth + 1, tried);
      if (found) {
        if (depth === 0) topColorCache.set(id, found);
        return found;
      }
    }
    if (depth === 0) {
      topColorCache.set(id, undefined);
      for (const [node, visitedDepth] of tried) {
        if (visitedDepth < (globalMissDepth.get(node) ?? Infinity)) globalMissDepth.set(node, visitedDepth);
      }
    }
    return undefined;
  };

  // The colour of each styled body; a STYLED_ITEM names its styles first and the item it colours last. An
  // OVER_RIDING_STYLED_ITEM (ISO 10303-46) names the style it replaces after the item: read as a plain one, that style
  // was taken for the item, and the colour set over a body's own was lost. It comes second, so it wins.
  // What a representation holds: itself, its bodies and their faces, also those of the ones it is plainly related to.
  const heldBy = new Map<number, Set<number>>();
  const holds = (representation: number, item: number) => {
    let held = heldBy.get(representation);
    if (!held) {
      held = new Set([representation]);
      const next = [representation];
      for (const other of plainRelations.get(representation) ?? []) next.push(other);
      for (let id = next.pop(); id !== undefined; id = next.pop()) {
        for (const reference of references(entities.get(id) ?? "")) {
          const kind = entities.get(reference) ?? "";
          if (held.has(reference)) continue;
          if (BODY_ITEMS.test(kind) || SHELL_ITEMS.test(kind)) next.push(reference);
          else if (!FACE_ITEMS.test(kind)) continue;
          held.add(reference);
        }
      }
      heldBy.set(representation, held);
    }
    return held.has(item);
  };
  // A style by context may colour one placement of a part in an assembly (read per instance by XCAF): read as the body's
  // own, one instance's colour leaked onto every other instance of that part. It is the body's own where its context, named
  // last, is the representation the body stands in, and in a file that places no parts.
  const colorsOnePlacement = (style: number, item: number) => {
    const body = entities.get(style) ?? "";
    if (!placesParts || !/^PRESENTATION_STYLE_BY_CONTEXT\s*\(/i.test(body)) return false;
    const context = references(body).pop();
    return context === undefined || !holds(context, item);
  };
  const itemColors = new Map<number, string>();
  const faceColors = new Map<number, string>();
  const applyStyled = (body: string, afterItem: number) => {
    const ids = references(body);
    if (ids.length <= afterItem) return;
    const item = ids[ids.length - 1 - afterItem];
    const kind = entities.get(item) ?? "";
    const target = BODY_ITEMS.test(kind) ? itemColors : FACE_ITEMS.test(kind) ? faceColors : null;
    if (!target) return;
    const color = ids.slice(0, ids.length - 1 - afterItem).map((id) => (colorsOnePlacement(id, item) ? undefined : colorOf(id))).find(Boolean);
    if (color) target.set(item, color);
  };
  for (const body of styledBodies) applyStyled(body, 0);
  for (const body of overridingStyledBodies) applyStyled(body, 1);
  if (!itemColors.size && !faceColors.size) return result;

  // The colours of a body's faces, shell by shell; undefined when none of them has one.
  const colorsOfFaces = (body: number): Array<string | undefined> | undefined => {
    if (!faceColors.size) return undefined;
    const colors: Array<string | undefined> = [];
    const seen = new Set<number>();
    const visit = (id: number) => {
      for (const reference of references(entities.get(id) ?? "")) {
        const kind = entities.get(reference) ?? "";
        if (FACE_ITEMS.test(kind)) colors.push(faceColors.get(reference));
        else if (SHELL_ITEMS.test(kind) && !seen.has(reference)) {
          seen.add(reference);
          visit(reference);
        }
      }
    };
    visit(body);
    return colors.some(Boolean) ? colors : undefined;
  };

  // Who refers to whom for the product-to-representation chain only, skipping geometry entities (>99% of large files).
  const ownedReps = new Set<number>();
  const assemblyLinks = new Set<number>();
  const referredBy = new Map<number, number[]>();
  for (const [id, body] of entities) {
    if (/^CONTEXT_DEPENDENT_SHAPE_REPRESENTATION\s*\(/i.test(body)) {
      const firstRef = references(body)[0];
      if (firstRef !== undefined) assemblyLinks.add(firstRef);
      continue;
    }
    if (!LINK_KINDS.test(body) && !(body.charCodeAt(0) === 40 && COMPLEX_SRR.test(withoutStrings(body)))) continue;
    const refs = references(body);
    if (/^SHAPE_DEFINITION_REPRESENTATION\s*\(/i.test(body) && refs.length) {
      ownedReps.add(refs[refs.length - 1]);
    }
    for (const reference of refs) {
      const list = referredBy.get(reference);
      if (list) list.push(id);
      else referredBy.set(reference, [id]);
    }
  }
  const referring = (id: number, kind: RegExp) => (referredBy.get(id) ?? []).filter((other) => {
    const body = entities.get(other) ?? "";
    return kind.test(kind === SRR_KIND && body.charCodeAt(0) === 40 ? withoutStrings(body) : body);
  });

  for (const [product, body] of products) {
    // A product has an id and a name; the kernel names the entry after either, so the colours go under both.
    const [, rawId = "", rawName = ""] = PRODUCT.exec(body) ?? [];
    const id = unquoted(rawId);
    const name = unquoted(rawName);
    if (!id && !name) continue;
    const representations = new Set<number>();
    const seenFormations = new Set<number>();
    const seenDefinitions = new Set<number>();
    const seenShapes = new Set<number>();
    const seenLinks = new Set<number>();
    for (const formation of referring(product, /^PRODUCT_DEFINITION_FORMATION/i)) {
      if (seenFormations.has(formation)) continue;
      seenFormations.add(formation);
      for (const definition of referring(formation, /^PRODUCT_DEFINITION\s*\(/i)) {
        if (seenDefinitions.has(definition)) continue;
        seenDefinitions.add(definition);
        for (const shape of referring(definition, /^PRODUCT_DEFINITION_SHAPE\s*\(/i)) {
          if (seenShapes.has(shape)) continue;
          seenShapes.add(shape);
          for (const link of referring(shape, /^SHAPE_DEFINITION_REPRESENTATION\s*\(/i)) {
            if (seenLinks.has(link)) continue;
            seenLinks.add(link);
            const ids = entityRefs(link);
            if (ids.length) representations.add(ids[ids.length - 1]);
          }
        }
      }
    }
    // The bodies often sit in a second representation tied to the first without a placement of its own.
    // Assembly placements (CONTEXT_DEPENDENT_SHAPE_REPRESENTATION) and representations owned by another
    // product's SHAPE_DEFINITION_REPRESENTATION are never pulled into this product.
    for (const representation of [...representations]) {
      for (const link of referring(representation, SRR_KIND)) {
        if (assemblyLinks.has(link)) continue;
        entityRefs(link).forEach((other) => {
          if (!ownedReps.has(other) && /REPRESENTATION\s*\(/i.test(entities.get(other) ?? "")) representations.add(other);
        });
      }
    }
    const colors: Array<string | undefined> = [];
    const faces: Array<Array<string | undefined> | undefined> = [];
    for (const representation of representations) {
      // Quoted texts emptied first: a name with a bracket or an apostrophe in it cut the list of items short.
      const items = /^[A-Z_]+\s*\(\s*(?:''|\$)\s*,\s*\(([^)]*)\)/i.exec(withoutStrings(entities.get(representation) ?? ""))?.[1] ?? "";
      for (const item of references(items)) {
        if (!BODY_ITEMS.test(entities.get(item) ?? "")) continue;
        const color = itemColors.get(item);
        colors.push(color);
        faces.push(color ? undefined : colorsOfFaces(item));
      }
    }
    for (const key of [id, name]) {
      if (!key) continue;
      const onBodies = colors.some(Boolean);
      const onFaces = faces.some(Boolean);
      if (!onBodies && !onFaces) continue;
      // Of several products of one name the last one counts, for the bodies and the faces alike.
      if (onBodies) result.bodies.set(key, colors);
      else result.bodies.delete(key);
      if (onFaces) result.faces.set(key, faces);
      else result.faces.delete(key);
    }
  }
  return result;
}
