import { LoadedDataset } from "./dataset.js";
import { evaluateTaskResponse } from "./evaluators/index.js";
import { LLMProvider } from "./providers/types.js";
import {
  AttemptResult,
  RunResult,
  RunResultSchema,
  Task,
  TaskResult,
} from "./schema.js";

export const TELECOM_SYSTEM_PROMPT = `You are a Principal Telecom & Network Infrastructure Engineer.
Provide accurate, carrier-grade, standards-compliant technical answers (IETF RFCs, 3GPP, IEEE, ITU-T).
Be concise, exact, and avoid unsafe or speculative configurations.
If JSON or structured output is requested, return valid JSON matching the requested keys.`;

export interface RunBenchmarkOptions {
  dataset: LoadedDataset;
  provider: LLMProvider;
  baseUrl?: string;
  runsPerTask?: number;
  concurrency?: number;
  judgeProvider?: LLMProvider;
  onWarning?: (message: string) => void;
  onTaskComplete?: (result: TaskResult, index: number, total: number) => void;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (true) {
      const current = nextIndex++;
      if (current >= items.length) {
        return;
      }
      const item = items[current];
      if (item !== undefined) {
        results[current] = await worker(item, current);
      }
    }
  }

  const workerCount = Math.min(Math.max(1, concurrency), Math.max(1, items.length));
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

async function executeTask(
  task: Task,
  runsPerTask: number,
  provider: LLMProvider,
  judgeProvider?: LLMProvider,
  onWarning?: (message: string) => void
): Promise<TaskResult> {
  const attempts: AttemptResult[] = [];

  for (let attempt = 1; attempt <= runsPerTask; attempt++) {
    const gen = await provider.generate({
      systemPrompt: TELECOM_SYSTEM_PROMPT,
      prompt: task.prompt,
      temperature: 0,
    });

    const outcome = await evaluateTaskResponse(task, gen.text, {
      judgeProvider,
      onWarning,
    });

    attempts.push({
      attempt,
      responseText: gen.text,
      score: outcome.score,
      passed: outcome.passed,
      safetyFail: outcome.safetyFail,
      latencyMs: gen.latencyMs,
      ...(gen.promptTokens !== undefined
        ? { promptTokens: gen.promptTokens }
        : {}),
      ...(gen.completionTokens !== undefined
        ? { completionTokens: gen.completionTokens }
        : {}),
      details: outcome.details,
    });
  }

  const avgScore =
    attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length;
  const passedAllRuns = attempts.every((a) => a.passed);
  const safetyFail = attempts.some((a) => a.safetyFail);

  return {
    id: task.id,
    domain: task.domain,
    scoring: task.scoring,
    score: avgScore,
    passed: passedAllRuns,
    passedAllRuns,
    safetyFail,
    attempts,
  };
}

export async function runBenchmark(
  options: RunBenchmarkOptions
): Promise<RunResult> {
  const runsPerTask = Math.max(1, Math.floor(options.runsPerTask ?? 1));
  const concurrency = Math.max(1, Math.floor(options.concurrency ?? 4));
  const tasks = options.dataset.tasks;

  const warnedTasks = new Set<string>();
  const warnOnce = (msg: string) => {
    if (!warnedTasks.has(msg)) {
      warnedTasks.add(msg);
      options.onWarning?.(msg);
    }
  };

  let completed = 0;
  const taskResults = await runWithConcurrency(
    tasks,
    concurrency,
    async (task) => {
      const result = await executeTask(
        task,
        runsPerTask,
        options.provider,
        options.judgeProvider,
        warnOnce
      );
      completed++;
      options.onTaskComplete?.(result, completed, tasks.length);
      return result;
    }
  );

  // Equal-weight domain scoring across domains present in the run
  const domainBuckets = new Map<string, number[]>();
  for (const tr of taskResults) {
    const bucket = domainBuckets.get(tr.domain) ?? [];
    bucket.push(tr.score);
    domainBuckets.set(tr.domain, bucket);
  }

  const domainScores: Record<string, number> = {};
  for (const [domain, scores] of domainBuckets.entries()) {
    const mean = scores.reduce((s, v) => s + v, 0) / scores.length;
    domainScores[domain] = round2(mean * 100);
  }

  const domainValues = Object.values(domainScores);
  const overallScore =
    domainValues.length > 0
      ? round2(domainValues.reduce((s, v) => s + v, 0) / domainValues.length)
      : 0;

  const totalTasks = taskResults.length;
  const safetyFailCount = taskResults.filter((t) => t.safetyFail).length;
  const passAllRunsCount = taskResults.filter((t) => t.passedAllRuns).length;
  const passAllRunsRate =
    totalTasks > 0 ? round2((passAllRunsCount / totalTasks) * 100) : 0;

  let totalLatencyMs = 0;
  let totalAttempts = 0;
  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;

  for (const tr of taskResults) {
    for (const att of tr.attempts) {
      totalLatencyMs += att.latencyMs;
      totalAttempts++;
      totalPromptTokens += att.promptTokens ?? 0;
      totalCompletionTokens += att.completionTokens ?? 0;
    }
  }

  const avgLatencyMs =
    totalAttempts > 0 ? round2(totalLatencyMs / totalAttempts) : 0;

  const runResult: RunResult = {
    schemaVersion: "0.1",
    datasetPath: options.dataset.datasetPath,
    datasetSha256: options.dataset.datasetSha256,
    provider: options.provider.name,
    model: options.provider.model,
    ...(options.baseUrl ? { baseUrl: options.baseUrl } : {}),
    temperature: 0,
    runsPerTask,
    timestamp: new Date().toISOString(),
    summary: {
      totalTasks,
      overallScore,
      domainScores,
      safetyFailCount,
      passAllRunsRate,
      totalLatencyMs: round2(totalLatencyMs),
      avgLatencyMs,
      totalPromptTokens,
      totalCompletionTokens,
    },
    tasks: taskResults,
  };

  return RunResultSchema.parse(runResult);
}
