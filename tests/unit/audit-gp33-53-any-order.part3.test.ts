import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 3; });
import "./audit-gp33-53-any-order.cases";
