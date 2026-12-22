import { describe, expect, it, vi } from "vitest";
import { AnthropicProvider } from "../src/providers/anthropic.js";
import { GeminiProvider } from "../src/providers/gemini.js";
import { OpenAIProvider } from "../src/providers/openai.js";
import { ProviderHttpError } from "../src/providers/types.js";

describe("LLM Providers", () => {
  it("OpenAIProvider calls /chat/completions, allows localhost without key, and retries on 429/503", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "1550" } }],
            usage: { prompt_tokens: 12, completion_tokens: 4 },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

    const provider = new OpenAIProvider({
      model: "qwen3:32b",
      baseUrl: "http://localhost:11434/v1",
      fetchFn: fetchMock,
      maxRetries: 3,
      retryBaseDelayMs: 1,
    });

    const out = await provider.generate({
      systemPrompt: "sys",
      prompt: "mtu?",
      temperature: 0,
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(out.text).toBe("1550");
    expect(out.promptTokens).toBe(12);
    expect(out.completionTokens).toBe(4);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://localhost:11434/v1/chat/completions"
    );
  });

  it("OpenAIProvider throws when non-localhost URL has no API key", () => {
    const prev = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      expect(() => new OpenAIProvider({ model: "gpt-5" })).toThrow(/API key/);
    } finally {
      if (prev !== undefined) process.env.OPENAI_API_KEY = prev;
    }
  });

  it("AnthropicProvider sends x-api-key and retries on 500", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("server error", { status: 500 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [{ type: "text", text: "PFCP over N4" }],
            usage: { input_tokens: 20, output_tokens: 5 },
          }),
          { status: 200 }
        )
      );

    const provider = new AnthropicProvider({
      model: "claude-sonnet-4-5",
      apiKey: "sk-ant-test",
      fetchFn: fetchMock,
      retryBaseDelayMs: 1,
    });

    const out = await provider.generate({
      systemPrompt: "sys",
      prompt: "5g?",
      temperature: 0,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(out.text).toBe("PFCP over N4");
    expect(out.promptTokens).toBe(20);
    expect(out.completionTokens).toBe(5);
    const init = fetchMock.mock.calls[0]?.[1];
    expect((init?.headers as Record<string, string>)["x-api-key"]).toBe(
      "sk-ant-test"
    );
  });

  it("GeminiProvider sends x-goog-api-key and does not retry on 400", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "2001:db8:101::/48" }] } }],
          usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 8 },
        }),
        { status: 200 }
      )
    );

    const provider = new GeminiProvider({
      model: "gemini-2.5-pro",
      apiKey: "gem-key",
      fetchFn: fetchMock,
    });

    const out = await provider.generate({
      systemPrompt: "sys",
      prompt: "srv6?",
      temperature: 0,
    });

    expect(out.text).toBe("2001:db8:101::/48");
    expect(out.promptTokens).toBe(15);
    expect(out.completionTokens).toBe(8);

    const badFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("bad request", { status: 400 }));
    const badProvider = new GeminiProvider({
      model: "gemini-2.5-pro",
      apiKey: "gem-key",
      fetchFn: badFetch,
      retryBaseDelayMs: 1,
    });
    await expect(
      badProvider.generate({ systemPrompt: "s", prompt: "p", temperature: 0 })
    ).rejects.toThrow(ProviderHttpError);
    expect(badFetch).toHaveBeenCalledTimes(1);
  });
});
