import { parseArgs } from "node:util";
import { loadDataset } from "./dataset.js";
import { createProvider } from "./providers/index.js";
import { writeJsonReport } from "./reporters/json.js";
import {
  formatLeaderboardReport,
  loadResultsDirectory,
} from "./reporters/leaderboard.js";
import { formatTerminalReport } from "./reporters/terminal.js";
import { runBenchmark } from "./runner.js";
import {
  DomainSchema,
  ProviderNameSchema,
} from "./schema.js";

const DEFAULT_DATASET_DIR = "datasets/v0.1/public";

function printHelp(): void {
  console.log(`telco-bench v0.1.0 — Telecom & Network Infrastructure Engineering Benchmark

Usage:
  telco-bench validate [--dataset <dir>]
  telco-bench run --provider <openai|anthropic|gemini> --model <model> [options]
  telco-bench report <results-dir> [--format <markdown|terminal>]

Commands:
  validate    Validate YAML task files and check for duplicate IDs
  run         Run benchmark against a target LLM provider
  report      Generate leaderboard from a directory of result JSON files

Run Options:
  --provider <name>         openai | anthropic | gemini (required)
  --model <model>           Model identifier (required)
  --base-url <url>          Custom API base URL (e.g. http://localhost:11434/v1)
  --api-key <key>           API key (overrides env var)
  --dataset <dir>           Dataset directory (default: ${DEFAULT_DATASET_DIR})
  --domain <domain>         Filter by domain
  --runs <n>                Runs per task for Pass^k (default: 1)
  --concurrency <n>         Max concurrent tasks (default: 4)
  --judge-provider <name>   Optional judge provider for rubric tasks
  --judge-model <model>     Optional judge model for rubric tasks
  --out <file>              Write full RunResult JSON to file

Report Options:
  --format <fmt>            markdown | terminal (default: markdown)
`);
}

async function handleValidate(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      dataset: { type: "string", default: DEFAULT_DATASET_DIR },
      help: { type: "boolean", short: "h" },
    },
    allowPositionals: false,
  });

  if (values.help) {
    printHelp();
    return 0;
  }

  const datasetDir = values.dataset ?? DEFAULT_DATASET_DIR;
  const dataset = await loadDataset(datasetDir);

  const byDomain = new Map<string, number>();
  for (const task of dataset.tasks) {
    byDomain.set(task.domain, (byDomain.get(task.domain) ?? 0) + 1);
  }

  console.log(
    `[OK] Validated ${dataset.tasks.length} task(s) in "${dataset.datasetPath}"`
  );
  console.log(`Dataset SHA-256: ${dataset.datasetSha256}`);
  for (const [domain, count] of [...byDomain.entries()].sort()) {
    console.log(`  - ${domain}: ${count} task(s)`);
  }
  return 0;
}

async function handleRun(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      provider: { type: "string" },
      model: { type: "string" },
      "base-url": { type: "string" },
      "api-key": { type: "string" },
      dataset: { type: "string", default: DEFAULT_DATASET_DIR },
      domain: { type: "string" },
      runs: { type: "string", default: "1" },
      concurrency: { type: "string", default: "4" },
      "judge-provider": { type: "string" },
      "judge-model": { type: "string" },
      out: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
    allowPositionals: false,
  });

  if (values.help) {
    printHelp();
    return 0;
  }

  if (!values.provider || !values.model) {
    console.error("Error: --provider and --model are required for `run`.");
    return 1;
  }

  const providerParsed = ProviderNameSchema.safeParse(values.provider);
  if (!providerParsed.success) {
    console.error(
      `Error: Invalid --provider "${values.provider}". Must be openai, anthropic, or gemini.`
    );
    return 1;
  }

  const domainFilter = values.domain
    ? DomainSchema.parse(values.domain)
    : undefined;

  const runsPerTask = Number.parseInt(values.runs ?? "1", 10);
  if (!Number.isInteger(runsPerTask) || runsPerTask < 1) {
    console.error("Error: --runs must be an integer >= 1.");
    return 1;
  }

  const concurrency = Number.parseInt(values.concurrency ?? "4", 10);
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    console.error("Error: --concurrency must be an integer >= 1.");
    return 1;
  }

  const dataset = await loadDataset(values.dataset ?? DEFAULT_DATASET_DIR, {
    domain: domainFilter,
  });
  if (dataset.tasks.length === 0) {
    console.error("Error: No matching tasks found in dataset.");
    return 1;
  }

  const provider = createProvider({
    provider: providerParsed.data,
    model: values.model,
    baseUrl: values["base-url"],
    apiKey: values["api-key"],
  });

  let judgeProvider;
  if (values["judge-provider"] || values["judge-model"]) {
    if (!values["judge-provider"] || !values["judge-model"]) {
      console.error(
        "Error: Both --judge-provider and --judge-model must be specified together."
      );
      return 1;
    }
    const judgeName = ProviderNameSchema.parse(values["judge-provider"]);
    judgeProvider = createProvider({
      provider: judgeName,
      model: values["judge-model"],
    });
  }

  console.error(
    `Running telco-bench on ${provider.name}/${provider.model} (${dataset.tasks.length} tasks, runs=${runsPerTask}, concurrency=${concurrency})...`
  );

  const result = await runBenchmark({
    dataset,
    provider,
    baseUrl: values["base-url"],
    runsPerTask,
    concurrency,
    judgeProvider,
    onWarning: (msg) => console.error(msg),
    onTaskComplete: (tr, idx, total) => {
      const status = tr.safetyFail ? "SAFETY_FAIL" : tr.passed ? "PASS" : "FAIL";
      console.error(
        `  [${idx}/${total}] ${tr.id} (${tr.scoring}) -> ${status} (score=${tr.score.toFixed(2)})`
      );
    },
  });

  console.log(formatTerminalReport(result));

  if (values.out) {
    const writtenPath = await writeJsonReport(values.out, result);
    console.error(`Saved JSON report to ${writtenPath}`);
  }

  return 0;
}

async function handleReport(args: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    options: {
      format: { type: "string", default: "markdown" },
      help: { type: "boolean", short: "h" },
    },
    allowPositionals: true,
  });

  if (values.help) {
    printHelp();
    return 0;
  }

  const resultsDir = positionals[0];
  if (!resultsDir) {
    console.error("Error: <results-dir> positional argument is required.");
    return 1;
  }

  const format = values.format ?? "markdown";
  if (format !== "markdown" && format !== "terminal") {
    console.error(
      `Error: Invalid --format "${format}". Must be markdown or terminal.`
    );
    return 1;
  }

  const { results, skippedFiles } = await loadResultsDirectory(resultsDir);
  for (const skipped of skippedFiles) {
    console.error(`[WARN] Skipped ${skipped.file}: ${skipped.reason}`);
  }

  process.stdout.write(formatLeaderboardReport(results, format));
  return 0;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const subcommand = argv[0];

  if (!subcommand || subcommand === "--help" || subcommand === "-h") {
    printHelp();
    process.exitCode = 0;
    return;
  }

  if (subcommand === "--version" || subcommand === "-v") {
    console.log("0.1.0");
    process.exitCode = 0;
    return;
  }

  const rest = argv.slice(1);
  try {
    switch (subcommand) {
      case "validate":
        process.exitCode = await handleValidate(rest);
        break;
      case "run":
        process.exitCode = await handleRun(rest);
        break;
      case "report":
        process.exitCode = await handleReport(rest);
        break;
      default:
        console.error(`Unknown command: ${subcommand}`);
        printHelp();
        process.exitCode = 1;
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}

void main();
