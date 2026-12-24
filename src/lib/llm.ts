import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

export interface LlmJsonResult<T> {
  ok: true;
  data: T;
  model: string;
}

export interface LlmFailure {
  ok: false;
  reason: "NO_API_KEY" | "TIMEOUT" | "RATE_LIMIT" | "SCHEMA_ERROR" | "API_ERROR";
  message: string;
}

export type LlmResponse<T> = LlmJsonResult<T> | LlmFailure;

export interface LlmGenerateParams {
  model: string;
  systemPrompt: string;
  userText: string;
  inlineData?: { mimeType: string; dataBase64: string };
  maxOutputTokens: number;
  temperature: number;
  timeoutMs: number;
}

export interface LlmClient {
  generate: (params: LlmGenerateParams) => Promise<string>;
}

function getApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.LLM_API_KEY || undefined;
}

function getModelCandidates(): string[] {
  const primary = process.env.LLM_MODEL || "gemini-4-hydrogen";
  const fallbacks = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];
  return Array.from(new Set([primary, ...fallbacks]));
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return trimmed;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("LLM_TIMEOUT")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function createGeminiClient(apiKey: string): LlmClient {
  const ai = new GoogleGenAI({ apiKey });
  return {
    async generate(params: LlmGenerateParams): Promise<string> {
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
        { text: params.userText },
      ];
      if (params.inlineData) {
        parts.push({
          inlineData: {
            mimeType: params.inlineData.mimeType,
            data: params.inlineData.dataBase64,
          },
        });
      }

      const response = await withTimeout(
        ai.models.generateContent({
          model: params.model,
          contents: [{ role: "user", parts }],
          config: {
            systemInstruction: params.systemPrompt,
            responseMimeType: "application/json",
            temperature: params.temperature,
            maxOutputTokens: params.maxOutputTokens,
          },
        }),
        params.timeoutMs,
      );

      return response.text ?? "";
    },
  };
}

function summarizeZodError(err: z.ZodError): string {
  return err.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}

export async function generateStructuredJsonWithClient<T>(
  client: LlmClient,
  options: {
    models: string[];
    systemPrompt: string;
    userText: string;
    inlineData?: { mimeType: string; dataBase64: string };
    schema: z.ZodType<T>;
    timeoutMs?: number;
    maxRetries?: number;
    maxTotalAttempts?: number;
    maxOutputTokens?: number;
    temperature?: number;
  },
): Promise<LlmResponse<T>> {
  const timeoutMs = options.timeoutMs ?? parsePositiveInt(process.env.LLM_REQUEST_TIMEOUT_MS, 30000);
  const maxRetries = Math.max(0, options.maxRetries ?? 1);
  const maxTotalAttempts = Math.max(1, options.maxTotalAttempts ?? 3);
  const maxOutputTokens =
    options.maxOutputTokens ?? parsePositiveInt(process.env.LLM_MAX_TOKENS_PER_REQ, 2048);
  const temperature = options.temperature ?? 0.2;

  let lastReason: LlmFailure["reason"] = "API_ERROR";
  let lastMessage = "AI service unavailable.";
  let totalAttempts = 0;

  for (const model of options.models) {
    let promptText = options.userText;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (totalAttempts >= maxTotalAttempts) {
        return { ok: false, reason: lastReason, message: lastMessage };
      }
      totalAttempts += 1;

      try {
        const rawText = await client.generate({
          model,
          systemPrompt: options.systemPrompt,
          userText: promptText,
          inlineData: options.inlineData,
          maxOutputTokens,
          temperature,
          timeoutMs,
        });

        const cleaned = stripJsonFences(rawText);
        const parsedJson = JSON.parse(cleaned);
        const validated = options.schema.safeParse(parsedJson);

        if (!validated.success) {
          lastReason = "SCHEMA_ERROR";
          lastMessage = "AI response did not match expected schema.";
          promptText = `${options.userText}\n\nYour previous reply failed schema validation (${summarizeZodError(validated.error)}). Return strictly valid JSON matching the required schema only.`;
          continue;
        }

        return { ok: true, data: validated.data, model };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg === "LLM_TIMEOUT") {
          lastReason = "TIMEOUT";
          lastMessage = "AI request timed out.";
          break; // try next model
        }
        if (
          msg.includes("429") ||
          msg.toLowerCase().includes("quota") ||
          msg.toLowerCase().includes("rate") ||
          msg.includes("RESOURCE_EXHAUSTED")
        ) {
          lastReason = "RATE_LIMIT";
          lastMessage = "AI rate limit reached on primary model; tried fallback.";
          break; // immediately try next fallback model
        }
        if (msg.includes("404") || msg.toLowerCase().includes("not found")) {
          lastReason = "API_ERROR";
          lastMessage = `Model ${model} unavailable.`;
          break; // try next fallback model
        }
        lastReason = "API_ERROR";
        lastMessage = "AI request failed.";
      }
    }
  }

  return { ok: false, reason: lastReason, message: lastMessage };
}

export async function generateStructuredJson<T>(options: {
  systemPrompt: string;
  userText: string;
  inlineData?: { mimeType: string; dataBase64: string };
  schema: z.ZodType<T>;
  timeoutMs?: number;
  maxRetries?: number;
  maxTotalAttempts?: number;
  maxOutputTokens?: number;
  temperature?: number;
}): Promise<LlmResponse<T>> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: false,
      reason: "NO_API_KEY",
      message: "Gemini API key is not configured on the server.",
    };
  }

  return generateStructuredJsonWithClient(createGeminiClient(apiKey), {
    ...options,
    models: getModelCandidates(),
  });
}
