import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/*
 * Builds apps/web/src/lib/printerPresets.generated.ts - the build plates the
 * workspace settings offer - mostly from OrcaSlicer's printer profiles.
 *
 * OrcaSlicer ships a profile for nearly every current FDM printer, maintained
 * together with the vendors, and the numbers in it are the ones a design is
 * later sliced with. Only the printers in PRINTERS (orca-profiles.mjs) are taken
 * over: the list is meant to cover the machines people actually own, not every
 * variant. check-printer-updates.mjs says which ones OrcaSlicer has that it lacks.
 *
 *   node scripts/generate-printer-presets.mjs [path/to/OrcaSlicer]
 *
 * Without a path the script fetches the profiles itself (a sparse clone of
 * resources/profiles only). OrcaSlicer is AGPL-3.0, like layerling.
 */

import { PRINTERS, VENDOR_LABELS, bedFromArea, orcaCheckout, slug, vendorMachines } from "./orca-profiles.mjs";

const repositoryRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(repositoryRoot, "apps/web/src/lib/printerPresets.generated.ts");

/**
 * The strips along the sides of a two-nozzle plate that one nozzle alone reaches (Discussion #3280), from the area of
 * each nozzle the profile gives, the left one first. Nothing for a printer whose nozzles reach the same.
 */
function nozzleAreasOf(profile) {
  const areas = profile.extruder_printable_area;
  if (!Array.isArray(areas) || areas.length !== 2) return {};
  const span = (area) => {
    const xs = String(area).split(",").map((point) => Number(point.split("x")[0]));
    return { min: Math.min(...xs), max: Math.max(...xs) };
  };
  const [first, second] = areas.map(span);
  const left = Math.max(0, second.min - first.min);
  const right = Math.max(0, second.max - first.max);
  return left > 0 || right > 0 ? { nozzleAreas: { left, right } } : {};
}

const { root, cleanup } = orcaCheckout(process.argv[2]);
try {
  const profilesRoot = join(root, "resources", "profiles");
  const commit = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim() || "unknown";
  const machinesByVendor = new Map();
  const presets = PRINTERS.map(([vendor, model]) => {
    if (!machinesByVendor.has(vendor)) machinesByVendor.set(vendor, vendorMachines(profilesRoot, vendor));
    const candidates = machinesByVendor.get(vendor).filter((profile) =>
      profile.printer_model === model && String(profile.instantiation ?? "true").toLowerCase() === "true");
    // The standard 0.4 mm nozzle; a profile without a variant is the only one.
    const profile = candidates.find((candidate) => String(candidate.printer_variant) === "0.4")
      ?? candidates.find((candidate) => candidate.printer_variant === undefined);
    if (!profile) throw new Error(`${model}: no 0.4 mm profile in OrcaSlicer's ${vendor} folder`);
    const { width, depth, round } = bedFromArea(profile.printable_area ?? [], model);
    const height = Number(profile.printable_height);
    if (!Number.isFinite(height) || height <= 0) throw new Error(`${model}: no printable_height`);
    const vendorLabel = VENDOR_LABELS[vendor] ?? vendor;
    return {
      id: slug(model),
      vendor: vendorLabel,
      model: model.startsWith(`${vendorLabel} `) ? model.slice(vendorLabel.length + 1) : model,
      width,
      depth,
      height,
      ...(round ? { round } : {}),
      ...nozzleAreasOf(profile),
    };
  });

  // Not in OrcaSlicer's profiles yet; should it come there, its own entry wins and this one is left out.
  if (!presets.some((preset) => preset.id === "ultimaker-s3")) presets.push({ id: "ultimaker-s3", vendor: "UltiMaker", model: "S3", width: 230, depth: 190, height: 200 });
  // The CORE One INDX, the CORE One with Prusa's tool changer: a smaller plate than the CORE One (Discussion #1648). Next to its
  // siblings in the list.
  if (!presets.some((preset) => preset.id === "prusa-core-one-indx")) {
    const after = presets.findIndex((preset) => preset.id === "prusa-core-one-l");
    presets.splice(after < 0 ? presets.length : after + 1, 0, { id: "prusa-core-one-indx", vendor: "Prusa", model: "CORE One INDX", width: 248, depth: 205, height: 270 });
  }
  // The H3C, Bambu Lab's tool changer: not in OrcaSlicer's profiles yet; Bambu Lab gives the same build volume as the H2C's
  // (asked for over the contact form, 21.11.2026). Next to the H2C in the list.
  if (!presets.some((preset) => preset.id === "bambu-lab-h3c")) {
    const after = presets.findIndex((preset) => preset.id === "bambu-lab-h2c");
    presets.splice(after < 0 ? presets.length : after + 1, 0, { id: "bambu-lab-h3c", vendor: "Bambu Lab", model: "H3C", width: 330, depth: 320, height: 325 });
  }
  // The P3C, Bambu Lab's smaller tool changer: not in OrcaSlicer's profiles yet; build volume as Bambu Lab gives it
  // (Discussion #2322). Next to the P2S in the list.
  if (!presets.some((preset) => preset.id === "bambu-lab-p3c")) {
    const after = presets.findIndex((preset) => preset.id === "bambu-lab-p2s");
    presets.splice(after < 0 ? presets.length : after + 1, 0, { id: "bambu-lab-p3c", vendor: "Bambu Lab", model: "P3C", width: 256, depth: 256, height: 260 });
  }

  const lines = presets.map((preset) => `  ${JSON.stringify(preset)},`);
  const source = `// Generated by scripts/generate-printer-presets.mjs - do not edit by hand.
// Source: OrcaSlicer resources/profiles (AGPL-3.0), commit ${commit}.
// UltiMaker S3: https://ultimaker.com/de/3d-printers/s-series/ultimaker-s3/
// Prusa CORE One INDX: plate as its owner gave it in Discussion #1648.
// Bambu Lab H3C: https://bambulab.com/en/support/buying-guide
// Bambu Lab P3C: https://bambulab.com/en-us/p3c/faq
// Build plate width x depth and maximum print height in millimetres, for the
// printer's standard 0.4 mm nozzle profile. A round plate (a delta printer's)
// is as wide and deep as its diameter. nozzleAreas are the strips at the left
// and right edge that only the left or only the right of two nozzles reaches.

export type PrinterPreset = {
  id: string;
  vendor: string;
  model: string;
  width: number;
  depth: number;
  height: number;
  round?: boolean;
  nozzleAreas?: { left: number; right: number };
};

export const PRINTER_PRESETS_SOURCE = ${JSON.stringify(`OrcaSlicer ${commit.slice(0, 7)}`)};

export const PRINTER_PRESETS: readonly PrinterPreset[] = [
${lines.join("\n")}
];
`;
  writeFileSync(OUT, source);
  console.log(`[printers] ${presets.length} printers written to ${relative(repositoryRoot, OUT)}`);
} finally {
  cleanup();
}
