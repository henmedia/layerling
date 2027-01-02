import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 1; });
import "./audit-gp57-18-heavyWallStepAndCompound.cases";
