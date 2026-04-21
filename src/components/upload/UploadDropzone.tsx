"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { FileImage, FileText, Upload } from "lucide-react";
import { cn } from "@/lib/cn";

type Props = {
  className?: string;
  onFileSelected: (file: File) => void;
  accept?: string;
  disabled?: boolean;
};

export function UploadDropzone({
  className,
  onFileSelected,
  accept = "image/*,application/pdf",
  disabled,
}: Props) {
  const [isOver, setIsOver] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  function pick() {
    inputRef.current?.click();
  }

  function onFiles(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    onFileSelected(f);
  }

  const prefersPdf = accept.includes("application/pdf");

  return (
    <div className={cn("w-full", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
        disabled={disabled}
      />

      <motion.button
        type="button"
        onClick={pick}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsOver(false);
          if (disabled) return;
          onFiles(e.dataTransfer.files);
        }}
        whileTap={{ scale: disabled ? 1 : 0.99 }}
        className={cn(
          "group relative w-full overflow-hidden rounded-3xl border p-7 text-left",
          "border-white/[0.10] bg-white/[0.05] backdrop-blur transition",
          "hover:bg-white/[0.08] hover:ring-1 hover:ring-white/[0.12]",
          disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
          isOver ? "ring-2 ring-emerald-300/60" : "",
        )}
      >
        <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100">
          <div className="absolute -top-28 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.35),rgba(13,146,137,0)_60%)] blur-2xl" />
        </div>

        <div className="relative flex items-start gap-4">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.10]">
            {prefersPdf ? (
              <FileText className="h-5 w-5 text-emerald-200/85" />
            ) : (
              <FileImage className="h-5 w-5 text-emerald-200/85" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold text-white/90">
              Drag & drop your bill
            </p>
            <p className="mt-1 text-sm leading-6 text-white/55">
              Upload a bill photo, receipt, or PDF. We’ll analyze it and generate
              insights.
            </p>
            <p className="mt-1 text-xs text-white/40">
              Tip: Use a clear, well-lit photo with straight framing for best OCR.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-black/30 px-4 py-2 text-sm font-semibold text-white/75 ring-1 ring-white/[0.08]">
              <Upload className="h-4 w-4 text-white/60" />
              Choose file
            </div>
          </div>
        </div>
      </motion.button>
    </div>
  );
}

