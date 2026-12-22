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

function getApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.LLM_API_KEY || undefined;
}

function getModelCandidates(): string[] {
  const primary = process.env.LLM_MODEL || "gemini-4-hydrogen";
  const fallbacks = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];
  return Array.from(new Set([primary, ...fallbacks]));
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

export async function generateStructuredJson<T>(options: {
  systemPrompt: string;
  userText: string;
  inlineData?: { mimeType: string; dataBase64: string };
  schema: z.ZodType<T>;
  timeoutMs?: number;
  maxRetries?: number;
}): Promise<LlmResponse<T>> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: false,
      reason: "NO_API_KEY",
      message: "Gemini API key is not configured on the server.",
    };
  }

  const models = getModelCandidates();
  const timeoutMs = options.timeoutMs ?? Number(process.env.LLM_REQUEST_TIMEOUT_MS ?? 30000);
  const maxRetries = options.maxRetries ?? 1;
  const ai = new GoogleGenAI({ apiKey });

  let lastReason: LlmFailure["reason"] = "API_ERROR";
  let lastMessage = "AI service unavailable.";

  for (const model of models) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
          { text: options.userText },
        ];
        if (options.inlineData) {
          parts.push({
            inlineData: {
              mimeType: options.inlineData.mimeType,
              data: options.inlineData.dataBase64,
            },
          });
        }

        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: [{ role: "user", parts }],
            config: {
              systemInstruction: options.systemPrompt,
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
          timeoutMs,
        );

        const rawText = response.text ?? "";
        const cleaned = stripJsonFences(rawText);
        const parsedJson = JSON.parse(cleaned);
        const validated = options.schema.safeParse(parsedJson);

        if (!validated.success) {
          lastReason = "SCHEMA_ERROR";
          lastMessage = "AI response did not match expected schema.";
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
          break; // immediately try next fallback model!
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
