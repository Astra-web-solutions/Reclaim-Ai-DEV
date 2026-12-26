# Prompt: Add Document Preview to Invoice Upload Flow

## Objective
Add a visual document preview (image/PDF) to the **Add & Verify Invoice** page (`/invoices/new`) so users can confirm they uploaded the correct file before/while reviewing extracted fields.

## Scope
- New component: `DocumentPreviewModal` (full-screen zoomable viewer)
- Inline preview thumbnail in Step 1 (after file selection)
- Modal trigger from thumbnail + "View in document" links in Source Quotes sidebar
- Cleanup of object URLs on unmount
- Works for PDF, PNG, JPEG, WebP (matches accepted types)

---

## Files to Create / Modify

### 1. NEW: `src/components/DocumentPreviewModal.tsx`
Full-screen modal with zoom, rotate, multi-page PDF navigation, keyboard shortcuts.

### 2. MODIFY: `src/app/invoices/new/page.tsx`
- Add preview state (`previewUrl`, `previewFile`, `showModal`, `modalPage`, `modalZoom`, `modalRotation`)
- Render inline preview thumbnail in Step 1 (after drop zone, before extraction notice)
- Integrate `DocumentPreviewModal` portal
- Pass `sourceFileName` to Source Quotes sidebar for "View in document" links
- Cleanup `URL.revokeObjectURL` on unmount / file change

---

## Detailed Spec

### `DocumentPreviewModal.tsx` Props
```tsx
interface DocumentPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  src: string | null;           // object URL or https:// URL
  fileType: "pdf" | "image";    // derived from mime type
  fileName?: string;
  initialPage?: number;         // for PDF deep-linking from Source Quotes
}
```

### Modal Features
| Feature | Implementation |
|---|---|
| **Image** | `<img>` with `transform: scale(zoom) rotate(rotation)`; drag to pan (optional, nice-to-have) |
| **PDF** | `<iframe src="${src}#page=${page}&zoom=${zoom}">` or PDF.js if available; fallback: `<embed>` + page buttons |
| **Zoom** | Buttons `+/-` + mouse wheel (clamp 0.25–4x); reset button |
| **Rotate** | 90° steps (images only); button with `RotateCw` icon |
| **Pages** | Prev/Next + page input (PDF only); show "Page X of Y" (Y unknown for iframe — show current only) |
| **Keyboard** | `Esc` close; `←/→` prev/next page; `+/-` zoom; `r` rotate |
| **Focus trap** | Tab cycles within modal; first focusable = close button |
| **Close** | `onClose` clears `previewUrl` parent state via callback |

### Inline Preview Thumbnail (Step 1)
**Location:** After drop zone label, before `{sampleInvoices...}` and `{extractNotice...}` (around line 383).

**UI:**
```tsx
{previewUrl && (
  <div className="mt-4 rounded-lg border border-[#e2e8f0] bg-white p-3">
    <div className="flex items-center justify-between mb-2">
      <span className="text-sm font-medium text-[#0f172a]">Document Preview</span>
      <button
        type="button"
        onClick={() => { setModalPage(1); setShowModal(true); }}
        className="text-xs text-[#059669] hover:underline"
      >
        Open full size →
      </button>
    </div>
    {previewFileType === "pdf" ? (
      <iframe
        src={previewUrl}
        className="w-full h-48 rounded border border-[#e2e8f0]"
        title={`Preview: ${previewFileName}`}
      />
    ) : (
      <img
        src={previewUrl}
        alt={`Preview: ${previewFileName}`}
        className="max-h-48 w-auto object-contain rounded border border-[#e2e8f0]"
      />
    )}
    <p className="mt-1 text-xs text-[#64748b]">
      {previewFileName} · {(previewFileSize / 1024).toFixed(1)} KB
    </p>
  </div>
)}
```

