"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CloudUpload,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Lock,
  Maximize2,
  Sparkles,
} from "lucide-react";
import { parseInvoicesCsv, type CsvImportResult } from "@/engine/csv";
import { parseRupeesToPaise } from "@/engine/format";
import { DocumentPreviewModal } from "@/components/DocumentPreviewModal";
import { useReclaim } from "@/components/ReclaimProvider";
import { ManualInvoiceSchema, type InvoiceExtraction } from "@/lib/schemas";
import { uid } from "@/lib/store";

interface SampleInvoiceItem {
  name: string;
  label: string;
  url: string;
  mimeType: string;
}

export default function NewInvoicePage() {
  const router = useRouter();
  const { hydrated, asOf, state, addBuyer, addInvoice, bulkImportCsv, markChecklist } = useReclaim();

  const [csvResult, setCsvResult] = useState<CsvImportResult | null>(null);
  const [csvMessage, setCsvMessage] = useState<string | null>(null);

  const [sampleInvoices, setSampleInvoices] = useState<SampleInvoiceItem[]>([]);
  const [extracting, setExtracting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/sample-invoices")
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: { items?: SampleInvoiceItem[] }) => {
        if (active && Array.isArray(data.items)) {
          setSampleInvoices(data.items);
        }
      })
      .catch(() => {
        // Keep empty if sample listing unavailable
      });
    return () => {
      active = false;
    };
  }, []);
  const [activeSampleName, setActiveSampleName] = useState<string | null>(null);
  const [extractNotice, setExtractNotice] = useState<{
    kind: "ai" | "fallback" | "error";
    text: string;
    detail?: string;
  } | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string | undefined>(undefined);
  const [isAiSuggested, setIsAiSuggested] = useState(false);
  const [unreadableFields, setUnreadableFields] = useState<string[]>([]);
  const [fieldQuotes, setFieldQuotes] = useState<Record<string, string>>({});

  // Local preview of the uploaded/sample document (object URL, revoked on replace/unmount)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<{
    name: string;
    size: number;
    type: "pdf" | "image";
  } | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const previewUrlRef = useRef<string | null>(null);

  const setPreviewForFile = (file: File) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    setPreviewMeta({
      name: file.name,
      size: file.size,
      type: file.type === "application/pdf" ? "pdf" : "image",
    });
  };

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  // Editable review form (unconfirmed until explicit confirm click!)
  const [selectedBuyerId, setSelectedBuyerId] = useState<string>("__new__");
  const initializedBuyerRef = useRef(false);

  useEffect(() => {
    if (hydrated && !initializedBuyerRef.current) {
      initializedBuyerRef.current = true;
      if (state.buyers.length > 0 && state.buyers[0]) {
        setSelectedBuyerId(state.buyers[0].id);
      }
    }
  }, [hydrated, state.buyers]);
  const [newBuyerName, setNewBuyerName] = useState("");
  const [newBuyerEmail, setNewBuyerEmail] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(asOf);
  const [deliveryDate, setDeliveryDate] = useState("");
  const [acceptanceDate, setAcceptanceDate] = useState("");
  const [principalRupees, setPrincipalRupees] = useState("");
  const [hasWrittenAgreement, setHasWrittenAgreement] = useState(false);
  const [agreedCreditDays, setAgreedCreditDays] = useState("30");
  const [formError, setFormError] = useState<string | null>(null);

  const applyExtraction = (ext: InvoiceExtraction, fileName: string) => {
    setSourceFileName(fileName);
    setIsAiSuggested(true);
    setUnreadableFields(ext.unreadableFields ?? []);
    setFieldQuotes(ext.fieldQuotes ?? {});

    // Clear previous values so null fields never inherit stale data from an earlier upload
    setNewBuyerName("");
    setNewBuyerEmail("");
    setInvoiceNumber("");
    setInvoiceDate(asOf);
    setDeliveryDate("");
    setAcceptanceDate("");
    setPrincipalRupees("");
    setHasWrittenAgreement(false);
    setAgreedCreditDays("30");

    if (ext.buyerName) {
      const existing = state.buyers.find(
        (b) => b.name.toLowerCase() === ext.buyerName!.toLowerCase(),
      );
      if (existing) {
        setSelectedBuyerId(existing.id);
      } else {
        setSelectedBuyerId("__new__");
        setNewBuyerName(ext.buyerName);
      }
    }
    if (ext.invoiceNumber) setInvoiceNumber(ext.invoiceNumber);
    if (ext.invoiceDate) setInvoiceDate(ext.invoiceDate);
    setDeliveryDate(ext.deliveryDate ?? "");
    setAcceptanceDate(ext.acceptanceDate ?? "");
    if (ext.principalPaise !== null) {
      setPrincipalRupees((ext.principalPaise / 100).toFixed(2));
    }
    if (ext.hasWrittenAgreement !== null) {
      setHasWrittenAgreement(ext.hasWrittenAgreement);
    }
    if (ext.agreedCreditDays !== null) {
      setAgreedCreditDays(String(ext.agreedCreditDays));
    }
  };

  const runExtraction = async (file: File) => {
    setExtracting(true);
    setExtractNotice(null);
    setFormError(null);
    setPreviewForFile(file);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/invoices/extract", { method: "POST", body: fd });
      const data = await res.json();

      if (!res.ok || data.source !== "ai") {
        setExtractNotice({
          kind: "fallback",
          text: data.message ?? "AI unavailable — please fill invoice details manually below.",
          detail: `Source: ${file.name}`,
        });
        setSourceFileName(file.name);
        return;
      }

      const ext = data.extraction as InvoiceExtraction;
      applyExtraction(ext, file.name);
      markChecklist("uploadedInvoice");
      const filledCount = [
        ext.buyerName,
        ext.invoiceNumber,
        ext.invoiceDate,
        ext.deliveryDate,
        ext.acceptanceDate,
        ext.principalPaise,
        ext.hasWrittenAgreement,
        ext.agreedCreditDays,
      ].filter((v) => v !== null).length;
      setExtractNotice({
        kind: "ai",
        text: `Extracted via ${data.model ?? "Gemini"} as UNCONFIRMED — review before confirming.`,
        detail: `Source: ${file.name} · ${filledCount} fields pre-filled`,
      });
    } catch {
      setExtractNotice({
        kind: "error",
        text: "Network error during extraction — please fill invoice details manually below.",
        detail: `Source: ${file.name}`,
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    setActiveSampleName(null);
    if (file) void runExtraction(file);
  };

  const handleUseSampleFile = async (url: string, name: string, mimeType: string) => {
    setActiveSampleName(name);
    setExtracting(true);
    setExtractNotice(null);
    try {
      const res = await fetch(url);
      if (!res.ok) {
        setExtractNotice({
          kind: "error",
          text: `Could not load sample invoice (HTTP ${res.status}).`,
        });
        setExtracting(false);
        return;
      }
      const blob = await res.blob();
      const file = new File([blob], name, { type: mimeType });
      await runExtraction(file);
    } catch {
      setExtractNotice({ kind: "error", text: "Could not load sample invoice." });
      setExtracting(false);
    }
  };

  const handleSave = (status: "unconfirmed" | "confirmed") => {
    setFormError(null);
    const principalPaise = parseRupeesToPaise(principalRupees);
    if (principalPaise === null || principalPaise <= 0) {
      setFormError("Enter a valid invoice amount in rupees with up to 2 decimal places (> 0).");
      return;
    }

    const parsedDays = hasWrittenAgreement
      ? agreedCreditDays.trim() === ""
        ? null
        : Math.max(0, Math.round(Number(agreedCreditDays)))
      : null;

    const validated = ManualInvoiceSchema.safeParse({
      buyerId: selectedBuyerId === "__new__" ? "new" : selectedBuyerId,
      invoiceNumber,
      invoiceDate,
      deliveryDate: deliveryDate.trim() || null,
      acceptanceDate: acceptanceDate.trim() || null,
      principalRupees: Number(principalRupees),
      hasWrittenAgreement,
      agreedCreditDays: parsedDays,
    });
    if (!validated.success) {
      setFormError(validated.error.issues[0]?.message ?? "Please check all invoice fields.");
      return;
    }

    let buyerId = selectedBuyerId;
    if (buyerId === "__new__") {
      if (!newBuyerName.trim()) {
        setFormError("Enter a buyer name or pick an existing buyer.");
        return;
      }
      buyerId = uid("buyer");
      addBuyer({
        id: buyerId,
        name: newBuyerName.trim(),
        email: newBuyerEmail.trim() || "accounts@example.invalid",
        phone: "",
        provenance: isAiSuggested ? "ai-suggested" : "manual",
        createdAt: asOf,
      });
    }

    addInvoice({
      id: uid("inv"),
      buyerId,
      invoiceNumber: validated.data.invoiceNumber,
      invoiceDate: validated.data.invoiceDate,
      deliveryDate: validated.data.deliveryDate,
      acceptanceDate: validated.data.acceptanceDate,
      principalPaise,
      hasWrittenAgreement: validated.data.hasWrittenAgreement,
      agreedCreditDays: validated.data.agreedCreditDays,
      status,
      provenance: status === "confirmed" ? "confirmed" : isAiSuggested ? "ai-suggested" : "manual",
      unreadableFields,
      fieldQuotes,
      sourceFileName,
      createdAt: asOf,
    });

    router.push(`/buyer/${buyerId}`);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCsvMessage(null);
    const text = await file.text();
    const parsed = parseInvoicesCsv(text);
    setCsvResult(parsed);
    if (parsed.accepted.length > 0) {
      const { addedBuyers, addedInvoices } = bulkImportCsv(parsed.accepted);
      setCsvMessage(
        `Imported ${addedInvoices} invoice(s) across ${addedBuyers} new buyer(s). Rejected: ${parsed.rejected.length}.`,
      );
    } else {
      setCsvMessage(`0 rows imported. Rejected: ${parsed.rejected.length}.`);
    }
  };

  const handleDownloadRejectedCsv = () => {
    if (!csvResult?.rejectedCsv) return;
    const blob = new Blob([csvResult.rejectedCsv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rejected-invoice-rows.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const aiFieldClass = isAiSuggested
    ? "border-[#c4b5fd] bg-[#faf5ff]"
    : "border-[#cbd5e1] bg-white";

  return (
    <div className="mx-auto max-w-[1120px] space-y-6">
      {/* Header + 2-Step Indicator */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[#0f172a]">
            Add &amp; Verify Invoice
          </h1>
          <p className="mt-1 text-[14px] text-[#64748b]">
            Let AI read the invoice if you like, then check every field yourself before the engine runs.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#059669] text-[12px] font-semibold text-white">
              {isAiSuggested ? <Check className="h-3.5 w-3.5" /> : "1"}
            </span>
            <span className="text-[13px] font-medium text-[#0f172a]">Extract</span>
          </div>
          <span className="h-px w-10 bg-[#059669]" />
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#059669] bg-white text-[12px] font-semibold text-[#059669]">
              2
            </span>
            <span className="text-[13px] font-semibold text-[#0f172a]">Review &amp; confirm</span>
          </div>
        </div>
      </div>

      {/* Step 1: AI Extraction */}
      <section className="rounded-lg border border-[#e2e8f0] bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <span className="text-[12px] font-medium text-[#64748b]">Step 1 of 2</span>
            <h2 className="text-[18px] font-semibold text-[#0f172a]">
              AI Invoice Extraction (Optional)
            </h2>
            <p className="mt-0.5 text-[13px] text-[#64748b]">
              Upload the invoice and we will pre-fill the form. Nothing enters calculations until you confirm in step 2.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#ddd6fe] bg-[#f5f3ff] px-2 py-1 text-[12px] font-semibold text-[#6d28d9]">
            <Sparkles className="h-3.5 w-3.5 text-[#7c3aed]" />
            AI-suggested
          </span>
        </div>

        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2 text-[12px] text-amber-900">
          Uploaded invoices are sent to an AI model (Gemini) for extraction. Use{" "}
          <strong>synthetic data only</strong> during this demo.
        </div>

        <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-lg border-2 border-dashed border-[#cbd5e1] bg-[#f8fafc] px-6 py-8 text-center transition hover:border-[#7c3aed] hover:bg-[#faf5ff]">
          <span className="flex h-11 w-11 items-center justify-center rounded-md border border-[#e2e8f0] bg-white">
            {extracting ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#7c3aed]" />
            ) : (
              <CloudUpload className="h-5 w-5 text-[#475569]" />
            )}
          </span>
          <span className="text-[14px] font-medium text-[#0f172a]">
            {extracting
              ? "Extracting fields with Gemini…"
              : "Drop an invoice here or click to browse"}
          </span>
          <span className="text-[12px] text-[#64748b]">
            PDF, PNG, JPEG or WebP, up to 4 MB
          </span>
          <input
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            disabled={extracting}
            className="hidden"
          />
        </label>

        {previewUrl && previewMeta && (
          <div className="mt-4 rounded-lg border border-[#e2e8f0] bg-white p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#0f172a]">
                Document preview
              </span>
              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#059669] hover:underline"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Open full preview
              </button>
            </div>
            {previewMeta.type === "pdf" ? (
              <iframe
                src={`${previewUrl}#page=1&navpanes=0`}
                title={`Preview: ${previewMeta.name}`}
                className="h-56 w-full rounded border border-[#e2e8f0] bg-white"
              />
            ) : (
              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                className="block w-full cursor-zoom-in rounded border border-[#e2e8f0] bg-[#f8fafc] p-2"
                title="Open full preview"
              >
                <img
                  src={previewUrl}
                  alt={`Preview: ${previewMeta.name}`}
                  className="mx-auto max-h-56 w-auto max-w-full object-contain"
                />
              </button>
            )}
            <p className="mt-1.5 text-[12px] text-[#64748b]">
              {previewMeta.name} · {(previewMeta.size / 1024).toFixed(1)} KB — confirm this is
              the right document before verifying fields below.
            </p>
          </div>
        )}

        {sampleInvoices.length > 0 && (
          <div className="mt-4 space-y-2">
            <span className="text-[12px] font-medium text-[#475569]">Or try a sample invoice</span>
            <div className="flex flex-wrap gap-2">
              {sampleInvoices.map((s) => {
                const active = activeSampleName === s.name;
                return (
                  <button
                    key={s.name}
                    type="button"
                    disabled={extracting}
                    onClick={() => void handleUseSampleFile(s.url, s.name, s.mimeType)}
                    className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-[13px] font-medium transition disabled:opacity-50 ${
                      active
                        ? "border-[#7c3aed] bg-[#f5f3ff] text-[#5b21b6]"
                        : "border-[#e2e8f0] bg-white text-[#334155] hover:border-[#cbd5e1] hover:bg-[#f8fafc]"
                    }`}
                  >
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {extractNotice && (
          <div
            className={`mt-4 flex items-start gap-3 rounded-md border px-4 py-3 ${
              extractNotice.kind === "ai"
                ? "border-[#ddd6fe] bg-[#f5f3ff] text-[#4c1d95]"
                : "border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
            }`}
          >
            <AlertCircle
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                extractNotice.kind === "ai" ? "text-[#7c3aed]" : "text-[#b45309]"
              }`}
            />
            <div className="text-[13px]">
              <p className="font-medium">{extractNotice.text}</p>
              {extractNotice.detail && (
                <p className="mt-0.5 text-[12px] opacity-80">{extractNotice.detail}</p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Step 2: Review & Confirm Gate + Source Quotes Sidebar */}
      <section className="rounded-lg border border-[#e2e8f0] bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <span className="text-[12px] font-medium text-[#64748b]">Step 2 of 2</span>
            <h2 className="text-[18px] font-semibold text-[#0f172a]">
              Human Review &amp; Confirm Gate
            </h2>
            <p className="mt-0.5 text-[13px] text-[#64748b]">
              Fields marked AI-suggested came from the document. Check each one against the source quotes.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#7c3aed]" />
              AI-suggested
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0f172a]" />
              Entered by you
            </span>
          </div>
        </div>

        {unreadableFields.length > 0 && (
          <div className="mt-4 rounded-md border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-[12px] text-[#92400e]">
            <strong>Unreadable from scan:</strong> {unreadableFields.join(", ")} — please verify manually.
          </div>
        )}

        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* Form grid */}
          <div className="grid flex-1 grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium text-[#0f172a]">Buyer</label>
                {isAiSuggested && (
                  <span className="text-[12px] font-medium text-[#7c3aed]">AI-suggested</span>
                )}
              </div>
              <select
                value={selectedBuyerId}
                onChange={(e) => setSelectedBuyerId(e.target.value)}
                className={`h-10 w-full rounded-md border px-3 text-[14px] text-[#0f172a] focus:border-[#059669] focus:outline-none ${aiFieldClass}`}
              >
                {state.buyers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
                <option value="__new__">+ Create new buyer</option>
              </select>
            </div>

            {selectedBuyerId === "__new__" && (
              <>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[#0f172a]">
                    New Buyer Name *
                  </label>
                  <input
                    value={newBuyerName}
                    onChange={(e) => setNewBuyerName(e.target.value)}
                    placeholder="Enter buyer company name"
                    className={`h-10 w-full rounded-md border px-3 text-[14px] focus:border-[#059669] focus:outline-none ${aiFieldClass}`}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[#0f172a]">Buyer Email</label>
                  <input
                    type="email"
                    value={newBuyerEmail}
                    onChange={(e) => setNewBuyerEmail(e.target.value)}
                    placeholder="accounts@example.com"
                    className="h-10 w-full rounded-md border border-[#cbd5e1] bg-white px-3 text-[14px] focus:border-[#059669] focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium text-[#0f172a]">Invoice Number *</label>
                {isAiSuggested && invoiceNumber && (
                  <span className="text-[12px] font-medium text-[#7c3aed]">AI-suggested</span>
                )}
              </div>
              <input
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="INV-2026-101"
                className={`h-10 w-full rounded-md border px-3 font-mono text-[14px] focus:border-[#059669] focus:outline-none ${aiFieldClass}`}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium text-[#0f172a]">
                  Principal Amount (INR ₹) *
                </label>
                {isAiSuggested && principalRupees && (
                  <span className="text-[12px] font-medium text-[#7c3aed]">AI-suggested</span>
                )}
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={principalRupees}
                onChange={(e) => setPrincipalRupees(e.target.value)}
                placeholder="150000.00"
                className={`h-10 w-full rounded-md border px-3 font-mono text-[14px] tabular-nums focus:border-[#059669] focus:outline-none ${aiFieldClass}`}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium text-[#0f172a]">Invoice Date *</label>
                {isAiSuggested && invoiceDate && (
                  <span className="text-[12px] font-medium text-[#7c3aed]">AI-suggested</span>
                )}
              </div>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className={`h-10 w-full rounded-md border px-3 font-mono text-[14px] focus:border-[#059669] focus:outline-none ${aiFieldClass}`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[#0f172a]">Delivery Date</label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="h-10 w-full rounded-md border border-[#cbd5e1] bg-white px-3 font-mono text-[14px] focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium text-[#0f172a]">Acceptance Date</label>
                <span className="text-[12px] font-medium text-[#047857]">Preferred clock base</span>
              </div>
              <input
                type="date"
                value={acceptanceDate}
                onChange={(e) => setAcceptanceDate(e.target.value)}
                className="h-10 w-full rounded-md border border-[#cbd5e1] bg-white px-3 font-mono text-[14px] focus:border-[#059669] focus:outline-none"
              />
              <p className="text-[12px] text-[#64748b]">
                When the buyer accepted the goods. The payment clock starts here if provided; otherwise from delivery or invoice date.
              </p>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-md border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:col-span-2 sm:flex-row sm:items-center">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={hasWrittenAgreement}
                  onChange={(e) => setHasWrittenAgreement(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#cbd5e1] text-[#059669]"
                />
                <span>
                  <span className="block text-[14px] font-medium text-[#0f172a]">
                    There is a written payment agreement with this buyer
                  </span>
                  <span className="block text-[12px] text-[#64748b]">
                    Agreed credit days are capped at 45 under MSMED Act Sec 15 (default 15 days without agreement).
                  </span>
                </span>
              </label>

              {hasWrittenAgreement && (
                <div className="shrink-0 space-y-1">
                  <span className="block text-[12px] font-medium text-[#475569]">
                    Agreed credit days
                  </span>
                  <div className="flex h-10 w-36 items-center justify-between rounded-md border border-[#cbd5e1] bg-white px-3">
                    <input
                      type="number"
                      min="0"
                      max="365"
                      value={agreedCreditDays}
                      onChange={(e) => setAgreedCreditDays(e.target.value)}
                      className="w-12 font-mono text-[14px] font-medium text-[#0f172a] focus:outline-none"
                    />
                    <span className="text-[12px] text-[#64748b]">of 45 max</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right-side Source Quotes Sidebar */}
          <aside className="w-full shrink-0 space-y-3 rounded-lg border border-[#ddd6fe] bg-[#faf5ff] p-4 lg:w-[340px]">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#0f172a]">
                <FileText className="h-4 w-4 text-[#7c3aed]" />
                Source Quotes
              </span>
              <span className="text-[11px] font-medium text-[#6d28d9]">Verbatim from invoice</span>
            </div>
            <p className="text-[12px] text-[#64748b]">
              Compare each extracted value with the exact line read from your document.
            </p>

            {Object.keys(fieldQuotes).length === 0 ? (
              <div className="rounded-md border border-dashed border-[#cbd5e1] bg-white p-3 text-[12px] text-[#64748b]">
                Upload an invoice image/PDF or click a sample invoice above to populate verbatim source quotes.
              </div>
            ) : (
              <div className="space-y-2">
                {Object.entries(fieldQuotes).map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-md border border-[#e9d5ff] bg-white px-3 py-2.5"
                  >
                    <span className="block text-[11px] font-semibold text-[#334155]">{k}</span>
                    <span className="mt-0.5 block text-[12px] text-[#4c1d95]">&ldquo;{v}&rdquo;</span>
                    {previewUrl && (
                      <button
                        type="button"
                        onClick={() => setShowPreviewModal(true)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#7c3aed] hover:underline"
                      >
                        <Maximize2 className="h-3 w-3" />
                        View in document
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>

        {formError && <p className="mt-4 text-[13px] font-medium text-[#be123c]">{formError}</p>}
      </section>

      {/* Bottom Confirm Action Bar */}
      <div className="flex flex-col items-stretch justify-between gap-4 rounded-lg border border-[#e2e8f0] bg-white px-6 py-4 sm:flex-row sm:items-center">
        <span className="inline-flex items-center gap-2 text-[13px] text-[#475569]">
          <Lock className="h-4 w-4 shrink-0 text-[#64748b]" />
          The engine only runs on invoices you have confirmed.
        </span>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => handleSave("unconfirmed")}
            className="h-10 rounded-md border border-[#cbd5e1] bg-white px-4 text-[13px] font-medium text-[#0f172a] transition hover:bg-[#f8fafc]"
          >
            Save as Unconfirmed (Hold)
          </button>
          <button
            type="button"
            onClick={() => handleSave("confirmed")}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#059669] px-5 text-[13px] font-semibold text-white transition hover:bg-[#047857]"
          >
            <Check className="h-4 w-4" />
            Confirm &amp; Run Engine
          </button>
        </div>
      </div>

      {/* Offline Bulk CSV Loader (max 2 MB, 2,000 rows) */}
      <section className="rounded-lg border border-[#e2e8f0] bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
            <div>
              <h2 className="text-[15px] font-semibold text-[#0f172a]">
                Bulk Import via CSV (Offline Rule Loader)
              </h2>
              <p className="text-[12px] text-[#64748b]">
                Max 2 MB, 2,000 rows. Columns: <code>buyer_name</code>, <code>invoice_number</code>,{" "}
                <code>invoice_date</code> (YYYY-MM-DD), <code>amount_rupees</code>, optional{" "}
                <code>delivery_date</code>, <code>acceptance_date</code>, <code>has_written_agreement</code>,{" "}
                <code>agreed_credit_days</code>. Deduplicates per buyer.
              </p>
            </div>
          </div>

          <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-md border border-[#cbd5e1] bg-white px-4 py-2 text-[13px] font-medium text-[#0f172a] hover:bg-[#f8fafc]">
            <CloudUpload className="h-4 w-4" />
            <span>Upload CSV</span>
            <input type="file" accept=".csv,text/csv" onChange={(e) => void handleCsvUpload(e)} className="hidden" />
          </label>
        </div>

        {csvMessage && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5 text-[12px]">
            <span className="font-medium text-[#0f172a]">{csvMessage}</span>
            {csvResult && csvResult.rejected.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadRejectedCsv}
                className="inline-flex items-center gap-1 rounded border border-[#fecdd3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#be123c] hover:bg-[#fff1f2]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Rejected Rows ({csvResult.rejected.length})
              </button>
            )}
          </div>
        )}
      </section>

      <DocumentPreviewModal
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        src={previewUrl}
        fileType={previewMeta?.type ?? "image"}
        fileName={previewMeta?.name}
      />
    </div>
  );
}
