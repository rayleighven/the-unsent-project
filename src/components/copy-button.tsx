"use client";

import { useState } from "react";
import { CheckIcon } from "@/components/icons";

interface CopyButtonProps {
  value: string;
  label?: string;
}

export function CopyButton({ value, label = "Copy token" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={handleCopy} className="btn btn-secondary">
        {copied ? <CheckIcon className="h-4 w-4" /> : null}
        {copied ? "Copied" : label}
      </button>
      <span aria-live="polite" className="text-sm text-ink-soft">
        {failed ? "Copy failed — select the token above and copy it manually." : ""}
      </span>
    </div>
  );
}
