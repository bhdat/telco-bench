import { Domain, RunResult } from "../schema.js";

const DOMAIN_COLUMNS: Array<{ domain: Domain; label: string }> = [
  { domain: "ip-mpls-srv6", label: "D1" },
  { domain: "datacom-fixed", label: "D2" },
  { domain: "5g-core-standards", label: "D3" },
  { domain: "infrastructure-security", label: "D4" },
  { domain: "netops-yang", label: "D5" },
];

function pad(text: string, width: number, alignRight = false): string {
  if (text.length >= width) {
    return text;
  }
  const spaces = " ".repeat(width - text.length);
  return alignRight ? spaces + text : text + spaces;
}

function formatScore(val: number | undefined): string {
  return val === undefined ? "-" : val.toFixed(2);
}

export function formatTerminalTable(results: RunResult[]): string {
  if (results.length === 0) {
    return "No benchmark results to display.";
  }

  const headers = [
    "Model",
    "Overall",
    ...DOMAIN_COLUMNS.map((c) => c.label),
    "SAFETY_FAIL",
    "Pass^k",
    "Avg Latency",
    "Tokens",
  ];

  const rows = results.map((r) => {
    const s = r.summary;
    const totalTokens = s.totalPromptTokens + s.totalCompletionTokens;
    return [
      `${r.provider}/${r.model}`,
      s.overallScore.toFixed(2),
      ...DOMAIN_COLUMNS.map((c) => formatScore(s.domainScores[c.domain])),
      String(s.safetyFailCount),
      `${s.passAllRunsRate.toFixed(1)}% (k=${r.runsPerTask})`,
      `${s.avgLatencyMs.toFixed(0)}ms`,
      String(totalTokens),
    ];
  });

  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((row) => (row[i] ?? "").length))
  );

  const renderRow = (cells: string[]) =>
    cells
      .map((cell, i) => pad(cell, widths[i] ?? cell.length, i > 0))
      .join(" | ");

  const separator = widths.map((w) => "-".repeat(w)).join("-+-");

  return [renderRow(headers), separator, ...rows.map(renderRow)].join("\n");
}

export function formatTerminalReport(result: RunResult): string {
  const lines = [
    `telco-bench v${result.schemaVersion} | Dataset SHA-256: ${result.datasetSha256.slice(0, 12)}... | Tasks: ${result.summary.totalTasks}`,
    "",
    formatTerminalTable([result]),
  ];
  return lines.join("\n");
}
