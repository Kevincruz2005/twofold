"use client";

import type { ReactNode } from "react";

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
      <label htmlFor={props.id} className="text-sm font-medium">
        {props.label}
      </label>
      <div className="flex items-center gap-1">
        {props.prefix && <span className="text-neutral-500">{props.prefix}</span>}
        <input
          id={props.id}
          type={props.type ?? "text"}
          inputMode={props.inputMode}
          value={props.value}
          placeholder={props.placeholder}
          onChange={(e) => props.onChange(e.target.value)}
          aria-invalid={props.error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`w-full rounded border px-2 py-1.5 font-mono text-sm ${
            props.error ? "border-red-500" : "border-neutral-300"
          } focus:outline-none focus:ring-2 focus:ring-neutral-900`}
        />
      </div>
      {props.hint && (
        <p id={`${props.id}-hint`} className="text-xs text-neutral-600">
          {props.hint}
        </p>
      )}
      {props.error && (
        <p id={`${props.id}-error`} className="text-xs text-red-700">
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
        className="h-4 w-4"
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
  const primary = (props.variant ?? "primary") === "primary";
  return (
    <button
      type={props.type ?? "button"}
      onClick={props.onClick}
      disabled={props.disabled}
      className={`rounded px-3 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2 disabled:opacity-50 ${
        primary ? "bg-neutral-900 text-white hover:bg-neutral-700" : "border border-neutral-300 hover:bg-neutral-50"
      }`}
    >
      {props.children}
    </button>
  );
}
