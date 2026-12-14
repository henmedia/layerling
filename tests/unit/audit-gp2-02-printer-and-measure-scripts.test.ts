import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PRINTERS, vendorMachines } from "../../scripts/orca-profiles.mjs";

const root = path.resolve(__dirname, "../..");

describe("audit gp2-02: printer profile and main-thread measurement scripts", () => {
  it("throws a clean cyclic-inherits error instead of overflowing the call stack in vendorMachines", () => {
    const work = mkdtempSync(path.join(tmpdir(), "orca-cycle-"));
    try {
      const machineDir = path.join(work, "Acme", "machine");
      mkdirSync(machineDir, { recursive: true });
      writeFileSync(path.join(machineDir, "a.json"), JSON.stringify({ name: "A", inherits: "B" }));
      writeFileSync(path.join(machineDir, "b.json"), JSON.stringify({ name: "B", inherits: "A" }));

      expect(() => vendorMachines(work, "Acme")).toThrow(/cyclic inherits/);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });

  it("reports an existing printer whose OrcaSlicer plate became unreadable instead of silently dropping it", () => {
    const work = mkdtempSync(path.join(tmpdir(), "orca-check-"));
    try {
      const vendors = [...new Set(PRINTERS.map(([v]) => v))];
      for (const vendor of vendors) {
        mkdirSync(path.join(work, "resources", "profiles", vendor, "machine"), { recursive: true });
      }
      // Give Bambu Lab A1 mini an L-shaped / unreadable bed polygon so plateOf() returns null.
      writeFileSync(
        path.join(work, "resources", "profiles", "BBL", "machine", "a1-mini.json"),
        JSON.stringify({
          name: "Bambu Lab A1 mini 0.4 nozzle",
          printer_model: "Bambu Lab A1 mini",
          printer_variant: "0.4",
          instantiation: "true",
          printable_area: ["0x0", "180x0", "180x100", "100x100", "100x180", "0x180"],
          printable_height: "180",
        }),
      );

      const res = spawnSync(process.execPath, [path.join(root, "scripts/check-printer-updates.mjs"), "--json", work], {
        encoding: "utf8",
      });
      expect(res.status, res.stderr).toBe(0);
      const report = JSON.parse(res.stdout) as {
        changed: Array<{ vendor: string; model: string; to: string }>;
      };
      expect(report.changed).toContainEqual(
        expect.objectContaining({ vendor: "Bambu Lab", model: "Bambu Lab A1 mini", to: "unreadable plate" }),
      );
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });

  it("ensures PROFILE_DIR and JSON_OUT parent directories exist in measure-main-thread.mjs", () => {
    const check = spawnSync(process.execPath, ["--check", path.join(root, "scripts/measure-main-thread.mjs")], {
      encoding: "utf8",
    });
    expect(check.status, check.stderr).toBe(0);
    const src = readFileSync(path.join(root, "scripts/measure-main-thread.mjs"), "utf8");
    expect(src).toContain("mkdirSync(PROFILE_DIR, { recursive: true })");
    expect(src).toContain("mkdirSync(dirname(JSON_OUT), { recursive: true })");
  });
});
