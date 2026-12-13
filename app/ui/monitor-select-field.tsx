"use client";

import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { MonitorFormValues } from "./types";

export function MonitorSelectField({
  field,
  id,
  label,
  value,
  error,
  options,
  onChange,
}: {
  field: keyof MonitorFormValues;
  id: string;
  label: string;
  value: string;
  error?: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium" htmlFor={id}>
      {label}
      <NativeSelect
        id={id}
        name={field}
        className="w-full"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
      >
        {options.map((option) => (
          <NativeSelectOption value={option.value} key={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {error && (
        <span className="text-xs font-normal text-destructive">{error}</span>
      )}
    </label>
  );
}
