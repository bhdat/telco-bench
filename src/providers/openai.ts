import { withRetry } from "./retry.js";
import {
  GenerateInput,
  GenerateOutput,
  LLMProvider,
  ProviderHttpError,
  ProviderOptions,
} from "./types.js";

const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";

function isLocalhostUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1"
    );
  } catch {
    return false;
  }
}

interface OpenAIChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}

export class OpenAIProvider implements LLMProvider {
  readonly name = "openai" as const;
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;

  constructor(options: ProviderOptions) {
    this.model = options.model;
    this.baseUrl = (options.baseUrl ?? DEFAULT_OPENAI_BASE_URL).replace(
      /\/+$/,
      ""
    );
    const resolvedKey = options.apiKey ?? process.env.OPENAI_API_KEY ?? "";
    if (!resolvedKey && !isLocalhostUrl(this.baseUrl)) {
      throw new Error(
        "OpenAI API key is required (pass --api-key or set OPENAI_API_KEY)"
      );
    }
    this.apiKey = resolvedKey;
    this.fetchFn = options.fetchFn ?? fetch;
    this.maxRetries = options.maxRetries ?? 3;
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 500;
  }

  async generate(input: GenerateInput): Promise<GenerateOutput> {
    return withRetry(
      async () => {
        const start = performance.now();
        const headers: Record<string, string> = {
          "content-type": "application/json",
        };
        if (this.apiKey) {
          headers["authorization"] = `Bearer ${this.apiKey}`;
        }

        const response = await this.fetchFn(
          `${this.baseUrl}/chat/completions`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({
              model: this.model,
              messages: [
                { role: "system", content: input.systemPrompt },
                { role: "user", content: input.prompt },
              ],
              temperature: input.temperature,
              ...(input.maxTokens !== undefined
                ? { max_tokens: input.maxTokens }
                : {}),
            }),
          }
        );

        const latencyMs = Math.round(performance.now() - start);
        if (!response.ok) {
          const body = await response.text();
          throw new ProviderHttpError("OpenAI", response.status, body);
        }

        const data = (await response.json()) as OpenAIChatCompletionResponse;
        const text = data.choices?.[0]?.message?.content ?? "";
        return {
          text,
          latencyMs,
          promptTokens: data.usage?.prompt_tokens,
          completionTokens: data.usage?.completion_tokens,
        };
      },
      {
        maxRetries: this.maxRetries,
        baseDelayMs: this.retryBaseDelayMs,
      }
    );
  }
}
