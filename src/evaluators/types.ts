import { LLMProvider } from "../providers/types.js";

export interface EvaluationOutcome {
  score: number;
  passed: boolean;
  safetyFail: boolean;
  details: Record<string, unknown>;
}

export interface EvaluatorContext {
  judgeProvider?: LLMProvider;
  onWarning?: (message: string) => void;
}
