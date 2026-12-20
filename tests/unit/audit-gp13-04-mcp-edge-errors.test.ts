import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";
import {
  CAD_WORKER_RESTARTED_MESSAGE,
  HOLE_CUT_FAILED_MESSAGE,
  MESH_FACES_TIME_UP_MESSAGE,
  VARIABLE_FILLET_ONE_EDGE_MESSAGE,
  cadModifierUserErrorMessage,
} from "@/lib/cadModifierRuntime";
import { TREATMENT_LOST_FACES_MESSAGE } from "@/lib/cadLostFaces";
import { CONCAVE_FILLET_STRAIGHT_MESSAGE } from "@/lib/cadConcaveFillet";
import { tightBendMessage } from "@/lib/cadTightBends";

describe("MCP edge-tool error translation matches the edge panel (Audit gp13-04)", () => {
  afterEach(() => setLanguage("en"));

  const RAW_EDGE_ERRORS = [
    "The chosen size creates invalid or overlapping edge geometry",
    TREATMENT_LOST_FACES_MESSAGE,
    HOLE_CUT_FAILED_MESSAGE,
    "The group has no solid body to modify",
    "Edge preparation timed out",
    "The edge preview timed out",
    "Select at least one highlighted edge",
    VARIABLE_FILLET_ONE_EDGE_MESSAGE,
    CONCAVE_FILLET_STRAIGHT_MESSAGE,
    "outward fillet or chamfer needs a flat face",
    "outward fillet or chamfer cannot be built",
    "filletConcave: the scoop would cross itself",
    "filletConcave: edge 0 does not lie between two faces",
    "filletConcave: the radius is too small",
    "filletConcave: could not sweep",
    CAD_WORKER_RESTARTED_MESSAGE,
    "The CAD worker could not start",
    tightBendMessage(1.25),
    "Selected edges cannot be filleted together at this size",
    "Selected edges cannot be chamfered together at this size",
    "The CAD kernel could not complete this edge treatment",
    "The mesh could not be converted into a closed CAD solid",
    "The CAD kernel hit a memory fault and reset",
    "The CAD kernel ran out of room and was restarted",
    MESH_FACES_TIME_UP_MESSAGE,
  ];

  it("translates every edge-tool error in de, fr, ja and ar the same way as cadModifierUserErrorMessage", async () => {
    for (const lang of ["de", "fr", "ja", "ar"] as const) {
      await setLanguage(lang);
      for (const raw of RAW_EDGE_ERRORS) {
        expect(localizedError(raw), `${lang}: ${raw}`).toBe(cadModifierUserErrorMessage(raw));
      }
    }
  });
});
