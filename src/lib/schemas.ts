import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const IsoDateSchema = z
  .string()
  .regex(isoDateRegex, "Expected YYYY-MM-DD UTC date")
  .refine((v) => {
    const [y, m, d] = v.split("-").map(Number);
    if (!y || !m || !d) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, "Invalid calendar date");

export const PaiseSchema = z.coerce.number().int().safe().nonnegative();

export const BuyerInputSchema = z.object({
  name: z.string().trim().min(2, "Buyer name is required").max(120),
  email: z.string().trim().email("Valid email required").or(z.literal("")),
  phone: z.string().trim().max(24).optional().default(""),
  gstin: z.string().trim().max(32).optional().default(""),
  unresponsive: z.boolean().optional().default(false),
});

export const InvoiceExtractionSchema = z.object({
  buyerName: z.string().trim().min(1).nullable(),
  invoiceNumber: z.string().trim().min(1).nullable(),
  invoiceDate: IsoDateSchema.nullable(),
  deliveryDate: IsoDateSchema.nullable(),
  acceptanceDate: IsoDateSchema.nullable(),
  principalPaise: z.number().int().safe().nonnegative().nullable(),
  hasWrittenAgreement: z.boolean().nullable(),
  agreedCreditDays: z.number().int().safe().min(0).max(365).nullable(),
  unreadableFields: z.array(z.string()).default([]),
  fieldQuotes: z.record(z.string(), z.string()).default({}),
});

export type InvoiceExtraction = z.infer<typeof InvoiceExtractionSchema>;

export const ManualInvoiceSchema = z.object({
  buyerId: z.string().min(1, "Select or create a buyer"),
  invoiceNumber: z.string().trim().min(1, "Invoice number is required").max(60),
  invoiceDate: IsoDateSchema,
  deliveryDate: IsoDateSchema.nullable(),
  acceptanceDate: IsoDateSchema.nullable(),
  principalRupees: z.coerce
    .number()
    .positive("Amount must be greater than 0")
    .max(1_000_000_000, "Amount too large"),
  hasWrittenAgreement: z.boolean(),
  agreedCreditDays: z.coerce.number().int().safe().min(0).max(365).nullable(),
});

export const PaymentInputSchema = z.object({
  invoiceId: z.string().min(1),
  buyerId: z.string().min(1),
  amountRupees: z.coerce.number().positive("Payment must be greater than 0"),
  paidDate: IsoDateSchema,
  reference: z.string().trim().max(80).optional().default(""),
});

export const EmailDraftRequestSchema = z.object({
  buyerName: z.string().trim().min(1).max(120),
  supplierName: z.string().trim().min(1).max(120),
  stage: z.coerce.number().int().min(1).max(4),
  channel: z.enum(["email", "whatsapp"]).default("email"),
  totalDueFormatted: z.string().min(1),
  principalFormatted: z.string().min(1),
  interestFormatted: z.string().min(1),
  appointedDueDateDisplay: z.string().min(1),
  daysOverdue: z.coerce.number().int().nonnegative(),
  invoiceNumbers: z.string().min(1),
  invoiceCount: z.coerce.number().int().positive().optional().default(1),
  creditTermsSummary: z.string().max(120).optional().default("MSMED statutory terms"),
  partialPaidFormatted: z.string().optional().default(""),
  lastPaymentDateDisplay: z.string().optional().default(""),
  hasMissingAcceptanceProof: z.boolean().optional().default(false),
  isUnresponsive: z.boolean().optional().default(false),
  customNote: z.string().trim().max(300).optional().default(""),
  hasExposure43Bh: z.boolean(),
  asOfDisplay: z.string().min(1),
});

export type EmailDraftRequest = z.infer<typeof EmailDraftRequestSchema>;

export const LlmDraftOutputSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  templateBody: z.string().trim().min(20).max(4000),
  usedPlaceholders: z.array(z.string()).default([]),
});

export type LlmDraftOutput = z.infer<typeof LlmDraftOutputSchema>;