### Source Quotes "View in Document" Links
In the Source Quotes sidebar (around line 622), add a button per quote:
```tsx
<button
  type="button"
  onClick={() => { setModalPage(1); setShowModal(true); }}
  className="ml-2 text-xs text-[#7c3aed] hover:underline"
>
  🔍 View in document
</button>
```
(For now, all quotes open page 1. Future: if Gemini returns page numbers, deep-link.)

---

## State Additions in `NewInvoicePage`

```tsx
// Preview state
const [previewUrl, setPreviewUrl] = useState<string | null>(null);
const [previewFile, setPreviewFile] = useState<File | null>(null);
const [previewFileType, setPreviewFileType] = useState<"pdf" | "image" | null>(null);
const [previewFileName, setPreviewFileName] = useState<string>("");
const [previewFileSize, setPreviewFileSize] = useState<number>(0);

// Modal state
const [showModal, setShowModal] = useState(false);
const [modalPage, setModalPage] = useState(1);
const [modalZoom, setModalZoom] = useState(1);
const [modalRotation, setModalRotation] = useState(0);
```

## URL Lifecycle

| Event | Action |
|---|---|
| File selected (upload or sample) | `const url = URL.createObjectURL(file); setPreviewUrl(url); setPreviewFile(file); setPreviewFileType(file.type === "application/pdf" ? "pdf" : "image"); setPreviewFileName(file.name); setPreviewFileSize(file.size);` |
| New file selected | `if (previewUrl) URL.revokeObjectURL(previewUrl);` then create new |
| Component unmount | `if (previewUrl) URL.revokeObjectURL(previewUrl);` |
| Modal closed | No revoke (user may reopen); revoke only on new file/unmount |

---

## Implementation Steps (Agent Checklist)

1. **Create `src/components/DocumentPreviewModal.tsx`** with full spec above
2. **Import** in `NewInvoicePage`: `import { DocumentPreviewModal } from "@/components/DocumentPreviewModal";`
3. **Add state** variables (see above)
4. **Update `handleFileChange`** to create object URL + set preview state
5. **Update `handleUseSampleFile`** to create object URL from blob + set preview state
6. **Add cleanup `useEffect`** for `previewUrl` revoke on unmount
7. **Render inline preview thumbnail** in Step 1 JSX (after drop zone)
8. **Render `<DocumentPreviewModal ... />`** at end of component (portal)
9. **Add "View in document" buttons** in Source Quotes sidebar
10. **Test**: upload image → see thumbnail → click → modal opens → zoom/rotate → close → upload PDF → iframe renders → page nav works → switch file → old URL revoked

---

## Acceptance Criteria

- [ ] Image preview shows in Step 1 immediately after file selection
- [ ] PDF preview shows in Step 1 (iframe renders first page)
- [ ] Clicking thumbnail opens full-screen modal
- [ ] Modal: zoom in/out (buttons + wheel), rotate (images), prev/next page (PDF)
- [ ] Keyboard shortcuts work in modal
- [ ] Source Quotes "View in document" opens modal
- [ ] Switching files revokes old object URL (no memory leak)
- [ ] No console errors; build passes; tests pass
- [ ] Mobile: thumbnail fits screen; modal is full-screen scrollable

---

## Nice-to-Have (Stretch)

- Drag-to-pan on zoomed image
- PDF.js integration for better PDF rendering (text selection, crisp zoom)
- Thumbnail shows page count badge for PDF ("3 pages")
- Extraction notice includes "Preview loaded" confirmation

---

## Code Style Notes

- Use existing color tokens (`#0f172a`, `#059669`, `#e2e8f0`, etc.)
- Lucide icons: `ZoomIn`, `ZoomOut`, `RotateCw`, `ChevronLeft`, `ChevronRight`, `X`, `Maximize2`
- Tailwind classes only; no inline styles except `transform` for zoom/rotate
- `forwardRef` + `useImperativeHandle` not needed; state lives in parent
- Keep modal in same file (no portal library); render at root of `NewInvoicePage` return