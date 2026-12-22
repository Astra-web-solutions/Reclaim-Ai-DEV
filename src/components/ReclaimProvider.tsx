"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { computeAllBuyerCases, computeBuyerCase, todayIstIso } from "@/engine";
import type { ParsedCsvInvoiceRow } from "@/engine/csv";
import type {
  Buyer,
  BuyerCaseResult,
  Invoice,
  IsoDate,
  Payment,
  SupplierProfile,
} from "@/engine/types";
import {
  clearState,
  createEmptyState,
  loadState,
  mergeSampleData,
  saveState,
  uid,
  type AppSettingsState,
  type JudgeChecklistState,
  type ReclaimState,
} from "@/lib/store";

interface ReclaimContextValue {
  hydrated: boolean;
  asOf: IsoDate;
  bankRateBps: number;
  state: ReclaimState;
  cases: BuyerCaseResult[];
  getCaseById: (buyerId: string) => BuyerCaseResult | null;
  continueAsJudge: (loadSamples: boolean) => void;
  loadSampleData: () => void;
  resetDemo: () => void;
  updateSettings: (patch: Partial<AppSettingsState>) => void;
  updateProfile: (patch: Partial<SupplierProfile>) => void;
  addBuyer: (buyer: Buyer) => void;
  updateBuyer: (buyer: Buyer) => void;
  deleteBuyer: (buyerId: string) => void;
  addInvoice: (invoice: Invoice) => void;
  updateInvoice: (invoice: Invoice) => void;
  deleteInvoice: (invoiceId: string) => void;
  confirmInvoice: (invoiceId: string, patch?: Partial<Invoice>) => void;
  bulkImportCsv: (rows: ParsedCsvInvoiceRow[]) => { addedBuyers: number; addedInvoices: number };
  addPayment: (payment: Payment) => void;
  deletePayment: (paymentId: string) => void;
  markChecklist: (key: keyof JudgeChecklistState) => void;
}

const ReclaimContext = createContext<ReclaimContextValue | null>(null);

