"use client";

import { useEffect, useState } from "react";

const compactTimeOptions: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

const utcFormatter = new Intl.DateTimeFormat("en-US", {
  ...compactTimeOptions,
  timeZone: "UTC",
});

export function ShortLocalTime({ value }: { value: number }) {
  const iso = new Date(value).toISOString();
  const [formatted, setFormatted] = useState(() => utcFormatter.format(value));

  useEffect(() => {
    setFormatted(new Date(value).toLocaleString(undefined, compactTimeOptions));
  }, [value]);

  return <time dateTime={iso}>{formatted}</time>;
}
