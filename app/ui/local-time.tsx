"use client";

import { useLocalTime } from "./use-local-time";

export function LocalTime({ value }: { value: number }) {
  const { iso, formatted } = useLocalTime(value);
  return <time dateTime={iso}>{formatted}</time>;
}
