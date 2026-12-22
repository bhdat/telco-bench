import { RubricItem, Task } from "../schema.js";
import { EvaluationOutcome, EvaluatorContext } from "./types.js";

const JUDGE_SYSTEM_PROMPT = `You are an impartial, strict Principal Telecom & Network Engineering evaluator.
Evaluate the candidate's response against each binary (pass/fail) rubric criterion.
Respond ONLY with valid JSON matching this exact schema:
{
  "results": [
    { "id": "<criterion_id>", "pass": true, "reason": "<concise justification>" }
  ]
}`;

interface JudgeCriterionResult {
  id: string;
  pass: boolean;
  reason?: string;
}

function parseJudgeJson(text: string): JudgeCriterionResult[] | null {
  const trimmed = text.trim();
  const candidates: string[] = [];

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    candidates.push(fenced[1].trim());
  }
  candidates.push(trimmed);

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as { results?: unknown };
      if (parsed && Array.isArray(parsed.results)) {
        return parsed.results.filter(
          (item): item is JudgeCriterionResult =>
            typeof item === "object" &&
            item !== null &&
            typeof (item as JudgeCriterionResult).id === "string" &&
            typeof (item as JudgeCriterionResult).pass === "boolean"
        );
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

function buildJudgePrompt(
  task: Task,
  rubric: RubricItem[],
  responseText: string
): string {
  const criteriaText = rubric
    .map((r) => `- [${r.id}] (weight ${r.weight}): ${r.criterion}`)
    .join("\n");

  return `## Task (${task.id} — ${task.domain})
${task.prompt}

## Reference Answer
${task.reference_answer}

## Candidate Response
${responseText}

## Rubric Criteria
${criteriaText}

Evaluate every criterion id above and return JSON { "results": [{ "id", "pass", "reason" }] }.`;
}

export async function evaluateRubric(
  task: Task,
  responseText: string,
  rubric: RubricItem[],
  ctx?: EvaluatorContext
): Promise<EvaluationOutcome> {
  if (!ctx?.judgeProvider) {
    ctx?.onWarning?.(
      `[WARN] Task ${task.id} uses rubric scoring, but no judge provider was configured. Skipping judge evaluation (score=0).`
    );
    return {
      score: 0,
      passed: false,
      safetyFail: false,
      details: {
        judgeSkipped: true,
        reason: "No judge provider configured",
      },
    };
  }

  const judgeOutput = await ctx.judgeProvider.generate({
    systemPrompt: JUDGE_SYSTEM_PROMPT,
    prompt: buildJudgePrompt(task, rubric, responseText),
    temperature: 0,
  });

  const parsedResults = parseJudgeJson(judgeOutput.text);
  if (!parsedResults) {
    return {
      score: 0,
      passed: false,
      safetyFail: false,
      details: {
        judgeError: "Failed to parse JSON from judge response",
        rawJudgeResponse: judgeOutput.text,
      },
    };
  }

  const resultMap = new Map(parsedResults.map((r) => [r.id, r]));
  const totalWeight = rubric.reduce((sum, item) => sum + item.weight, 0);

  let earnedWeight = 0;
  const breakdown = rubric.map((item) => {
    const verdict = resultMap.get(item.id);
    const passed = verdict?.pass === true;
    if (passed) {
      earnedWeight += item.weight;
    }
    return {
      id: item.id,
      weight: item.weight,
      pass: passed,
      reason: verdict?.reason ?? "Not returned by judge",
    };
  });

  const score = totalWeight > 0 ? earnedWeight / totalWeight : 0;
  const passed = score >= 0.8;

  return {
    score,
    passed,
    safetyFail: false,
    details: {
      judgeModel: ctx.judgeProvider.model,
      judgeProvider: ctx.judgeProvider.name,
      breakdown,
    },
  };
}
