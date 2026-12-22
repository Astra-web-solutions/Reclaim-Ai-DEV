"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

export interface DocumentPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  src: string | null;
  fileType: "pdf" | "image";
  fileName?: string;
  initialPage?: number;
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

function clampZoom(val: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(val * 100) / 100));
}

export function DocumentPreviewModal({
  isOpen,
  onClose,
  src,
  fileType,
  fileName,
  initialPage = 1,
}: DocumentPreviewModalProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [page, setPage] = useState(initialPage);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setZoom(1);
      setRotation(0);
      setPage(Math.max(1, initialPage));
      // Focus close button for keyboard accessibility
      setTimeout(() => closeBtnRef.current?.focus(), 0);
    }
  }, [isOpen, initialPage, src]);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";

      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        }
        return;
      }

      if (isInput) return;

      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setZoom((z) => clampZoom(z + ZOOM_STEP));
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        setZoom((z) => clampZoom(z - ZOOM_STEP));
      } else if ((e.key === "r" || e.key === "R") && fileType === "image") {
        e.preventDefault();
        setRotation((r) => (r + 90) % 360);
      } else if (e.key === "ArrowLeft" && fileType === "pdf") {
        e.preventDefault();
        setPage((p) => Math.max(1, p - 1));
      } else if (e.key === "ArrowRight" && fileType === "pdf") {
        e.preventDefault();
        setPage((p) => p + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, fileType]);

  if (!isOpen || !src) return null;

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (fileType !== "image") return;
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
      setZoom((z) => clampZoom(z + delta));
    }
  };

  const pdfSrc = `${src}#page=${page}&zoom=${Math.round(zoom * 100)}`;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Document preview: ${fileName || "Invoice"}`}
      className="fixed inset-0 z-50 flex flex-col bg-[#0f172a]/90 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0f172a] px-4 py-3 text-white">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold">
            {fileName || "Invoice Preview"}
          </p>
          <p className="text-[11px] text-[#94a3b8]">
            {fileType === "pdf"
              ? "PDF · Esc close · ←/→ page · +/- zoom"
              : "Image · Esc close · +/- zoom · R rotate · Wheel zoom"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {fileType === "pdf" && (
            <div className="mr-2 flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-1.5 py-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                aria-label="Previous page"
                className="rounded p-1 hover:bg-white/10 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-[12px] text-[#cbd5e1]">Page</span>
              <input
                type="number"
                min={1}
                value={page}
                onChange={(e) => {
                  const v = Math.max(1, Math.round(Number(e.target.value) || 1));
                  setPage(v);
                }}
                aria-label="Current page number"
                className="w-12 rounded bg-white/10 px-1.5 py-0.5 text-center font-mono text-[12px] text-white focus:outline-none focus:ring-1 focus:ring-[#059669]"
              />
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
                className="rounded p-1 hover:bg-white/10"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z - ZOOM_STEP))}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Zoom out"
            className="rounded-md border border-white/15 bg-white/5 p-2 hover:bg-white/15 disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[52px] text-center font-mono text-[12px] text-[#e2e8f0] tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z + ZOOM_STEP))}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
            className="rounded-md border border-white/15 bg-white/5 p-2 hover:bg-white/15 disabled:opacity-40"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          {fileType === "image" && (
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              aria-label="Rotate 90 degrees"
              title="Rotate (R)"
              className="rounded-md border border-white/15 bg-white/5 p-2 hover:bg-white/15"
            >
              <RotateCw className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setRotation(0);
            }}
            aria-label="Reset zoom and rotation"
            title="Reset view"
            className="rounded-md border border-white/15 bg-white/5 p-2 hover:bg-white/15"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="ml-2 inline-flex items-center gap-1 rounded-md bg-white px-3 py-2 text-[12px] font-semibold text-[#0f172a] hover:bg-[#e2e8f0]"
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>
      </div>

      {/* Viewer Canvas */}
      <div
        onWheel={handleWheel}
        className="flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6"
      >
        {fileType === "pdf" ? (
          <iframe
            key={pdfSrc}
            src={pdfSrc}
            title={`Full preview: ${fileName || "Invoice PDF"}`}
            className="h-full min-h-[70vh] w-full max-w-5xl rounded-lg border border-white/15 bg-white shadow-2xl"
          />
        ) : (
          <img
            src={src}
            alt={`Full preview: ${fileName || "Invoice image"}`}
            style={{
              transform: `scale(${zoom}) rotate(${rotation}deg)`,
              transformOrigin: "center center",
            }}
            className="max-h-[82vh] max-w-full rounded-md bg-white object-contain shadow-2xl transition-transform duration-150"
          />
        )}
      </div>
    </div>
  );
}
