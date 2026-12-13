"use client";

import { useEffect, useState } from "react";

export function useLocalTime(value: number) {
  const iso = new Date(value).toISOString();
  const [formatted, setFormatted] = useState(iso);

  useEffect(() => {
    setFormatted(new Date(value).toLocaleString());
  }, [value]);

  return { iso, formatted };
}
