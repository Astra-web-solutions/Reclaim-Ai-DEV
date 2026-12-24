import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  generateStructuredJsonWithClient,
  type LlmClient,
} from "@/lib/llm";

const TestSchema = z.object({
  summary: z.string().min(3),
  count: z.number().int().nonnegative(),
});

describe("LLM client caps, retries, and Zod feedback (F-14)", () => {
  it("retries once with Zod error feedback and succeeds on second attempt", async () => {
    const generate = vi
      .fn<LlmClient["generate"]>()
      .mockResolvedValueOnce(JSON.stringify({ summary: "ok", count: -5 }))
      .mockResolvedValueOnce(JSON.stringify({ summary: "Valid result", count: 2 }));

    const res = await generateStructuredJsonWithClient(
      { generate },
      {
        models: ["mock-model"],
        systemPrompt: "sys",
        userText: "extract",
        schema: TestSchema,
        maxRetries: 1,
        maxTotalAttempts: 3,
        maxOutputTokens: 512,
        temperature: 0,
      },
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data).toEqual({ summary: "Valid result", count: 2 });
    }
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[0]?.[0].maxOutputTokens).toBe(512);
    expect(generate.mock.calls[0]?.[0].temperature).toBe(0);
    // Second attempt must include Zod schema feedback
    expect(generate.mock.calls[1]?.[0].userText).toContain("schema validation");
  });

  it("caps total attempts across fallback models to prevent quota multiplication", async () => {
    const generate = vi
      .fn<LlmClient["generate"]>()
      .mockRejectedValue(new Error("429 RESOURCE_EXHAUSTED"));

    const res = await generateStructuredJsonWithClient(
      { generate },
      {
        models: ["m1", "m2", "m3", "m4"],
        systemPrompt: "sys",
        userText: "draft",
        schema: TestSchema,
        maxRetries: 2,
        maxTotalAttempts: 3,
      },
    );

    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("RATE_LIMIT");
    expect(generate).toHaveBeenCalledTimes(3);
  });

  it("stops retrying on JSON parse error once maxTotalAttempts is reached", async () => {
    const generate = vi.fn<LlmClient["generate"]>().mockResolvedValue("not json {{{");

    const res = await generateStructuredJsonWithClient(
      { generate },
      {
        models: ["m1", "m2"],
        systemPrompt: "sys",
        userText: "draft",
        schema: TestSchema,
        maxRetries: 2,
        maxTotalAttempts: 2,
      },
    );

    expect(res.ok).toBe(false);
    expect(generate).toHaveBeenCalledTimes(2);
  });
});
