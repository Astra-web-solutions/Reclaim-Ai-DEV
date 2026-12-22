import { todayIstIso } from "@/engine/dates";
import type { Buyer, Invoice, IsoDate, Payment, SupplierProfile } from "@/engine/types";

export interface SeedData {
  profile: SupplierProfile;
  buyers: Buyer[];
  invoices: Invoice[];
  payments: Payment[];
}

export const DEFAULT_SUPPLIER_PROFILE: SupplierProfile = {
  name: "Kiran Precision Components (Sample)",
  email: "accounts@kiranprecision.example",
  phone: "+91 90000 10001",
  gstin: "27SYNTH0000A1Z5",
  supplierClass: "micro",
  isTrader: false,
  udyamRegistered: true,
};

/**
 * Loads the 6 synthetic GST invoices added in `sample data/`
 * (RAW INPUTS ONLY — zero pre-computed due dates, interest, stage, or priority!).
 * Contact emails/phones are synthetic `.example` placeholders.
 */
export function buildSampleSeed(asOf: IsoDate = todayIstIso()): SeedData {
  const buyers: Buyer[] = [
    {
      id: "syn-b01",
      name: "Sunrise Industrial Works (Sample)",
      email: "accounts@sunrise-industrial.example",
      phone: "+91 90000 10101",
      gstin: "27SYNTH0000B1Z4",
      provenance: "sample",
      createdAt: asOf,
    },
    {
      id: "syn-b02",
      name: "Reliance Precision Fabricators",
      email: "accounts@reliance-fab.example",
      phone: "+91 90000 10102",
      gstin: "27BBRPP9087M1ZY",
      provenance: "sample",
      createdAt: asOf,
    },
    {
      id: "syn-b03",
      name: "Kumar Engineering Works",
      email: "payables@kumar-eng.example",
      phone: "+91 90000 10103",
      gstin: "27BHPK7486M1ZV",
      provenance: "sample",
      createdAt: asOf,
    },
    {
      id: "syn-b04",
      name: "Shree Ganesh Fabrication Works",
      email: "accounts@shree-ganesh-fab.example",
      phone: "+91 90000 10104",
      gstin: "27AGHPS6789M1ZA",
      provenance: "sample",
      createdAt: asOf,
    },
    {
      id: "syn-b05",
      name: "Greenfield Foods & Processing",
      email: "finance@greenfield-foods.example",
      phone: "+91 90000 10105",
      gstin: "27PQRSX5678L1Z2",
      provenance: "sample",
      createdAt: asOf,
    },
    {
      id: "syn-b06",
      name: "K. K. Wagh Arts, Commerce, Science and Computer Science College, Nashik",
      email: "accounts@kkwagh-sample.example",
      phone: "+91 90000 10106",
      gstin: "27AAATK4127G1ZT",
      provenance: "sample",
      createdAt: asOf,
    },
  ];

  // Exact raw invoice inputs from the 6 synthetic GST invoice PNGs:
  const invoices: Invoice[] = [
    {
      id: "syn-inv-001",
      buyerId: "syn-b01",
      invoiceNumber: "KPC/26-27/041",
      invoiceDate: "2026-11-10",
      deliveryDate: "2026-11-10",
      acceptanceDate: null,
      principalPaise: 44_840 * 100, // ₹44,840.00
      hasWrittenAgreement: true,
      agreedCreditDays: 30,
      status: "confirmed",
      provenance: "sample",
      unreadableFields: [],
      fieldQuotes: {
        invoiceNumber: "Invoice No. KPC/26-27/041",
        invoiceDate: "Invoice Date 10-Nov-2026",
        deliveryDate: "Delivery Date 10-Nov-2026",
        principalPaise: "Grand Total ₹ 44,840.00",
        agreedCreditDays: "Payment Terms Net 30 Days (PO SIW/PO/2026/118)",
      },
      sourceFileName: "sample-05-sunrise-industrial.pdf",
      createdAt: asOf,
    },
    {
      id: "syn-inv-002",
      buyerId: "syn-b02",
      invoiceNumber: "PMT/26-27/214",
      invoiceDate: "2026-12-05",
      deliveryDate: "2026-12-05",
      acceptanceDate: null,
      principalPaise: 67_024 * 100, // ₹67,024.00
      hasWrittenAgreement: true,
      agreedCreditDays: 15,
      status: "confirmed",
      provenance: "sample",
      unreadableFields: [],
      fieldQuotes: {
        invoiceNumber: "Invoice No. PMT/26-27/214",
        invoiceDate: "Invoice Date 05-Dec-2026",
        deliveryDate: "Delivery Date 05-Dec-2026",
        principalPaise: "Grand Total ₹ 67,024.00",
        agreedCreditDays: "Payment Terms Net 15 Days (PO RPF/PO/1187/2026)",
      },
      sourceFileName: "sample-01-reliance-precision.pdf",
      createdAt: asOf,
    },
    {
      id: "syn-inv-003",
      buyerId: "syn-b03",
      invoiceNumber: "SOI/26-27/186",
      invoiceDate: "2026-11-28",
      deliveryDate: "2026-11-28",
      acceptanceDate: null,
      principalPaise: 166_262 * 100, // ₹1,66,262.00
      hasWrittenAgreement: true,
      agreedCreditDays: 30,
      status: "confirmed",
      provenance: "sample",
      unreadableFields: [],
      fieldQuotes: {
        invoiceNumber: "Invoice No. SOI/26-27/186",
        invoiceDate: "Invoice Date 28-Nov-2026",
        deliveryDate: "Delivery Date 28-Nov-2026",
        principalPaise: "Grand Total ₹ 1,66,262.00",
        agreedCreditDays: "Payment Terms Net 30 Days (PO KEW/PO/509/2026)",
      },
      sourceFileName: "sample-02-kumar-engineering.pdf",
      createdAt: asOf,
    },
    {
      id: "syn-inv-004",
      buyerId: "syn-b04",
      invoiceNumber: "SE/26-27/079",
      invoiceDate: "2026-11-20",
      deliveryDate: "2026-11-20",
      acceptanceDate: null,
      principalPaise: 174_168 * 100, // ₹1,74,168.00
      hasWrittenAgreement: true,
      agreedCreditDays: 45,
      status: "confirmed",
      provenance: "sample",
      unreadableFields: [],
      fieldQuotes: {
        invoiceNumber: "Invoice No. SE/26-27/079",
        invoiceDate: "Invoice Date 20-Nov-2026",
        deliveryDate: "Delivery Date 20-Nov-2026",
        principalPaise: "Grand Total ₹ 1,74,168.00",
        agreedCreditDays: "Payment Terms Net 45 Days (PO PO/SGF/445/2026)",
      },
      sourceFileName: "sample-06-shree-ganesh-fab.pdf",
      createdAt: asOf,
    },
    {
      id: "syn-inv-005",
      buyerId: "syn-b05",
      invoiceNumber: "MPS/26-27/044",
      invoiceDate: "2026-12-05",
      deliveryDate: "2026-12-05",
      acceptanceDate: null,
      principalPaise: 49_560 * 100, // ₹49,560.00
      hasWrittenAgreement: true,
      agreedCreditDays: 30,
      status: "confirmed",
      provenance: "sample",
      unreadableFields: [],
      fieldQuotes: {
        invoiceNumber: "Invoice No. MPS/26-27/044",
        invoiceDate: "Invoice Date 05-Dec-2026",
        deliveryDate: "Challan Date 05-Dec-2026",
        principalPaise: "Grand Total ₹ 49,560.00",
        agreedCreditDays: "Net 30 days from invoice date (PO GFP/PO/118)",
      },
      sourceFileName: "sample-04-greenfield-foods.pdf",
      createdAt: asOf,
    },
    {
      id: "syn-inv-006",
      buyerId: "syn-b06",
      invoiceNumber: "NLE/26-27/305",
      invoiceDate: "2026-12-08",
      deliveryDate: "2026-12-08",
      acceptanceDate: null,
      principalPaise: 137_470 * 100, // ₹1,37,470.00
      hasWrittenAgreement: true,
      agreedCreditDays: 30,
      status: "confirmed",
      provenance: "sample",
      unreadableFields: [],
      fieldQuotes: {
        invoiceNumber: "Invoice No. NLE/26-27/305",
        invoiceDate: "Invoice Date 08-Dec-2026",
        deliveryDate: "Delivery Date 08-Dec-2026",
        principalPaise: "Grand Total ₹ 1,37,470.00",
        agreedCreditDays: "Payment Terms Net 30 Days (PO KKW/PO/872/2026)",
      },
      sourceFileName: "sample-03-kkwagh-college.pdf",
      createdAt: asOf,
    },
  ];

  const payments: Payment[] = [];

  return {
    profile: DEFAULT_SUPPLIER_PROFILE,
    buyers,
    invoices,
    payments,
  };
}
