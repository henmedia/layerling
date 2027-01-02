import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 2; });
import "./audit-gp57-18-heavyWallStepAndCompound.cases";
