"use client";

import { Input } from "@/components/ui/input";
import type { MonitorFormValues } from "./types";

export function MonitorTextField({
  field,
  id,
  label,
  value,
  error,
  onChange,
  type = "text",
  min,
  max,
  placeholder,
  wide = false,
}: {
  field: keyof MonitorFormValues;
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  type?: "text" | "url" | "number";
  min?: number;
  max?: number;
  placeholder?: string;
  wide?: boolean;
}) {
  return (
    <label
      className={`flex flex-col gap-2 text-sm font-medium${wide ? " sm:col-span-2" : ""}`}
      htmlFor={id}
    >
      {label}
      <Input
        id={id}
        name={field}
        type={type}
        min={min}
        max={max}
        required
        maxLength={field === "name" ? 100 : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
      />
      {error && (
        <span className="text-xs font-normal text-destructive">{error}</span>
      )}
    </label>
  );
}
