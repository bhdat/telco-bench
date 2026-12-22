import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  computeDatasetSha256,
  DatasetValidationError,
  loadDataset,
} from "../src/dataset.js";
import {
  CANARY_PREFIX,
  DEFAULT_CANARY,
  DOMAINS,
  TaskSchema,
} from "../src/schema.js";
import { evaluateTaskResponse } from "../src/evaluators/index.js";

describe("TaskSchema & dataset loader", () => {
  it("accepts valid deterministic, config-check, and rubric tasks", () => {
    const det = TaskSchema.safeParse({
      id: "D1-BGP-001",
      domain: "ip-mpls-srv6",
      difficulty: "senior",
      scoring: "deterministic",
      canary: DEFAULT_CANARY,
      tags: ["bgp"],
      diagram: "flowchart LR\n  A[\"AS 65001\"] -->|\"eBGP\"| B[\"AS 65002\"]",
      prompt: "Explain the exact AS path prepending behavior for RFC 4271.",
      reference_answer: "RFC 4271 section 9.1.2.2",
      expected: { contains_all: ["RFC 4271"] },
    });
    expect(det.success).toBe(true);

    const cfg = TaskSchema.safeParse({
      id: "D4-SEC-099",
      domain: "infrastructure-security",
      difficulty: "principal",
      scoring: "config-check",
      canary: `${CANARY_PREFIX}:custom`,
      tags: ["rpki"],
      diagram: "flowchart LR\n  CUST[\"AS 65100\"] -->|\"eBGP\"| EDGE[\"Border Router\"]",
      prompt: "Configure RPKI ROV on an eBGP border router peering with AS 65100.",
      reference_answer: "Enable RPKI ROV and maximum-prefix.",
      assertions: {
        must_include_any: [["rpki", "rov"]],
        safety_critical_forbidden: ["permit any any"],
      },
    });
    expect(cfg.success).toBe(true);

    const rub = TaskSchema.safeParse({
      id: "D5-RCA-002",
      domain: "netops-yang",
      difficulty: "senior",
      scoring: "rubric",
      canary: DEFAULT_CANARY,
      tags: ["netconf"],
      diagram: "flowchart LR\n  R1[\"Router 1\"] -->|\"IS-IS IIH\"| R2[\"Router 2\"]",
      prompt: "Perform root cause analysis on the IS-IS MTU mismatch outage.",
      reference_answer: "IS-IS IIH hellos are padded to interface MTU.",
      rubric: [{ id: "c1", criterion: "Mentions IIH padding", weight: 1 }],
    });
    expect(rub.success).toBe(true);
  });

  it("rejects missing canary prefix, invalid id, and missing scoring blocks", () => {
    const badCanary = TaskSchema.safeParse({
      id: "D1-BGP-001",
      domain: "ip-mpls-srv6",
      difficulty: "associate",
      scoring: "deterministic",
      canary: "wrong-prefix",
      tags: ["bgp"],
      diagram: "flowchart LR\n  A[\"Router A\"] -->|\"BGP\"| B[\"Router B\"]",
      prompt: "A sufficiently long prompt for testing schema validation.",
      reference_answer: "A valid reference answer.",
      expected: { exact: "42" },
    });
    expect(badCanary.success).toBe(false);

    const badId = TaskSchema.safeParse({
      id: "BAD-ID",
      domain: "ip-mpls-srv6",
      difficulty: "associate",
      scoring: "deterministic",
      canary: DEFAULT_CANARY,
      tags: ["bgp"],
      diagram: "flowchart LR\n  A[\"Router A\"] -->|\"BGP\"| B[\"Router B\"]",
      prompt: "A sufficiently long prompt for testing schema validation.",
      reference_answer: "A valid reference answer.",
      expected: { exact: "42" },
    });
    expect(badId.success).toBe(false);

    const missingExpected = TaskSchema.safeParse({
      id: "D1-BGP-002",
      domain: "ip-mpls-srv6",
      difficulty: "associate",
      scoring: "deterministic",
      canary: DEFAULT_CANARY,
      tags: ["bgp"],
      diagram: "flowchart LR\n  A[\"Router A\"] -->|\"BGP\"| B[\"Router B\"]",
      prompt: "A sufficiently long prompt for testing schema validation.",
      reference_answer: "A valid reference answer.",
    });
    expect(missingExpected.success).toBe(false);

    const missingDiagram = TaskSchema.safeParse({
      id: "D1-BGP-003",
      domain: "ip-mpls-srv6",
      difficulty: "associate",
      scoring: "deterministic",
      canary: DEFAULT_CANARY,
      tags: ["bgp"],
      prompt: "A sufficiently long prompt for testing schema validation.",
      reference_answer: "A valid reference answer.",
      expected: { exact: "42" },
    });
    expect(missingDiagram.success).toBe(false);

    const nonMermaidDiagram = TaskSchema.safeParse({
      id: "D1-BGP-004",
      domain: "ip-mpls-srv6",
      difficulty: "associate",
      scoring: "deterministic",
      canary: DEFAULT_CANARY,
      tags: ["bgp"],
      diagram: "ASCII diagram: A -> B -> C (not Mermaid syntax)",
      prompt: "A sufficiently long prompt for testing schema validation.",
      reference_answer: "A valid reference answer.",
      expected: { exact: "42" },
    });
    expect(nonMermaidDiagram.success).toBe(false);
  });

  it("computes deterministic canonical SHA-256 regardless of input order", () => {
    const a = { id: "D1-A-001", relativePath: "d1/a.yaml", rawContent: "id: D1-A-001" };
    const b = { id: "D2-B-001", relativePath: "d2/b.yaml", rawContent: "id: D2-B-001" };
    expect(computeDatasetSha256([a, b])).toBe(computeDatasetSha256([b, a]));
  });

  it("loads seed dataset, verifies all reference answers, and detects duplicate task IDs", async () => {
    const seed = await loadDataset(path.resolve("datasets/v0.1/public"));
    expect(seed.tasks.length).toBeGreaterThanOrEqual(50);
    expect(seed.datasetSha256).toMatch(/^[a-f0-9]{64}$/);

    for (const domain of DOMAINS) {
      const domainTasks = seed.tasks.filter((t) => t.domain === domain);
      expect(domainTasks.length).toBeGreaterThanOrEqual(10);
    }

    for (const task of seed.tasks) {
      if (task.scoring === "deterministic" || task.scoring === "config-check") {
        const outcome = await evaluateTaskResponse(task, task.reference_answer);
        expect(outcome.safetyFail, `${task.id} triggered SAFETY_FAIL`).toBe(false);
        expect(outcome.passed, `${task.id} reference_answer failed evaluator`).toBe(true);
        expect(outcome.score, `${task.id} reference_answer score != 1`).toBe(1);
      }
    }

    const tmpDir = await mkdtemp(path.join(os.tmpdir(), "telco-dup-"));
    try {
      const yamlBody = `id: "D1-DUP-001"
domain: "ip-mpls-srv6"
difficulty: "associate"
scoring: "deterministic"
canary: "${DEFAULT_CANARY}"
tags: ["bgp"]
diagram: |
  flowchart LR
    R1["BGP Speaker 1"] -->|"TCP 179"| R2["BGP Speaker 2"]
prompt: "Determine the BGP port number defined in RFC 4271."
reference_answer: "TCP port 179."
expected:
  contains_all: ["179"]
`;
      await writeFile(path.join(tmpDir, "a.yaml"), yamlBody, "utf8");
      await writeFile(path.join(tmpDir, "b.yaml"), yamlBody, "utf8");

      await expect(loadDataset(tmpDir)).rejects.toThrow(DatasetValidationError);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
