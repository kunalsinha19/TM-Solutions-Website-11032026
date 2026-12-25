"use client";

import { toast } from "sonner";

export function CopyButton({ value, label }: { value: string; label: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`, { description: value });
    } catch {
      toast.error(`Couldn't copy the ${label.toLowerCase()}`, { description: `Select it by hand: ${value}` });
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label.toLowerCase()} ${value}`}
      className="group -ml-2 inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-muted transition-[transform,color,background-color] duration-150 ease-out hover:bg-accent/10 hover:text-accent active:scale-[0.97]"
    >
      {value}
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
        <path d="M10.5 3.5v-.5a1 1 0 0 0-1-1H3.5a1.5 1.5 0 0 0-1.5 1.5v6a1 1 0 0 0 1 1h.5" />
      </svg>
    </button>
  );
}
