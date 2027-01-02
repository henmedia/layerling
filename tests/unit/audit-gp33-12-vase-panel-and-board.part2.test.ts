// @vitest-environment jsdom
import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 2; });
import "./audit-gp33-12-vase-panel-and-board.cases";
