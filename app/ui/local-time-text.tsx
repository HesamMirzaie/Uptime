"use client";

import { useLocalTime } from "./use-local-time";

export function LocalTimeText({ value }: { value: number }) {
  const { formatted } = useLocalTime(value);
  return formatted;
}
