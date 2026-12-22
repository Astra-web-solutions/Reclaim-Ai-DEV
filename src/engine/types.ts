export type Paise = number; // Whole integer paise (₹1 = 100 paise)
export type Bps = number; // Basis points (100 bps = 1%)
export type IsoDate = string; // Strict UTC YYYY-MM-DD

export type SupplierClass = "micro" | "small" | "medium";

export type Provenance = "ai-suggested" | "confirmed" | "engine" | "sample" | "manual";

export type Stage = 0 | 1 | 2 | 3 | 4;

export interface Calc<T> {
  value: T;
  formula: string;
  inputs: Record<string, string | number | boolean | null>;
  unverifiedNotes: string[];
}

export interface SupplierProfile {
  name: string;
  email: string;
  phone: string;
  gstin?: string;
  supplierClass: SupplierClass;
  isTrader: boolean;
  udyamRegistered: boolean;
}

export interface Buyer {
  id: string;
  name: string;
  email: string;
  phone: string;
  gstin?: string;
  unresponsive?: boolean;
  provenance: Provenance;
  createdAt: IsoDate;
}

export interface Invoice {
  id: string;
  buyerId: string;
  invoiceNumber: string;
  invoiceDate: IsoDate;
  deliveryDate: IsoDate | null;
  acceptanceDate: IsoDate | null;
  principalPaise: Paise;
  hasWrittenAgreement: boolean;
  agreedCreditDays: number | null;
  status: "unconfirmed" | "confirmed";
  provenance: Provenance;
  unreadableFields: string[];
  fieldQuotes: Record<string, string>;
  sourceFileName?: string;
  createdAt: IsoDate;
}

export interface Payment {
  id: string;
  invoiceId: string;
  buyerId: string;
  amountPaise: Paise;
  paidDate: IsoDate;
  reference?: string;
  provenance: Provenance;
  createdAt: IsoDate;
}

export interface GapAlert {
  code:
    | "MISSING_WRITTEN_AGREEMENT"
    | "MISSING_AGREED_DAYS"
    | "AGREED_DAYS_CAPPED_45"
    | "MISSING_ACCEPTANCE_PROOF"
    | "MISSING_DELIVERY_PROOF"
    | "UNREADABLE_FIELDS"
    | "UNCONFIRMED_INVOICE";
  severity: "info" | "warn" | "block";
  invoiceId?: string;
  message: string;
}

export interface InvoiceClockResult {
  baseDate: IsoDate;
  baseSource: "acceptanceDate" | "deliveryDate" | "invoiceDate";
  creditDaysApplied: number;
  cappedAt45: boolean;
  appointedDueDate: IsoDate;
  interestStartDate: IsoDate;
  nextFyEndDate: IsoDate;
  daysOverdue: number;
  blocked: boolean;
  blockReason?: string;
}

export interface InterestPeriodBreakdown {
  from: IsoDate;
  to: IsoDate;
  days: number;
  kind: "full_month_compound" | "partial_month_simple";
  openingPaise: Paise;
  interestPaise: Paise;
  closingPaise: Paise;
}

export interface InvoiceInterestResult {
  principalRemainingPaise: Paise;
  totalPaidPaise: Paise;
  interestPaise: Paise;
  totalDuePaise: Paise;
  annualRateBps: Bps;
  monthlyRateDisplay: string;
  fullMonths: number;
  partialDays: number;
  periods: InterestPeriodBreakdown[];
}

export interface InvoiceComputation {
  invoice: Invoice;
  payments: Payment[];
  clock: Calc<InvoiceClockResult>;
  interest: Calc<InvoiceInterestResult>;
  exposure43Bh: Calc<boolean>;
  gaps: GapAlert[];
}

export interface PriorityFactor {
  key: "outstanding" | "age" | "interest" | "exposure" | "gap_or_risk";
  label: string;
  score: number;
  maxScore: number;
  detail: string;
}

export interface EngineSettings {
  bankRateBps: Bps;
}

export interface ActionRecommendation {
  tone: "monitor" | "soft" | "firm" | "urgent" | "escalate";
  headline: string;
  guidance: string;
  flags: Array<
    | "RECENT_PAYMENT_30D"
    | "CONSOLIDATE_3PLUS"
    | "MSEFC_ELIGIBLE"
    | "MISSING_ACCEPTANCE_PROOF"
    | "BLOCKED_AGREEMENT"
    | "UNCONFIRMED_PENDING"
    | "TAX_EXPOSURE_43BH"
  >;
}

export interface BuyerCaseResult {
  buyer: Buyer;
  asOf: IsoDate;
  bankRateBps: Bps;
  invoiceCount: number;
  confirmedInvoiceCount: number;
  unconfirmedInvoiceCount: number;
  invoices: InvoiceComputation[];
  totalPrincipalPaise: Paise;
  totalPaidPaise: Paise;
  outstandingPrincipalPaise: Paise;
  totalInterestPaise: Paise;
  totalDuePaise: Paise;
  maxDaysOverdue: number;
  earliestDueDate: IsoDate | null;
  nextFyEndDate: IsoDate | null;
  hasExposure43Bh: boolean;
  stage: Stage;
  stageLabel: string;
  stageAction: string;
  recommendation: ActionRecommendation;
  priorityScore: number;
  priorityFactors: PriorityFactor[];
  priorityReason: string;
  gaps: GapAlert[];
  unverifiedNotes: string[];
}
