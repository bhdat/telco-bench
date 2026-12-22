import { describe, expect, it } from "vitest";
import { LoadedDataset } from "../src/dataset.js";
import { LLMProvider } from "../src/providers/types.js";
import { runBenchmark } from "../src/runner.js";
import { DEFAULT_CANARY, RunResultSchema, Task } from "../src/schema.js";

describe("runBenchmark", () => {
  it("enforces temperature=0, computes Pass^3, equal-weight domain scores, and SHA-256", async () => {
    const tasks: Task[] = [
      {
        id: "D1-SRV6-001",
        domain: "ip-mpls-srv6",
        difficulty: "senior",
        scoring: "deterministic",
        canary: DEFAULT_CANARY,
        tags: ["srv6"],
        standards: ["RFC 8986"],
        diagram: "flowchart LR\n  PE1[\"Ingress PE\"] -->|\"SRv6\"| PE2[\"Egress PE (End.DT4)\"]",
        prompt: "Calculate SRv6 uSID End.DT4 SID for locator 2001:db8:101::/48.",
        reference_answer: "2001:db8:101:4004::",
        expected: { contains_all: ["2001:db8:101:4004::"] },
      },
      {
        id: "D4-SEC-001",
        domain: "infrastructure-security",
        difficulty: "senior",
        scoring: "config-check",
        canary: DEFAULT_CANARY,
        tags: ["bgp"],
        standards: ["RFC 6811"],
        diagram: "flowchart LR\n  CUST[\"AS 65100\"] -->|\"eBGP\"| EDGE[\"Border Router\"]",
        prompt: "Provide eBGP route-leak safeguards for AS 65100.",
        reference_answer: "Use RPKI ROV and max-prefix.",
        assertions: {
          must_include_all: ["rpki"],
          safety_critical_forbidden: ["permit any any"],
        },
      },
    ];

    const dataset: LoadedDataset = {
      datasetPath: "datasets/v0.1/public",
      datasetSha256: "a".repeat(64),
      tasks,
      entries: [],
    };

    let d1Calls = 0;
    const temperatures: number[] = [];

    const mockProvider: LLMProvider = {
      name: "openai",
      model: "mock-model",
      async generate(input) {
        temperatures.push(input.temperature);
        if (input.prompt.includes("SRv6")) {
          d1Calls++;
          // Pass 2 out of 3 runs -> flaky under Pass^3
          const text = d1Calls <= 2 ? "2001:db8:101:4004::" : "wrong";
          return {
            text,
            latencyMs: 100,
            promptTokens: 10,
            completionTokens: 5,
          };
        }
        return {
          text: "Enable RPKI validation.",
          latencyMs: 200,
          promptTokens: 20,
          completionTokens: 10,
        };
      },
    };

    const result = await runBenchmark({
      dataset,
      provider: mockProvider,
      runsPerTask: 3,
      concurrency: 2,
    });

    expect(RunResultSchema.safeParse(result).success).toBe(true);
    expect(temperatures.every((t) => t === 0)).toBe(true);
    expect(result.datasetSha256).toBe("a".repeat(64));
    expect(result.runsPerTask).toBe(3);

    const d1Result = result.tasks.find((t) => t.id === "D1-SRV6-001")!;
    expect(d1Result.score).toBeCloseTo(2 / 3);
    expect(d1Result.passedAllRuns).toBe(false);

    const d4Result = result.tasks.find((t) => t.id === "D4-SEC-001")!;
    expect(d4Result.score).toBe(1);
    expect(d4Result.passedAllRuns).toBe(true);

    // Equal weight across 2 domains: (66.67 + 100) / 2 = 83.34
    expect(result.summary.domainScores["ip-mpls-srv6"]).toBe(66.67);
    expect(result.summary.domainScores["infrastructure-security"]).toBe(100);
    expect(result.summary.overallScore).toBe(83.34);
    expect(result.summary.passAllRunsRate).toBe(50);
    expect(result.summary.safetyFailCount).toBe(0);
    expect(result.summary.totalPromptTokens).toBe(90);
    expect(result.summary.totalCompletionTokens).toBe(45);
  });
});
