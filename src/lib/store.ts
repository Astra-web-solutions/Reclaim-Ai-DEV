"use client";

import { BANK_RATE_BPS } from "@/engine/constants";
import { todayIstIso } from "@/engine/dates";
import type { Buyer, Invoice, IsoDate, Payment, SupplierProfile } from "@/engine/types";
import { DEFAULT_SUPPLIER_PROFILE, buildSampleSeed } from "./sample-seed";

export interface JudgeChecklistState {
  loadedSample: boolean;
  uploadedInvoice: boolean;
  confirmedInvoice: boolean;
  recordedPayment: boolean;
  draftedEmail: boolean;
}

export interface AppSettingsState {
  asOfOverride: IsoDate | null;
  bankRateBps: number;
}

export interface ReclaimState {
  version: 1;
  isJudgeMode: boolean;
  sampleLoaded: boolean;
  settings: AppSettingsState;
  profile: SupplierProfile;
  buyers: Buyer[];
  invoices: Invoice[];
  payments: Payment[];
  checklist: JudgeChecklistState;
}

const STORAGE_VERSION = 1;
const STORAGE_KEY = "reclaim_ai_mvp_state_v3";

export function migrateState(raw: unknown): ReclaimState {
  if (!raw || typeof raw !== "object") return createEmptyState(false);
  const parsed = raw as Partial<ReclaimState>;
  if (parsed.version !== STORAGE_VERSION || !Array.isArray(parsed.buyers)) {
    return createEmptyState(false);
  }
  const base = createEmptyState(Boolean(parsed.isJudgeMode));
  return {
    ...base,
    ...parsed,
    settings: {
      ...base.settings,
      ...(parsed.settings ?? {}),
    },
    profile: {
      ...base.profile,
      ...(parsed.profile ?? {}),
    },
    checklist: {
      ...base.checklist,
      ...(parsed.checklist ?? {}),
    },
  };
}

export function createEmptyState(isJudgeMode: boolean = false): ReclaimState {
  return {
    version: 1,
    isJudgeMode,
    sampleLoaded: false,
    settings: {
      asOfOverride: null,
      bankRateBps: BANK_RATE_BPS,
    },
    profile: { ...DEFAULT_SUPPLIER_PROFILE },
    buyers: [],
    invoices: [],
    payments: [],
    checklist: {
      loadedSample: false,
      uploadedInvoice: false,
      confirmedInvoice: false,
      recordedPayment: false,
      draftedEmail: false,
    },
  };
}

export function loadState(): ReclaimState {
  if (typeof window === "undefined") return createEmptyState(false);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState(false);
    return migrateState(JSON.parse(raw));
  } catch {
    return createEmptyState(false);
  }
}

export function saveState(state: ReclaimState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function clearState(): ReclaimState {
  const empty = createEmptyState(false);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem("reclaim_ai_mvp_state_v2");
      window.localStorage.removeItem("reclaim_ai_mvp_state_v1");
    } catch {
      // Ignore
    }
  }
  return empty;
}

export function mergeSampleData(current: ReclaimState): ReclaimState {
  const seed = buildSampleSeed(current.settings.asOfOverride ?? todayIstIso());
  const seedBuyerIds = new Set(seed.buyers.map((b) => b.id));
  const seedInvoiceIds = new Set(seed.invoices.map((i) => i.id));
  const seedPaymentIds = new Set(seed.payments.map((p) => p.id));

  // Remove legacy sample/pdf/syn/demo seed records AND dedupe current seed IDs so reloading never duplicates rows
  const isLegacySeed = (id: string) =>
    id.startsWith("sample-") ||
    id.startsWith("pdf-") ||
    id.startsWith("syn-") ||
    id.startsWith("demo-");
  const nonSampleBuyers = current.buyers.filter(
    (b) => b.provenance !== "sample" && !isLegacySeed(b.id) && !seedBuyerIds.has(b.id),
  );
  const nonSampleInvoices = current.invoices.filter(
    (i) => i.provenance !== "sample" && !isLegacySeed(i.id) && !seedInvoiceIds.has(i.id),
  );
  const nonSamplePayments = current.payments.filter(
    (p) => p.provenance !== "sample" && !isLegacySeed(p.id) && !seedPaymentIds.has(p.id),
  );

  const next: ReclaimState = {
    ...current,
    isJudgeMode: true,
    sampleLoaded: true,
    profile: current.profile.name ? current.profile : seed.profile,
    buyers: [...seed.buyers, ...nonSampleBuyers],
    invoices: [...seed.invoices, ...nonSampleInvoices],
    payments: [...seed.payments, ...nonSamplePayments],
    checklist: {
      ...current.checklist,
      loadedSample: true,
    },
  };
  saveState(next);
  return next;
}

export function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
