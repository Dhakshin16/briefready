"use client";

import { useId, useState, type ReactNode } from "react";
import type { Status } from "@/lib/engine/types";

export const STATUS_META: Record<Status, { label: string; icon: string; pill: string; ring: string; bg: string; text: string }> = {
  confirmed: {
    label: "Confirmed",
    icon: "✓",
    pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/30",
    ring: "ring-emerald-500",
    bg: "bg-emerald-100",
    text: "text-emerald-800",
  },
  unclear: {
    label: "Unclear",
    icon: "?",
    pill: "bg-amber-50 text-amber-900 ring-amber-600/30",
    ring: "ring-amber-500",
    bg: "bg-amber-100",
    text: "text-amber-900",
  },
  missing: {
    label: "Missing",
    icon: "!",
    pill: "bg-rose-50 text-rose-800 ring-rose-600/30",
    ring: "ring-rose-500",
    bg: "bg-rose-100",
    text: "text-rose-800",
  },
};

export function StatusPill({ status, count }: { status: Status; count?: number }) {
  const m = STATUS_META[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${m.pill}`}>
      <span aria-hidden className="font-bold">{m.icon}</span>
      {m.label}
      {count !== undefined && <span className="tabular-nums">· {count}</span>}
    </span>
  );
}

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_1px_3px_rgba(15,23,42,0.06)] ${className}`}>
      {children}
    </section>
  );
}

export function Button({
  children,
  onClick,
  variant = "secondary",
  size = "md",
  disabled,
  title,
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  disabled?: boolean;
  title?: string;
  type?: "button" | "submit";
  className?: string;
}) {
  const v = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm disabled:bg-indigo-300",
    secondary: "bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 disabled:text-slate-400",
    ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:text-slate-300",
    danger: "text-rose-700 hover:bg-rose-50",
  }[variant];
  const s = size === "sm" ? "px-2 py-1 text-xs" : "px-3.5 py-2 text-sm";
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed ${v} ${s} ${className}`}
    >
      {children}
    </button>
  );
}

export function CopyButton({ getText, label = "Copy", size = "md", variant = "secondary" }: { getText: () => string; label?: string; size?: "sm" | "md"; variant?: "primary" | "secondary" }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      size={size}
      variant={variant}
      onClick={async () => {
        const text = getText();
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      }}
    >
      <span aria-hidden>{done ? "✓" : "⧉"}</span>
      <span aria-live="polite">{done ? "Copied" : label}</span>
    </Button>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${value === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <label className={`flex items-start gap-2.5 text-sm ${disabled ? "" : "cursor-pointer"}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        aria-describedby={hint ? `${id}-h` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition disabled:opacity-50 ${checked ? "bg-indigo-600" : "bg-slate-300"}`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${checked ? "left-4.5" : "left-0.5"}`} />
      </button>
      <span>
        <span id={`${id}-l`} className={`font-medium ${disabled ? "text-slate-500" : "text-slate-800"}`}>
          {label}
        </span>
        {hint && (
          <span id={`${id}-h`} className="block text-xs text-slate-600">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}
