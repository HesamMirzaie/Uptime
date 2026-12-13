"use client";

import { useEffect, useState } from "react";

function useLocalTime(value: number) {
  const iso = new Date(value).toISOString();
  const [formatted, setFormatted] = useState(iso);

  useEffect(() => {
    setFormatted(new Date(value).toLocaleString());
  }, [value]);

  return { iso, formatted };
}

export function LocalTime({ value }: { value: number }) {
  const { iso, formatted } = useLocalTime(value);
  return <time dateTime={iso}>{formatted}</time>;
}

export function LocalTimeText({ value }: { value: number }) {
  const { formatted } = useLocalTime(value);
  return formatted;
}
