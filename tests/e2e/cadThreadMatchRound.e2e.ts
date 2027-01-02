import { describe, it } from "vitest";
import { checkThreadMatch, THREAD_MATCH_TITLE, type ThreadMatchCase } from "./helpers/threadMatchCases";

// The round profile takes the kernel longer than all the others: a file of its own runs beside them.
describe("planThreadMatch verified with OCCT boolean intersections", () => {
  const matchCases: ThreadMatchCase[] = [
    { name: "Round 0.3 clearance", profile: "round", clearance: 0.3 },
  ];

  it.each(matchCases)(THREAD_MATCH_TITLE, checkThreadMatch);
});
