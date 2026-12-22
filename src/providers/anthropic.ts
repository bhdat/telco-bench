import { withRetry } from "./retry.js";
import {
  GenerateInput,
  GenerateOutput,
  LLMProvider,
  ProviderHttpError,
  ProviderOptions,
} from "./types.js";

const DEFAULT_ANTHROPIC_BASE_URL = "https://api.anthropic.com";
const ANTHROPIC_VERSION = "2023-06-01";

interface AnthropicMessagesResponse {
  content?: Array<{
    type?: string;
    text?: string;
  }>;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
}

export class AnthropicProvider implements LLMProvider {
  readonly name = "anthropic" as const;
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;

  constructor(options: ProviderOptions) {
    this.model = options.model;
    this.baseUrl = (options.baseUrl ?? DEFAULT_ANTHROPIC_BASE_URL).replace(
      /\/+$/,
      ""
    );
    const resolvedKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY ?? "";
    if (!resolvedKey) {
      throw new Error(
        "Anthropic API key is required (pass --api-key or set ANTHROPIC_API_KEY)"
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
        const response = await this.fetchFn(`${this.baseUrl}/v1/messages`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": this.apiKey,
            "anthropic-version": ANTHROPIC_VERSION,
          },
          body: JSON.stringify({
            model: this.model,
            system: input.systemPrompt,
            messages: [{ role: "user", content: input.prompt }],
            temperature: input.temperature,
            max_tokens: input.maxTokens ?? 4096,
          }),
        });

        const latencyMs = Math.round(performance.now() - start);
        if (!response.ok) {
          const body = await response.text();
          throw new ProviderHttpError("Anthropic", response.status, body);
        }

        const data = (await response.json()) as AnthropicMessagesResponse;
        const text = (data.content ?? [])
          .filter((block) => block.type === "text" && typeof block.text === "string")
          .map((block) => block.text)
          .join("");

        return {
          text,
          latencyMs,
          promptTokens: data.usage?.input_tokens,
          completionTokens: data.usage?.output_tokens,
        };
      },
      {
        maxRetries: this.maxRetries,
        baseDelayMs: this.retryBaseDelayMs,
      }
    );
  }
}
