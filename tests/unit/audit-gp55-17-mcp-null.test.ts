import { describe, expect, it } from "vitest";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { runMcpAction } from "./helpers/mcpActionHarness";

// Some assistants send null for every field they do not use: it counts as left out, also where a tool looked only for undefined.
describe("null for a field left out", () => {
  it.each([
    ["create_qr_code", "width"], ["create_sbc_board", "clearance"], ["create_fan", "inletReach"], ["create_linear_rail", "length"], ["create_linear_carriage", "x"], ["create_folding_handle", "width"], ["create_french_cleat", "width"], ["create_drawer_cabinet", "width"],
    ["create_energy_chain", "lengthMm"], ["split_objects", "pieces"], ["push_face", "direction"], ["save_project", "history"], ["focus_mode", "on"], ["show_workplane", "visible"], ["detail_level", "level"], ["printer_play", "play"],
    ["hollow_object", "openWallCell"], ["measure_section", "offset"], ["export_drawing", "drawnBy"], ["build_plates", "perRow"], ["select_objects", "ids"],
  ])("%s takes %s", (action, field) => {
    expect(mcpShapeParams(action, { id: "a", [field]: null })).toEqual({ id: "a" });
  });

  it("stays an answer of its own where it takes something off, and never stands for everything", () => {
    for (const [action, field] of [["layer_text", "cable"], ["change_edge_treatment", "endAmount"], ["remove_reference_points", "ids"], ["remove_guide_lines", "ids"]]) {
      const params = { [field]: null };
      expect(mcpShapeParams(action, params)).toBe(params);
    }
  });

  it("runs the command as without the field", async () => {
    const focus = (params: Record<string, unknown>) => runMcpAction("focus_mode", params, { setFocusModeRef: { current: (on: boolean) => on }, focusModeActiveRef: { current: true } });
    await expect(focus({ on: null })).resolves.toEqual({ on: true });
    await expect(focus({ on: "yes" })).rejects.toThrow("on must be true or false");
  });
});
