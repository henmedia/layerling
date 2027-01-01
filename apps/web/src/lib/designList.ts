/*
 * The list of the designs as a CSV file (Discussion #2763): a table of one's own designs in a spreadsheet, with the
 * columns layerling knows about. What it does not know (material, print time) is filled in there.
 */

import { compareNames, comparePaths } from "@/lib/nameOrder";

export type DesignListRow = {
  name: string;
  /** The folder's path, "" at the top. */
  folder: string;
  createdAt: number;
  updatedAt: number;
  shapes: number;
  plates: number;
  /** The names given to plates; a plate without one is left out. */
  plateNames: readonly string[];
  description: string;
};

export type DesignListHeaders = Record<keyof DesignListRow, string>;

const COLUMNS: ReadonlyArray<keyof DesignListRow> = ["name", "folder", "createdAt", "updatedAt", "shapes", "plates", "plateNames", "description"];

/** Excel splits a CSV at the list separator of the computer: a semicolon where the decimal sign is a comma. */
export function csvSeparator(locale?: string): "," | ";" {
  try {
    return new Intl.NumberFormat(locale).format(1.5).includes(",") ? ";" : ",";
  } catch {
    return ",";
  }
}

/** 2026-12-16 14:05, in the computer's own time: read as a date by spreadsheets and sorted right as text. */
function dateText(time: number): string {
  const date = new Date(time);
  if (!Number.isFinite(date.getTime())) return "";
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

/**
 * One cell. A text beginning like a formula would be calculated by the spreadsheet (a design called "=2+2", or a
 * description from a file someone else made), so it gets an apostrophe in front, which keeps it text.
 */
function cell(value: string, separator: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return safe.includes(separator) || /["\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** The whole file, with a byte order mark so that Excel reads umlauts and other letters as UTF-8. */
export function designListCsv(rows: readonly DesignListRow[], headers: DesignListHeaders, separator: "," | ";"): string {
  const sorted = [...rows].sort((a, b) => comparePaths(a.folder, b.folder) || compareNames(a.name, b.name));
  const lines = [
    COLUMNS.map((column) => cell(headers[column], separator)),
    ...sorted.map((row) => [
      cell(row.name, separator),
      cell(row.folder, separator),
      dateText(row.createdAt),
      dateText(row.updatedAt),
      String(row.shapes),
      String(row.plates),
      cell(row.plateNames.filter(Boolean).join(", "), separator),
      cell(row.description, separator),
    ]),
  ];
  return `﻿${lines.map((line) => line.join(separator)).join("\r\n")}\r\n`;
}
