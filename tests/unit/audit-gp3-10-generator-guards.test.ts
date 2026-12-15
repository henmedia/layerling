import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createSectorGeometry } from "@/lib/sectorGeometry";
import { createSlotGeometry } from "@/lib/slotGeometry";
import { createStarGeometry } from "@/lib/starGeometry";
import { createTeardropGeometry } from "@/lib/teardropGeometry";
import { createPortGeometry, PORT_PROFILES } from "@/lib/portGeometry";
import { torusSectionGeometry } from "@/lib/torusGeometry";
import { createSnapFitGeometry } from "@/lib/snapFit";
import { createSpringGeometry } from "@/lib/springGeometry";
import { spiralSpringProfileLoops } from "@/lib/spiralSpringGeometry";
import { createScrewBossGeometry } from "@/lib/screwBoss";
import { createRibGeometry } from "@/lib/rib";
import { createThreadGeometry } from "@/lib/threadGeometry";
import { createSkadisGeometry } from "@/lib/skadisGeometry";

function expectValidGeometry(geo: THREE.BufferGeometry, label: string) {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute | undefined;
  expect(pos, `${label}: position attribute`).toBeDefined();
  expect(pos!.count, `${label}: vertex count`).toBeGreaterThan(0);
  for (let i = 0; i < pos!.count * 3; i += 1) {
    expect(Number.isFinite(pos!.array[i]), `${label}: finite position[${i}]`).toBe(true);
  }
  const norm = geo.getAttribute("normal") as THREE.BufferAttribute | undefined;
  if (norm) {
    for (let i = 0; i < norm.count * 3; i += 1) {
      expect(Number.isFinite(norm.array[i]), `${label}: finite normal[${i}]`).toBe(true);
    }
  }
  geo.dispose();
}

describe("Audit gp3-10: non-finite input guards on M-Z shape generators", () => {
  it("guards NaN inputs without throwing or producing NaN vertices", () => {
    expectValidGeometry(
      createSectorGeometry({ width: NaN, depth: NaN, height: NaN, sectorAngle: NaN, sectorInnerDiameter: NaN, sectorEndRadius: NaN, sides: NaN }),
      "sector",
    );
    expectValidGeometry(
      createSlotGeometry({ width: NaN, depth: NaN, height: NaN, slotEndRatio: NaN }),
      "slot",
    );
    expectValidGeometry(
      createStarGeometry({ width: NaN, depth: NaN, height: NaN, starPoints: NaN, starInnerSize: NaN, starOuterFillet: NaN, starInnerFillet: NaN }),
      "star",
    );
    expectValidGeometry(
      createTeardropGeometry({ width: NaN, depth: NaN, height: NaN, sides: NaN }),
      "teardrop",
    );
    for (const portProfile of PORT_PROFILES) {
      expectValidGeometry(
        createPortGeometry({ width: NaN, depth: NaN, height: NaN, cornerFillet: NaN, portProfile }),
        `port:${portProfile}`,
      );
    }
    expectValidGeometry(torusSectionGeometry(NaN, NaN, NaN, NaN, NaN, NaN, NaN), "torusSection");
    for (const snapFitPart of ["both", "hook", "catch"] as const) {
      expectValidGeometry(
        createSnapFitGeometry({ width: NaN, depth: NaN, height: NaN, snapFitPart }),
        `snapFit:${snapFitPart}`,
      );
    }
    expectValidGeometry(createSpringGeometry({ width: NaN, depth: NaN, height: NaN }), "spring");
    const spiralLoops = spiralSpringProfileLoops({ width: NaN, depth: NaN });
    expect(spiralLoops.length).toBeGreaterThan(0);
    expect(Number.isFinite(spiralLoops[0].x)).toBe(true);
    expect(Number.isFinite(spiralLoops[0].z)).toBe(true);
    expectValidGeometry(createScrewBossGeometry({ width: NaN, depth: NaN, height: NaN }), "screwBoss");
    expectValidGeometry(createRibGeometry({ width: NaN, depth: NaN, height: NaN }), "rib");
    for (const threadRole of ["rod", "screw", "nut", "bore"] as const) {
      expectValidGeometry(
        createThreadGeometry({ width: NaN, depth: NaN, height: NaN, threadRole }),
        `thread:${threadRole}`,
      );
    }
    expectValidGeometry(createSkadisGeometry({ width: NaN, depth: NaN, height: NaN }), "skadis");
  });
});
