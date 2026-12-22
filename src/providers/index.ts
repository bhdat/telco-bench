import { ProviderName } from "../schema.js";
import { AnthropicProvider } from "./anthropic.js";
import { GeminiProvider } from "./gemini.js";
import { OpenAIProvider } from "./openai.js";
import { LLMProvider, ProviderOptions } from "./types.js";

export * from "./types.js";
export * from "./retry.js";
export { OpenAIProvider } from "./openai.js";
export { AnthropicProvider } from "./anthropic.js";
export { GeminiProvider } from "./gemini.js";

export interface CreateProviderConfig extends ProviderOptions {
  provider: ProviderName;
}

export function createProvider(config: CreateProviderConfig): LLMProvider {
  switch (config.provider) {
    case "openai":
      return new OpenAIProvider(config);
    case "anthropic":
      return new AnthropicProvider(config);
    case "gemini":
      return new GeminiProvider(config);
  }
}
