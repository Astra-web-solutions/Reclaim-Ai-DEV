import type { EmailDraftRequest, LlmDraftOutput } from "./schemas";

function buildContextLines(req: EmailDraftRequest): {
  paymentAck: string;
  acceptanceLine: string;
  unresponsiveLine: string;
  customLine: string;
} {
  const paymentAck = req.partialPaidFormatted
    ? `First, thank you for the partial payment of {{partial_paid}} received on {{last_payment_date}} — that has been credited to your account against principal.`
    : "";

  const acceptanceLine = req.hasMissingAcceptanceProof
    ? `Could your stores/accounts team also share the signed acceptance/GRN date for our compliance file?`
    : "";

  const unresponsiveLine = req.isUnresponsive
    ? `As we haven't heard back on our earlier reminders, could you please confirm who in your finance team is handling this release?`
    : "";

  const customLine = req.customNote?.trim() ? `${req.customNote.trim()}` : "";

  return { paymentAck, acceptanceLine, unresponsiveLine, customLine };
}

export function buildFallbackTemplate(req: EmailDraftRequest): LlmDraftOutput {
  const ctx = buildContextLines(req);
  const extras = [ctx.paymentAck, ctx.acceptanceLine, ctx.unresponsiveLine, ctx.customLine]
    .filter(Boolean)
    .join(" ");

  if (req.channel === "whatsapp") {
    if (req.stage <= 1) {
      return {
        subject: "Gentle reminder — {{invoice_numbers}} ({{buyer_name}})",
        templateBody: `Hi {{buyer_name}} team, hope the week is going well! Quick check-in from {{supplier_name}} on invoice(s) {{invoice_numbers}} (under {{credit_terms}}, due {{appointed_due}} — {{days_overdue}} days past due).${
          ctx.paymentAck ? " " + ctx.paymentAck : ""
        } Balance due: {{total_due}}. Could you share the expected payment date?${
          ctx.customLine ? " " + ctx.customLine : ""
        }`,
        usedPlaceholders: ["{{buyer_name}}", "{{supplier_name}}", "{{invoice_numbers}}", "{{credit_terms}}", "{{appointed_due}}", "{{days_overdue}}", "{{total_due}}"],
      };
    }
    if (req.stage === 2) {
      return {
        subject: "Follow-up — {{invoice_numbers}} ({{buyer_name}})",
        templateBody: `Hello {{buyer_name}} accounts team, following up from {{supplier_name}} on overdue invoice(s) {{invoice_numbers}} ({{days_overdue}} days past {{appointed_due}} under {{credit_terms}}).${
          ctx.paymentAck ? " " + ctx.paymentAck : ""
        } Principal: {{principal}}, Sec 16 interest: {{interest}}, Total as of {{as_of}}: {{total_due}}. Can we lock a release date this week?${
          ctx.acceptanceLine ? " " + ctx.acceptanceLine : ""
        }`,
        usedPlaceholders: ["{{buyer_name}}", "{{supplier_name}}", "{{invoice_numbers}}", "{{days_overdue}}", "{{appointed_due}}", "{{credit_terms}}", "{{principal}}", "{{interest}}", "{{as_of}}", "{{total_due}}"],
      };
    }
    if (req.stage === 3) {
      return {
        subject: "Final notice — {{invoice_numbers}} ({{total_due}})",
        templateBody: `Final reminder from {{supplier_name}} to {{buyer_name}} for {{invoice_numbers}} ({{days_overdue}} days overdue past {{appointed_due}}, {{credit_terms}}).${
          ctx.paymentAck ? " " + ctx.paymentAck : ""
        } Principal: {{principal}} + MSMED Sec 16 interest: {{interest}} = {{total_due}} as of {{as_of}}.${
          req.hasExposure43Bh
            ? " Note: under Sec 43B(h), overdue dues to registered micro/small suppliers may defer tax deduction to payment year (verify with CA)."
            : ""
        } Please confirm settlement urgently.`,
        usedPlaceholders: ["{{supplier_name}}", "{{buyer_name}}", "{{invoice_numbers}}", "{{days_overdue}}", "{{appointed_due}}", "{{credit_terms}}", "{{principal}}", "{{interest}}", "{{total_due}}", "{{as_of}}"],
      };
    }
    return {
      subject: "Pre-MSEFC notice — {{invoice_numbers}}",
      templateBody: `Formal notice from {{supplier_name}} to {{buyer_name}}: Invoice(s) {{invoice_numbers}} remain unpaid {{days_overdue}} days past {{appointed_due}}. ${extras} Total due as of {{as_of}}: {{total_due}} (Principal: {{principal}}, Sec 16 interest: {{interest}}). We prefer to resolve amicably; please respond with a payment plan to avoid filing on the MSEFC Samadhaan portal.`,
      usedPlaceholders: ["{{supplier_name}}", "{{buyer_name}}", "{{invoice_numbers}}", "{{days_overdue}}", "{{appointed_due}}", "{{as_of}}", "{{total_due}}", "{{principal}}", "{{interest}}"],
    };
  }

  // Personalized Email templates
  const noteBlock = [ctx.paymentAck, ctx.customLine, ctx.unresponsiveLine, ctx.acceptanceLine]
    .filter(Boolean)
    .map((line) => `\n${line}\n`)
    .join("");

  if (req.stage <= 1) {
    return {
      subject: `Quick check-in on {{invoice_numbers}} — {{buyer_name}}`,
      templateBody: `Dear {{buyer_name}} Accounts Team,

I hope things are running smoothly on your end. I'm writing from {{supplier_name}} with a quick check-in on invoice(s) {{invoice_numbers}}, which passed the due date of {{appointed_due}} ({{days_overdue}} days overdue under {{credit_terms}}).${noteBlock}
Current balance as of {{as_of}}:
- Outstanding principal: {{principal}}
- Total due: {{total_due}}

Could you kindly let us know when this is queued for release? Please disregard if payment has already been initiated.

Warm regards,
{{supplier_name}}`,
      usedPlaceholders: ["{{invoice_numbers}}", "{{buyer_name}}", "{{supplier_name}}", "{{appointed_due}}", "{{days_overdue}}", "{{credit_terms}}", "{{as_of}}", "{{principal}}", "{{total_due}}"],
    };
  }

  if (req.stage === 2) {
    return {
      subject: `Payment release date needed: {{invoice_numbers}} ({{days_overdue}} days overdue)`,
      templateBody: `Dear {{buyer_name}} Accounts Team,

Following up on behalf of {{supplier_name}} regarding overdue invoice(s) {{invoice_numbers}}, due on {{appointed_due}} under {{credit_terms}} ({{days_overdue}} days overdue as of {{as_of}}).${noteBlock}
Account summary:
- Outstanding principal: {{principal}}
- Estimated MSMED Sec 16 interest (verify with CA): {{interest}}
- Total due: {{total_due}}

Could you please confirm a firm payment date within the next 5 business days so both our books stay reconciled?

Sincerely,
{{supplier_name}}`,
      usedPlaceholders: ["{{invoice_numbers}}", "{{days_overdue}}", "{{buyer_name}}", "{{supplier_name}}", "{{appointed_due}}", "{{credit_terms}}", "{{as_of}}", "{{principal}}", "{{interest}}", "{{total_due}}"],
    };
  }

  if (req.stage === 3) {
    const clause = req.hasExposure43Bh
      ? `\nPlease also note as a courtesy flag that under Section 43B(h) / Section 37(2)(g) of the Income Tax Act, delayed payments to Udyam-registered micro and small enterprises may defer the buyer's tax deduction to the year of actual payment (please confirm with your CA).\n`
      : "";
    return {
      subject: `Final Notice: {{invoice_numbers}} — {{total_due}} ({{buyer_name}})`,
      templateBody: `Dear {{buyer_name}} Finance Team,

This is a final reminder from {{supplier_name}} regarding unpaid invoice(s) {{invoice_numbers}}, now {{days_overdue}} days past the appointed due date of {{appointed_due}} ({{credit_terms}}).${noteBlock}
Summary as of {{as_of}}:
- Outstanding principal: {{principal}}
- Estimated MSMED Act Sec 16 compound interest: {{interest}}
- Total due: {{total_due}}
${clause}
Please arrange full settlement or share a confirmed written schedule within 7 days to avoid formal escalation.

Regards,
{{supplier_name}}`,
      usedPlaceholders: ["{{invoice_numbers}}", "{{total_due}}", "{{buyer_name}}", "{{supplier_name}}", "{{days_overdue}}", "{{appointed_due}}", "{{credit_terms}}", "{{as_of}}", "{{principal}}", "{{interest}}"],
    };
  }

  return {
    subject: `Pre-MSEFC Notice: {{invoice_numbers}} for {{buyer_name}} ({{days_overdue}} days overdue)`,
    templateBody: `Dear {{buyer_name}} Management & Accounts Team,

I am writing formally from {{supplier_name}} regarding unpaid invoice(s) {{invoice_numbers}}, which remain overdue by {{days_overdue}} days past the appointed due date of {{appointed_due}} ({{credit_terms}}).${noteBlock}
Statement as of {{as_of}}:
- Outstanding principal: {{principal}}
- Estimated MSMED Act Sec 16 compound interest: {{interest}}
- Total claim amount: {{total_due}}

We value our business relationship and would strongly prefer to settle this amicably without formal proceedings. However, if payment or a confirmed written settlement plan is not received within 7 days, we will consider submitting a reference to the Micro and Small Enterprises Facilitation Council (MSEFC) via the Samadhaan portal.

Note: This message is not legal advice; both parties should verify statutory calculations with their CA.

Sincerely,
{{supplier_name}}`,
    usedPlaceholders: ["{{invoice_numbers}}", "{{buyer_name}}", "{{days_overdue}}", "{{supplier_name}}", "{{appointed_due}}", "{{credit_terms}}", "{{as_of}}", "{{principal}}", "{{interest}}", "{{total_due}}"],
  };
}
