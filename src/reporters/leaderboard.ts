import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { RunResult, RunResultSchema } from "../schema.js";
import { formatTerminalTable } from "./terminal.js";

export interface LeaderboardLoadResult {
  results: RunResult[];
  skippedFiles: Array<{ file: string; reason: string }>;
}

export function sortLeaderboardResults(results: RunResult[]): RunResult[] {
  return [...results].sort((a, b) => {
    if (b.summary.overallScore !== a.summary.overallScore) {
      return b.summary.overallScore - a.summary.overallScore;
    }
    if (a.summary.safetyFailCount !== b.summary.safetyFailCount) {
      return a.summary.safetyFailCount - b.summary.safetyFailCount;
    }
    if (b.summary.passAllRunsRate !== a.summary.passAllRunsRate) {
      return b.summary.passAllRunsRate - a.summary.passAllRunsRate;
    }
    return a.summary.avgLatencyMs - b.summary.avgLatencyMs;
  });
}

export async function loadResultsDirectory(
  resultsDir: string
): Promise<LeaderboardLoadResult> {
  const resolvedDir = path.resolve(resultsDir);
  const entries = await readdir(resolvedDir, { withFileTypes: true });
  const jsonFiles = entries
    .filter((e) => e.isFile() && e.name.endsWith(".json"))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));

  const results: RunResult[] = [];
  const skippedFiles: Array<{ file: string; reason: string }> = [];

  for (const fileName of jsonFiles) {
    const fullPath = path.join(resolvedDir, fileName);
    try {
      const raw = await readFile(fullPath, "utf8");
      const parsedJson: unknown = JSON.parse(raw);
      const parsed = RunResultSchema.safeParse(parsedJson);
      if (!parsed.success) {
        const reason = parsed.error.issues
          .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
          .join("; ");
        skippedFiles.push({ file: fileName, reason });
        continue;
      }
      results.push(parsed.data);
    } catch (err) {
      skippedFiles.push({
        file: fileName,
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return {
    results: sortLeaderboardResults(results),
    skippedFiles,
  };
}

function fmtDomain(val: number | undefined): string {
  return val === undefined ? "—" : val.toFixed(1);
}

export function formatMarkdownLeaderboard(results: RunResult[]): string {
  if (results.length === 0) {
    return "No valid benchmark result JSON files found.\n";
  }

  const sorted = sortLeaderboardResults(results);
  const lines: string[] = [
    "| Rank | Model | Overall | D1 (IP/MPLS/SRv6) | D2 (Datacom/Fixed) | D3 (5G/Standards) | D4 (Security) | D5 (NetOps/YANG) | SAFETY_FAIL | Pass^k | Avg Latency | Tokens |",
    "| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
  ];

  sorted.forEach((r, idx) => {
    const s = r.summary;
    const totalTokens = s.totalPromptTokens + s.totalCompletionTokens;
    lines.push(
      `| ${idx + 1} | \`${r.provider}/${r.model}\` | **${s.overallScore.toFixed(2)}** | ${fmtDomain(s.domainScores["ip-mpls-srv6"])} | ${fmtDomain(s.domainScores["datacom-fixed"])} | ${fmtDomain(s.domainScores["5g-core-standards"])} | ${fmtDomain(s.domainScores["infrastructure-security"])} | ${fmtDomain(s.domainScores["netops-yang"])} | ${s.safetyFailCount} | ${s.passAllRunsRate.toFixed(1)}% (k=${r.runsPerTask}) | ${s.avgLatencyMs.toFixed(0)} ms | ${totalTokens.toLocaleString("en-US")} |`
    );
  });

  return `${lines.join("\n")}\n`;
}

export function formatLeaderboardReport(
  results: RunResult[],
  format: "markdown" | "terminal" = "markdown"
): string {
  if (format === "terminal") {
    return `${formatTerminalTable(sortLeaderboardResults(results))}\n`;
  }
  return formatMarkdownLeaderboard(results);
}
