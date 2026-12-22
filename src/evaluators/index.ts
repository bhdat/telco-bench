import { Task } from "../schema.js";
import { evaluateConfigCheck } from "./configCheck.js";
import { evaluateDeterministic } from "./deterministic.js";
import { evaluateRubric } from "./rubric.js";
import { EvaluationOutcome, EvaluatorContext } from "./types.js";

export * from "./types.js";
export { evaluateDeterministic } from "./deterministic.js";
export { evaluateConfigCheck } from "./configCheck.js";
export { evaluateRubric } from "./rubric.js";

export async function evaluateTaskResponse(
  task: Task,
  responseText: string,
  ctx?: EvaluatorContext
): Promise<EvaluationOutcome> {
  switch (task.scoring) {
    case "deterministic": {
      if (!task.expected) {
        throw new Error(`Task ${task.id} missing expected spec`);
      }
      return evaluateDeterministic(responseText, task.expected);
    }
    case "config-check": {
      if (!task.assertions) {
        throw new Error(`Task ${task.id} missing assertions spec`);
      }
      return evaluateConfigCheck(responseText, task.assertions);
    }
    case "rubric": {
      if (!task.rubric) {
        throw new Error(`Task ${task.id} missing rubric spec`);
      }
      return evaluateRubric(task, responseText, task.rubric, ctx);
    }
  }
}
