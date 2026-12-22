import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatMarkdownLeaderboard,
  loadResultsDirectory,
} from "../src/reporters/leaderboard.js";
import { RunResult } from "../src/schema.js";

function makeRunResult(
  provider: "openai" | "anthropic" | "gemini",
  model: string,
  overallScore: number,
  safetyFailCount = 0
): RunResult {
  return {
    schemaVersion: "0.1",
    datasetPath: "datasets/v0.1/public",
    datasetSha256: "b".repeat(64),
    provider,
    model,
    temperature: 0,
    runsPerTask: 1,
    timestamp: "2026-12-22T06:00:00.000Z",
    summary: {
      totalTasks: 5,
      overallScore,
      domainScores: {
        "ip-mpls-srv6": overallScore,
        "datacom-fixed": overallScore,
        "5g-core-standards": overallScore,
        "infrastructure-security": overallScore,
        "netops-yang": overallScore,
      },
      safetyFailCount,
      passAllRunsRate: overallScore,
      totalLatencyMs: 500,
      avgLatencyMs: 100,
      totalPromptTokens: 1000,
      totalCompletionTokens: 500,
    },
    tasks: [],
  };
}

describe("Leaderboard Reporter", () => {
  it("loads valid result JSON files, skips invalid ones, sorts descending, and formats Markdown", async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), "telco-lb-"));
    try {
      const r1 = makeRunResult("openai", "gpt-5", 82.5, 1);
      const r2 = makeRunResult("anthropic", "claude-sonnet-4-5", 91.0, 0);
      await writeFile(path.join(tmpDir, "gpt5.json"), JSON.stringify(r1), "utf8");
      await writeFile(path.join(tmpDir, "claude.json"), JSON.stringify(r2), "utf8");
      await writeFile(path.join(tmpDir, "broken.json"), "{invalid", "utf8");

      const { results, skippedFiles } = await loadResultsDirectory(tmpDir);
      expect(results).toHaveLength(2);
      expect(skippedFiles).toHaveLength(1);
      expect(results[0]?.model).toBe("claude-sonnet-4-5");
      expect(results[1]?.model).toBe("gpt-5");

      const md = formatMarkdownLeaderboard(results);
      expect(md).toContain("| Rank | Model | Overall |");
      expect(md).toContain("`anthropic/claude-sonnet-4-5`");
      expect(md).toContain("**91.00**");
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
