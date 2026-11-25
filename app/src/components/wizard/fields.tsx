"use client";

import type { ReactNode } from "react";
import { Button as PillButton } from "../ui/Button";

/** A labelled input with its error wired up for screen readers. */
export function TextField(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: ReactNode;
  placeholder?: string;
  inputMode?: "decimal" | "text";
  type?: string;
  prefix?: string;
}) {
  const describedBy = [props.hint ? `${props.id}-hint` : "", props.error ? `${props.id}-error` : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={props.id} className="text-sm font-medium text-ink">
        {props.label}
      </label>
      <div className="flex items-center gap-1">
        {props.prefix && <span className="text-muted">{props.prefix}</span>}
        <input
          id={props.id}
          type={props.type ?? "text"}
          inputMode={props.inputMode}
          value={props.value}
          placeholder={props.placeholder}
          onChange={(e) => props.onChange(e.target.value)}
          aria-invalid={props.error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`h-12 w-full rounded-btn border bg-white px-3 font-mono text-sm text-ink ${
            props.error ? "border-err" : "border-line"
          } focus:border-ink focus:outline-none`}
        />
      </div>
      {props.hint && (
        <p id={`${props.id}-hint`} className="text-xs text-muted">
          {props.hint}
        </p>
      )}
      {props.error && (
        <p id={`${props.id}-error`} className="text-xs text-err">
          {props.error}
        </p>
      )}
    </div>
  );
}

export function Checkbox(props: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={props.id} className="flex items-center gap-2 text-sm">
      <input
        id={props.id}
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
        className="h-5 w-5 accent-ink"
      />
      {props.label}
    </label>
  );
}

export function Button(props: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary";
  type?: "button" | "submit";
}) {
  return (
    <PillButton size="sm" {...props}>
      {props.children}
    </PillButton>
  );
}
