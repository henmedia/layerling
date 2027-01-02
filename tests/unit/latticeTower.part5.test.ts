import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 5; });
import "./latticeTower.cases";
