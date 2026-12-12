"use client";

import { AlertTriangle, CheckCircle2, CircleDashed, HelpCircle } from "lucide-react";
import type { Label } from "@/lib/types";

export type Kind = Label | "conflict";

export const KIND: Record<Kind, { label: string; chip: string; mark: string; ring: string; Icon: typeof CheckCircle2 }> = {
  confirmed: {
    label: "Confirmed",
    chip: "bg-mint-50 text-mint-800 ring-mint-200",
    mark: "bg-mint-200/70 decoration-mint-700",
    ring: "ring-mint-600",
    Icon: CheckCircle2,
  },
  unclear: {
    label: "Unclear",
    chip: "bg-sun-50 text-sun-900 ring-sun-200",
    mark: "bg-sun-200/80 decoration-sun-700",
    ring: "ring-sun-600",
    Icon: HelpCircle,
  },
  missing: {
    label: "Missing",
    chip: "bg-rose-50 text-rose-800 ring-rose-200",
    mark: "",
    ring: "ring-rose-600",
    Icon: CircleDashed,
  },
  conflict: {
    label: "Conflict",
    chip: "bg-berry-50 text-berry-800 ring-berry-200",
    mark: "bg-berry-200/70 decoration-berry-700",
    ring: "ring-berry-600",
    Icon: AlertTriangle,
  },
};

export function Chip({ kind, small }: { kind: Kind; small?: boolean }) {
  const k = KIND[kind];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full font-semibold ring-1 ${k.chip} ${
        small ? "px-1.5 py-0 text-[10px]" : "px-2 py-0.5 text-[11px]"
      }`}
    >
      <k.Icon aria-hidden className={small ? "size-3" : "size-3.5"} strokeWidth={2.4} />
      {k.label}
    </span>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline font-extrabold tracking-tight ${className}`}>
      Brief
      <span className="relative ml-px">
        <span aria-hidden className="absolute inset-x-[-2px] bottom-[0.12em] h-[0.42em] -skew-x-6 rounded-sm bg-sun-300" />
        <span className="relative">Ready</span>
      </span>
    </span>
  );
}

export function Btn({
  children,
  variant = "ghost",
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "dark" | "whatsapp" | "soft" }) {
  const v = {
    primary: "bg-ink-900 text-white hover:bg-ink-800 shadow-sm",
    dark: "bg-ink-900 text-white hover:bg-ink-800",
    whatsapp: "bg-wa-600 text-white hover:bg-wa-700 shadow-sm",
    ghost: "border border-ink-200 bg-white text-ink-800 hover:bg-ink-50",
    soft: "bg-ink-100 text-ink-800 hover:bg-ink-200",
  }[variant];
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-900 disabled:cursor-not-allowed disabled:opacity-50 ${v} ${className}`}
    >
      {children}
    </button>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function timeAgo(t: number): string {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
