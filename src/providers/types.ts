import { ProviderName } from "../schema.js";

export interface GenerateInput {
  systemPrompt: string;
  prompt: string;
  temperature: number;
  maxTokens?: number;
}

export interface GenerateOutput {
  text: string;
  latencyMs: number;
  promptTokens?: number;
  completionTokens?: number;
}

export interface LLMProvider {
  readonly name: ProviderName;
  readonly model: string;
  generate(input: GenerateInput): Promise<GenerateOutput>;
}

export interface ProviderOptions {
  model: string;
  apiKey?: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
  maxRetries?: number;
  retryBaseDelayMs?: number;
}

export class ProviderHttpError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(provider: string, status: number, body: string) {
    super(`${provider} API error (HTTP ${status}): ${body}`);
    this.name = "ProviderHttpError";
    this.status = status;
    this.body = body;
  }
}