export function ReclaimProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<ReclaimState>(() => createEmptyState(false));
  const systemToday = useMemo(() => todayIstIso(), []);
  const asOf = state.settings.asOfOverride ?? systemToday;
  const bankRateBps = state.settings.bankRateBps;

  useEffect(() => {
    setState(loadState());
    setHydrated(true);
  }, []);

  const commit = useCallback((updater: (prev: ReclaimState) => ReclaimState) => {
    setState((prev) => {
      const next = updater(prev);
      saveState(next);
      return next;
    });
  }, []);

  const continueAsJudge = useCallback((loadSamples: boolean) => {
    setState((prev) => {
      if (loadSamples) {
        return mergeSampleData({ ...prev, isJudgeMode: true });
      }
      const next: ReclaimState = { ...prev, isJudgeMode: true };
      saveState(next);
      return next;
    });
  }, []);

  const loadSampleData = useCallback(() => {
    setState((prev) => mergeSampleData(prev));
  }, []);

  const resetDemo = useCallback(() => {
    setState(clearState());
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<AppSettingsState>) => {
      commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [commit],
  );

  const updateProfile = useCallback(
    (patch: Partial<SupplierProfile>) => {
      commit((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
    },
    [commit],
  );

  const addBuyer = useCallback(
    (buyer: Buyer) => {
      commit((prev) => ({ ...prev, buyers: [buyer, ...prev.buyers] }));
    },
    [commit],
  );

  const updateBuyer = useCallback(
    (buyer: Buyer) => {
      commit((prev) => ({
        ...prev,
        buyers: prev.buyers.map((b) => (b.id === buyer.id ? buyer : b)),
      }));
    },
    [commit],
  );

  const deleteBuyer = useCallback(
    (buyerId: string) => {
      commit((prev) => ({
        ...prev,
        buyers: prev.buyers.filter((b) => b.id !== buyerId),
        invoices: prev.invoices.filter((i) => i.buyerId !== buyerId),
        payments: prev.payments.filter((p) => p.buyerId !== buyerId),
      }));
    },
    [commit],
  );

  const addInvoice = useCallback(
    (invoice: Invoice) => {
      commit((prev) => ({
        ...prev,
        invoices: [invoice, ...prev.invoices],
        checklist: {
          ...prev.checklist,
          uploadedInvoice: prev.checklist.uploadedInvoice || invoice.provenance === "ai-suggested",
          confirmedInvoice: prev.checklist.confirmedInvoice || invoice.status === "confirmed",
        },
      }));
    },
    [commit],
  );

  const updateInvoice = useCallback(
    (invoice: Invoice) => {
      commit((prev) => ({
        ...prev,
        invoices: prev.invoices.map((i) => (i.id === invoice.id ? invoice : i)),
      }));
    },
    [commit],
  );

  const deleteInvoice = useCallback(
    (invoiceId: string) => {
      commit((prev) => ({
        ...prev,
        invoices: prev.invoices.filter((i) => i.id !== invoiceId),
        payments: prev.payments.filter((p) => p.invoiceId !== invoiceId),
      }));
    },
    [commit],
  );

  const confirmInvoice = useCallback(
    (invoiceId: string, patch?: Partial<Invoice>) => {
      commit((prev) => ({
        ...prev,
        invoices: prev.invoices.map((i) =>
          i.id === invoiceId
            ? {
                ...i,
                ...patch,
                status: "confirmed",
                provenance: "confirmed",
              }
            : i,
        ),
        checklist: {
          ...prev.checklist,
          confirmedInvoice: true,
        },
      }));
    },
    [commit],
  );

  const bulkImportCsv = useCallback(
    (rows: ParsedCsvInvoiceRow[]) => {
      let addedBuyers = 0;
      let addedInvoices = 0;

      commit((prev) => {
        const nextBuyers = [...prev.buyers];
        const nextInvoices = [...prev.invoices];
        const buyerByName = new Map<string, Buyer>();
        for (const b of nextBuyers) buyerByName.set(b.name.toLowerCase(), b);

        const existingInvKeys = new Set(
          nextInvoices.map((i) => `${i.buyerId}::${i.invoiceNumber.toLowerCase()}`),
        );

        for (const row of rows) {
          let buyer = buyerByName.get(row.buyerName.toLowerCase());
          if (!buyer) {
            buyer = {
              id: uid("buyer"),
              name: row.buyerName,
              email: row.buyerEmail,
              phone: row.buyerPhone,
              gstin: row.buyerGstin || undefined,
              provenance: "manual",
              createdAt: asOf,
            };
            nextBuyers.unshift(buyer);
            buyerByName.set(buyer.name.toLowerCase(), buyer);
            addedBuyers += 1;
          }

          const invKey = `${buyer.id}::${row.invoiceNumber.toLowerCase()}`;
          if (existingInvKeys.has(invKey)) continue;
          existingInvKeys.add(invKey);

          nextInvoices.unshift({
            id: uid("inv"),
            buyerId: buyer.id,
            invoiceNumber: row.invoiceNumber,
            invoiceDate: row.invoiceDate,
            deliveryDate: row.deliveryDate,
            acceptanceDate: row.acceptanceDate,
            principalPaise: row.principalPaise,
            hasWrittenAgreement: row.hasWrittenAgreement,
            agreedCreditDays: row.agreedCreditDays,
            status: "confirmed",
            provenance: "confirmed",
            unreadableFields: [],
            fieldQuotes: {},
            createdAt: asOf,
          });
          addedInvoices += 1;
        }

        return {
          ...prev,
          buyers: nextBuyers,
          invoices: nextInvoices,
          checklist: {
            ...prev.checklist,
            confirmedInvoice: prev.checklist.confirmedInvoice || addedInvoices > 0,
          },
        };
      });

      return { addedBuyers, addedInvoices };
    },
    [asOf, commit],
  );

  const addPayment = useCallback(
    (payment: Payment) => {
      commit((prev) => ({
        ...prev,
        payments: [payment, ...prev.payments],
        checklist: {
          ...prev.checklist,
          recordedPayment: true,
        },
      }));
    },
    [commit],
  );

  const deletePayment = useCallback(
    (paymentId: string) => {
      commit((prev) => ({
        ...prev,
        payments: prev.payments.filter((p) => p.id !== paymentId),
      }));
    },
    [commit],
  );

  const markChecklist = useCallback(
    (key: keyof JudgeChecklistState) => {
      commit((prev) => ({
        ...prev,
        checklist: {
          ...prev.checklist,
          [key]: true,
        },
      }));
    },
    [commit],
  );

  const cases = useMemo(
    () =>
      computeAllBuyerCases(state.buyers, state.invoices, state.payments, state.profile, asOf, {
        bankRateBps,
      }),
    [state.buyers, state.invoices, state.payments, state.profile, asOf, bankRateBps],
  );

  const getCaseById = useCallback(
    (buyerId: string) => {
      const buyer = state.buyers.find((b) => b.id === buyerId);
      if (!buyer) return null;
      return computeBuyerCase(buyer, state.invoices, state.payments, state.profile, asOf, {
        bankRateBps,
      });
    },
    [state.buyers, state.invoices, state.payments, state.profile, asOf, bankRateBps],
  );

  const value = useMemo<ReclaimContextValue>(
    () => ({
      hydrated,
      asOf,
      bankRateBps,
      state,
      cases,
      getCaseById,
      continueAsJudge,
      loadSampleData,
      resetDemo,
      updateSettings,
      updateProfile,
      addBuyer,
      updateBuyer,
      deleteBuyer,
      addInvoice,
      updateInvoice,
      deleteInvoice,
      confirmInvoice,
      bulkImportCsv,
      addPayment,
      deletePayment,
      markChecklist,
    }),
    [
      hydrated,
      asOf,
      bankRateBps,
      state,
      cases,
      getCaseById,
      continueAsJudge,
      loadSampleData,
      resetDemo,
      updateSettings,
      updateProfile,
      addBuyer,
      updateBuyer,
      deleteBuyer,
      addInvoice,
      updateInvoice,
      deleteInvoice,
      confirmInvoice,
      bulkImportCsv,
      addPayment,
      deletePayment,
      markChecklist,
    ],
  );

  return <ReclaimContext.Provider value={value}>{children}</ReclaimContext.Provider>;
}

export function useReclaim() {
  const ctx = useContext(ReclaimContext);
  if (!ctx) throw new Error("useReclaim must be used within ReclaimProvider");
  return ctx;
}
