import { NextResponse } from "next/server";
import { requireServerAuthIfConfigured } from "@/lib/firebase/admin";
import { generateStructuredJson } from "@/lib/llm";
import {
  EXTRACTOR_PROMPT_VERSION,
  INVOICE_EXTRACTOR_SYSTEM_PROMPT,
  sanitizeUntrustedFileName,
  wrapUntrustedText,
} from "@/lib/prompts";
import {
  InvoiceExtractionSchema,
  MAX_UPLOAD_BYTES,
  verifyUploadMagicBytes,
} from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function POST(req: Request) {
  try {
    const authCheck = await requireServerAuthIfConfigured();
    if (!authCheck.ok) {
      return NextResponse.json(
        { source: "fallback", reason: authCheck.error, message: authCheck.message },
        { status: authCheck.status },
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { source: "fallback", reason: "MISSING_FILE", message: "No invoice file uploaded." },
        { status: 400 },
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          source: "fallback",
          reason: "INVALID_TYPE",
          message: "Supported formats: PDF, PNG, JPEG, WebP.",
        },
        { status: 400 },
      );
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          source: "fallback",
          reason: "FILE_TOO_LARGE",
          message: "File must be non-empty and under 4 MB.",
        },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!verifyUploadMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        {
          source: "fallback",
          reason: "INVALID_SIGNATURE",
          message: "File content does not match the declared PDF/image format.",
        },
        { status: 400 },
      );
    }
    const dataBase64 = buffer.toString("base64");

    const safeName = sanitizeUntrustedFileName(file.name);
    const timeoutMs = Number(process.env.LLM_REQUEST_TIMEOUT_MS_EXTRACTOR ?? 55000);
    const result = await generateStructuredJson({
      systemPrompt: INVOICE_EXTRACTOR_SYSTEM_PROMPT,
      userText: `Extract invoice fields from the attached file. Return null for any missing or unreadable field.\n${wrapUntrustedText("file_name", safeName)}`,
      inlineData: {
        mimeType: file.type,
        dataBase64,
      },
      schema: InvoiceExtractionSchema,
      timeoutMs,
      maxRetries: 1,
      maxTotalAttempts: 3,
      maxOutputTokens: Number(process.env.LLM_MAX_TOKENS_EXTRACTOR ?? 2048),
      temperature: 0,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          source: "fallback",
          reason: result.reason,
          message: `AI unavailable (${result.message}) — please review or enter details manually.`,
        },
        { status: result.reason === "RATE_LIMIT" ? 429 : 503 },
      );
    }

    return NextResponse.json({
      source: "ai",
      model: result.model,
      promptVersion: EXTRACTOR_PROMPT_VERSION,
      extraction: result.data,
    });
  } catch {
    return NextResponse.json(
      {
        source: "fallback",
        reason: "SERVER_ERROR",
        message: "AI unavailable — please enter details manually.",
      },
      { status: 500 },
    );
  }
}
