"use client";

import { useState } from "react";
import { ApiError, MonitorInput } from "./data";

const defaults: MonitorInput = {
  name: "", url: "", method: "GET", interval_s: 60, timeout_s: 10,
  expected_status: 200, failure_threshold: 2, recovery_threshold: 1,
};

export function MonitorForm({ initial, busy, error, onSubmit, onCancel }: {
  initial?: MonitorInput;
  busy: boolean;
  error: ApiError | null;
  onSubmit: (input: MonitorInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState<MonitorInput>(initial || defaults);
  const update = (name: keyof MonitorInput, value: string | number) => setValues(current => ({ ...current, [name]: value }));
  const fieldError = (field: string) => error?.field === field ? <span className="field-error">{error.message}</span> : null;
  return <form className="monitor-form" onSubmit={event => { event.preventDefault(); void onSubmit(values); }}>
    <div className="form-grid">
      <label className="full">Name<input required maxLength={100} value={values.name} onChange={event => update("name", event.target.value)} placeholder="e.g. Main website" />{fieldError("name")}</label>
      <label className="full">URL<input required type="url" value={values.url} onChange={event => update("url", event.target.value)} placeholder="https://example.com" />{fieldError("url")}</label>
      <label>Method<select value={values.method} onChange={event => update("method", event.target.value)}><option>GET</option><option>HEAD</option></select>{fieldError("method")}</label>
      <label>Check every<select value={values.interval_s} onChange={event => update("interval_s", Number(event.target.value))}><option value={60}>1 minute</option><option value={300}>5 minutes</option><option value={900}>15 minutes</option></select>{fieldError("interval_s")}</label>
      <label>Timeout (seconds)<input type="number" required min={1} max={30} value={values.timeout_s} onChange={event => update("timeout_s", Number(event.target.value))} />{fieldError("timeout_s")}</label>
      <label>Expected status<input type="number" required min={100} max={599} value={values.expected_status} onChange={event => update("expected_status", Number(event.target.value))} />{fieldError("expected_status")}</label>
      <label>Failures to alert<input type="number" required min={1} max={5} value={values.failure_threshold} onChange={event => update("failure_threshold", Number(event.target.value))} />{fieldError("failure_threshold")}</label>
      <label>Successes to recover<input type="number" required min={1} max={5} value={values.recovery_threshold} onChange={event => update("recovery_threshold", Number(event.target.value))} />{fieldError("recovery_threshold")}</label>
    </div>
    {error && !error.field && <p className="error" role="alert">{error.message}</p>}
    <div className="form-actions">{onCancel && <button type="button" className="button secondary" disabled={busy} onClick={onCancel}>Cancel</button>}<button className="button primary" disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Add monitor"}</button></div>
  </form>;
}
