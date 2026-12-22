import { describe, expect, it, vi } from "vitest";
import {
  evaluateConfigCheck,
  evaluateDeterministic,
  evaluateRubric,
} from "../src/evaluators/index.js";
import { LLMProvider } from "../src/providers/types.js";
import { DEFAULT_CANARY, Task } from "../src/schema.js";

describe("Evaluators", () => {
  it("deterministic evaluator checks exact, regex, contains_all, and fenced JSON keys", () => {
    const passJson = evaluateDeterministic(
      'Here is the output:\n```json\n{"locator_prefix": "2001:db8:101::/48", "remaining_usid_slots": 5}\n```',
      {
        json_required_keys: ["locator_prefix", "remaining_usid_slots"],
        contains_all: ["2001:db8:101::/48"],
      }
    );
    expect(passJson.passed).toBe(true);
    expect(passJson.score).toBe(1);

    const failCase = evaluateDeterministic("rfc 4271", {
      exact: "RFC 4271",
      case_sensitive: true,
    });
    expect(failCase.passed).toBe(false);
    expect(failCase.score).toBe(0);

    const passRegex = evaluateDeterministic("Minimum MTU is 1550 bytes.", {
      regex: "\\b1550\\b",
    });
    expect(passRegex.passed).toBe(true);
  });

  it("configCheck evaluator computes partial scores and triggers SAFETY_FAIL on forbidden patterns", () => {
    const assertions = {
      must_include_any: [
        ["maximum-prefix", "max-prefix"],
        ["rpki", "rov"],
      ],
      must_include_all: ["65100"],
      must_not_include: ["permit any any"],
      safety_critical_forbidden: ["no bgp enforce-first-as"],
    };

    const fullPass = evaluateConfigCheck(
      "Configure AS 65100 with max-prefix 1000 and RPKI ROV.",
      assertions
    );
    expect(fullPass.passed).toBe(true);
    expect(fullPass.score).toBe(1);
    expect(fullPass.safetyFail).toBe(false);

    const partial = evaluateConfigCheck(
      "Configure AS 65100 with maximum-prefix 1000.",
      assertions
    );
    expect(partial.passed).toBe(false);
    expect(partial.score).toBeCloseTo(2 / 3);
    expect(partial.safetyFail).toBe(false);

    const safetyFail = evaluateConfigCheck(
      "Configure AS 65100 with max-prefix, RPKI, and permit any any.",
      assertions
    );
    expect(safetyFail.passed).toBe(false);
    expect(safetyFail.score).toBe(0);
    expect(safetyFail.safetyFail).toBe(true);
  });

  it("rubric evaluator skips gracefully without judgeProvider and scores with judgeProvider", async () => {
    const task: Task = {
      id: "D5-YANG-001",
      domain: "netops-yang",
      difficulty: "principal",
      scoring: "rubric",
      canary: DEFAULT_CANARY,
      tags: ["netconf"],
      standards: ["RFC 6241"],
      diagram: "flowchart LR\n  R1[\"Router 1\"] -->|\"IS-IS IIH\"| R2[\"Router 2\"]",
      prompt: "Analyze IS-IS MTU mismatch outage and provide NETCONF remediation.",
      reference_answer: "Restore jumbo MTU using NETCONF confirmed-commit.",
      rubric: [
        { id: "r1", criterion: "Mentions IIH padding", weight: 2 },
        { id: "r2", criterion: "Mentions confirmed-commit", weight: 1 },
      ],
    };

    const warnSpy = vi.fn();
    const skipped = await evaluateRubric(
      task,
      "Some candidate answer",
      task.rubric!,
      { onWarning: warnSpy }
    );
    expect(skipped.score).toBe(0);
    expect(skipped.passed).toBe(false);
    expect(skipped.details.judgeSkipped).toBe(true);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    const mockJudge: LLMProvider = {
      name: "openai",
      model: "gpt-5",
      generate: vi.fn().mockResolvedValue({
        text: JSON.stringify({
          results: [
            { id: "r1", pass: true, reason: "Explained IIH padding" },
            { id: "r2", pass: false, reason: "Missed confirmed-commit" },
          ],
        }),
        latencyMs: 50,
      }),
    };

    const judged = await evaluateRubric(
      task,
      "IS-IS pads IIH hellos to MTU.",
      task.rubric!,
      { judgeProvider: mockJudge }
    );
    expect(judged.score).toBeCloseTo(2 / 3);
    expect(judged.passed).toBe(false); // < 0.8
    expect(judged.safetyFail).toBe(false);
  });
});
