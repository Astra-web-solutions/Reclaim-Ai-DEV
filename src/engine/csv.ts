import { isValidIsoDate } from "./dates";
import type { IsoDate, Paise } from "./types";

export const CSV_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const CSV_MAX_ROWS = 2000;

export interface ParsedCsvInvoiceRow {
  rowNumber: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  buyerGstin: string;
  invoiceNumber: string;
  invoiceDate: IsoDate;
  deliveryDate: IsoDate | null;
  acceptanceDate: IsoDate | null;
  principalPaise: Paise;
  hasWrittenAgreement: boolean;
  agreedCreditDays: number | null;
}

export interface RejectedCsvRow {
  rowNumber: number;
  reason: string;
  raw: Record<string, string>;
}

export interface CsvImportResult {
  accepted: ParsedCsvInvoiceRow[];
  rejected: RejectedCsvRow[];
  rejectedCsv: string;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

/** Prevents spreadsheet CSV formula injection on exported error files. */
function escapeCsvCell(value: string): string {
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(value);
  const safe = needsFormulaGuard ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function normKey(header: string): string {
  return header.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function pick(row: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    const val = row[k];
    if (val !== undefined && val !== "") return val.trim();
  }
  return "";
}

function parseBool(val: string): boolean {
  const v = val.trim().toLowerCase();
  return v === "true" || v === "yes" || v === "1" || v === "y";
}

export function buildRejectedCsv(rejected: RejectedCsvRow[], headers: string[]): string {
  const cols = ["row_number", "error_reason", ...headers];
  const lines = [cols.map(escapeCsvCell).join(",")];
  for (const item of rejected) {
    const vals = [
      String(item.rowNumber),
      item.reason,
      ...headers.map((h) => item.raw[normKey(h)] ?? ""),
    ];
    lines.push(vals.map(escapeCsvCell).join(","));
  }
  return lines.join("\n");
}

/**
 * Pure deterministic CSV invoice loader & validator.
 * Checks size/row caps, date validity, positive integer paise conversion,
 * and deduplicates per (buyerName, invoiceNumber).
 */
export function parseInvoicesCsv(csvText: string): CsvImportResult {
  const byteSize = new TextEncoder().encode(csvText).byteLength;
  if (byteSize > CSV_MAX_BYTES) {
    return {
      accepted: [],
      rejected: [{ rowNumber: 0, reason: "CSV exceeds 2 MB limit.", raw: {} }],
      rejectedCsv: buildRejectedCsv([{ rowNumber: 0, reason: "CSV exceeds 2 MB limit.", raw: {} }], []),
    };
  }

  const rawLines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  if (rawLines.length < 2) {
    const err: RejectedCsvRow[] = [
      { rowNumber: 0, reason: "CSV must include a header row and at least 1 data row.", raw: {} },
    ];
    return { accepted: [], rejected: err, rejectedCsv: buildRejectedCsv(err, []) };
  }

  const headers = splitCsvLine(rawLines[0] ?? "");
  const normHeaders = headers.map(normKey);
  const dataLines = rawLines.slice(1);

  if (dataLines.length > CSV_MAX_ROWS) {
    const err: RejectedCsvRow[] = [
      { rowNumber: 0, reason: `CSV exceeds ${CSV_MAX_ROWS} row limit.`, raw: {} },
    ];
    return { accepted: [], rejected: err, rejectedCsv: buildRejectedCsv(err, headers) };
  }

  const accepted: ParsedCsvInvoiceRow[] = [];
  const rejected: RejectedCsvRow[] = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < dataLines.length; i++) {
    const rowNumber = i + 2;
    const cells = splitCsvLine(dataLines[i] ?? "");
    const raw: Record<string, string> = {};
    normHeaders.forEach((h, idx) => {
      raw[h] = cells[idx] ?? "";
    });

    const buyerName = pick(raw, ["buyername", "buyer", "company", "customer"]);
    const buyerEmail = pick(raw, ["buyeremail", "email"]);
    const buyerPhone = pick(raw, ["buyerphone", "phone", "mobile"]);
    const buyerGstin = pick(raw, ["buyergstin", "gstin"]);
    const invoiceNumber = pick(raw, ["invoicenumber", "invoiceno", "invno", "invoice"]);
    const invoiceDate = pick(raw, ["invoicedate", "date"]);
    const deliveryDateRaw = pick(raw, ["deliverydate", "delivery"]);
    const acceptanceDateRaw = pick(raw, ["acceptancedate", "acceptance", "grndate"]);
    const amountRaw = pick(raw, ["amountrupees", "amount", "principal", "principalrupees", "total"]);
    const paiseRaw = pick(raw, ["principalpaise", "paise"]);
    const writtenRaw = pick(raw, ["haswrittenagreement", "writtenagreement", "written"]);
    const creditDaysRaw = pick(raw, ["agreedcreditdays", "creditdays", "termsdays"]);

    if (!buyerName) {
      rejected.push({ rowNumber, reason: "Missing buyer_name", raw });
      continue;
    }
    if (!invoiceNumber) {
      rejected.push({ rowNumber, reason: "Missing invoice_number", raw });
      continue;
    }
    const dedupeKey = `${buyerName.toLowerCase()}::${invoiceNumber.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) {
      rejected.push({ rowNumber, reason: "Duplicate invoice_number for buyer", raw });
      continue;
    }
    if (!isValidIsoDate(invoiceDate)) {
      rejected.push({ rowNumber, reason: `Invalid invoice_date "${invoiceDate}" (expected YYYY-MM-DD)`, raw });
      continue;
    }

    const deliveryDate = deliveryDateRaw
      ? isValidIsoDate(deliveryDateRaw)
        ? deliveryDateRaw
        : null
      : null;
    if (deliveryDateRaw && !deliveryDate) {
      rejected.push({ rowNumber, reason: `Invalid delivery_date "${deliveryDateRaw}"`, raw });
      continue;
    }

    const acceptanceDate = acceptanceDateRaw
      ? isValidIsoDate(acceptanceDateRaw)
        ? acceptanceDateRaw
        : null
      : null;
    if (acceptanceDateRaw && !acceptanceDate) {
      rejected.push({ rowNumber, reason: `Invalid acceptance_date "${acceptanceDateRaw}"`, raw });
      continue;
    }

    let principalPaise = -1;
    if (paiseRaw) {
      const p = Number(paiseRaw.replace(/,/g, ""));
      if (Number.isInteger(p) && p > 0) principalPaise = p;
    } else if (amountRaw) {
      const a = Number(amountRaw.replace(/[₹,\s]/g, ""));
      if (Number.isFinite(a) && a > 0) principalPaise = Math.round(a * 100);
    }
    if (principalPaise <= 0 || !Number.isSafeInteger(principalPaise)) {
      rejected.push({ rowNumber, reason: "Invalid or non-positive invoice amount", raw });
      continue;
    }

    const hasWrittenAgreement = parseBool(writtenRaw);
    let agreedCreditDays: number | null = null;
    if (creditDaysRaw) {
      const d = Number(creditDaysRaw);
      if (!Number.isInteger(d) || d < 0 || d > 365) {
        rejected.push({ rowNumber, reason: `Invalid agreed_credit_days "${creditDaysRaw}"`, raw });
        continue;
      }
      agreedCreditDays = d;
    }

    seenKeys.add(dedupeKey);
    accepted.push({
      rowNumber,
      buyerName,
      buyerEmail: buyerEmail || "accounts@example.invalid",
      buyerPhone,
      buyerGstin,
      invoiceNumber,
      invoiceDate,
      deliveryDate,
      acceptanceDate,
      principalPaise,
      hasWrittenAgreement,
      agreedCreditDays: hasWrittenAgreement ? agreedCreditDays : null,
    });
  }

  return {
    accepted,
    rejected,
    rejectedCsv: rejected.length > 0 ? buildRejectedCsv(rejected, headers) : "",
  };
}
