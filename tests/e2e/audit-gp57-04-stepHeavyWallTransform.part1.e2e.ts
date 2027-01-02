import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 1; });
import "./audit-gp57-04-stepHeavyWallTransform.cases";
