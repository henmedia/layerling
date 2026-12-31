/**
 * A stand-in for React's JSX runtime, used only for ShapeInspector while the catalogue reads it: it builds the same
 * elements and, between recordRows' start and end, notes the rows (lists, numbers, switches, checkboxes and the hint
 * under them) with their names and limits.
 */
import * as dev from "react/jsx-dev-runtime";

export type RecordedRow = {
  label: string;
  kind: "number" | "switch" | "choice" | "text";
  value: unknown;
  min?: number;
  max?: number;
  typedMax?: number;
  options?: { value: string; label: string }[];
  hint: string;
};

let rows: RecordedRow[] | null = null;
/** Lines that are about the whole card, not about the row above them (cards.ts fills it). */
export const cardWideHints = new Set<string>();

type Props = Record<string, unknown> & { children?: unknown };
type Element = { type: unknown; props: Props };

const text = (node: unknown): string =>
  typeof node === "string" || typeof node === "number" ? String(node)
    : Array.isArray(node) ? node.map(text).join("")
      : node && typeof node === "object" && "props" in node ? text((node as Element).props.children) : "";

function note(type: unknown, props: Props) {
  if (!rows) return;
  const name = typeof type === "function" ? type.name : type;
  const hint = typeof props.hint === "string" ? props.hint : "";
  const label = String(props.label ?? "");
  if (name === "SelectProperty") rows.push({ label, kind: "choice", value: props.value, options: props.options as RecordedRow["options"], hint });
  else if (name === "RangeProperty" || name === "CompactMeasureField") rows.push({ label, kind: "number", value: props.value, min: props.min as number, max: props.max as number, typedMax: props.typedMax as number | undefined, hint });
  else if (name === "ToggleProperty") rows.push({ label, kind: "switch", value: props.value, hint });
  else if (name === "label") {
    const children = [props.children].flat() as Element[];
    const box = children.find((child) => child?.type === "input" && child.props.type === "checkbox");
    if (box) rows.push({ label: text(children).trim(), kind: "switch", value: box.props.checked, hint: "" });
  } else if (name === "p" && props.className === "name-tag-hint") {
    // The line under a row is that row's hint.
    const last = rows.at(-1);
    const line = text(props.children).trim();
    if (last && !last.hint && !cardWideHints.has(line)) last.hint = line;
  }
}

export function jsxDEV(type: unknown, props: Props, ...rest: unknown[]) {
  note(type, props);
  return (dev.jsxDEV as (...args: unknown[]) => unknown)(type, props, ...rest);
}

export const jsx = jsxDEV;
export const jsxs = jsxDEV;
export const Fragment = dev.Fragment;

export function recordRows(render: () => void): RecordedRow[] {
  rows = [];
  try {
    render();
    // A switch notes itself and then the checkbox it draws: the first of the two has the hint.
    return rows.filter((row, index, all) => all.findIndex((other) => other.kind === row.kind && other.label === row.label) === index);
  } finally {
    rows = null;
  }
}
