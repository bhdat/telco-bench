import { withRetry } from "./retry.js";
import {
  GenerateInput,
  GenerateOutput,
  LLMProvider,
  ProviderHttpError,
  ProviderOptions,
} from "./types.js";

const DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com";

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
}

export class GeminiProvider implements LLMProvider {
  readonly name = "gemini" as const;
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;

  constructor(options: ProviderOptions) {
    this.model = options.model;
    this.baseUrl = (options.baseUrl ?? DEFAULT_GEMINI_BASE_URL).replace(
      /\/+$/,
      ""
    );
    const resolvedKey = options.apiKey ?? process.env.GEMINI_API_KEY ?? "";
    if (!resolvedKey) {
      throw new Error(
        "Gemini API key is required (pass --api-key or set GEMINI_API_KEY)"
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
        const url = `${this.baseUrl}/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
        const response = await this.fetchFn(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: input.systemPrompt }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: input.prompt }],
              },
            ],
            generationConfig: {
              temperature: input.temperature,
              ...(input.maxTokens !== undefined
                ? { maxOutputTokens: input.maxTokens }
                : {}),
            },
          }),
        });

        const latencyMs = Math.round(performance.now() - start);
        if (!response.ok) {
          const body = await response.text();
          throw new ProviderHttpError("Gemini", response.status, body);
        }

        const data = (await response.json()) as GeminiGenerateContentResponse;
        const text = (data.candidates?.[0]?.content?.parts ?? [])
          .map((p) => p.text ?? "")
          .join("");

        return {
          text,
          latencyMs,
          promptTokens: data.usageMetadata?.promptTokenCount,
          completionTokens: data.usageMetadata?.candidatesTokenCount,
        };
      },
      {
        maxRetries: this.maxRetries,
        baseDelayMs: this.retryBaseDelayMs,
      }
    );
  }
}
