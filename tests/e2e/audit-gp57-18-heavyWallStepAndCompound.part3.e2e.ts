import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 3; });
import "./audit-gp57-18-heavyWallStepAndCompound.cases";
