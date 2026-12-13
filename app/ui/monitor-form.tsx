"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { createMonitorAction, updateMonitorAction } from "../actions";
import {
  emptyMonitorFormValues,
  type ActionState,
  type Monitor,
  type MonitorFormValues,
} from "./types";
import { MonitorSelectField } from "./monitor-select-field";
import { MonitorTextField } from "./monitor-text-field";

type MonitorFormProps = {
  monitor?: Monitor;
};

function valuesFromMonitor(monitor?: Monitor): MonitorFormValues {
  if (!monitor) {
    return emptyMonitorFormValues;
  }

  return {
    name: monitor.name,
    url: monitor.url,
    method: monitor.method,
    interval_s: String(monitor.interval_s),
    timeout_s: String(monitor.timeout_s),
    expected_status: String(monitor.expected_status),
    failure_threshold: String(monitor.failure_threshold),
    recovery_threshold: String(monitor.recovery_threshold),
  };
}

export function MonitorForm({ monitor }: MonitorFormProps) {
  const initialValues = valuesFromMonitor(monitor);
  const initialState: ActionState = { values: initialValues };
  const action = monitor
    ? updateMonitorAction.bind(null, monitor.id)
    : createMonitorAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const [values, setValues] = useState(initialValues);
  const formId = useId();

  useEffect(() => {
    if (state.values) {
      setValues(state.values);
    }
  }, [state.values]);

  function update(field: keyof MonitorFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function fieldError(field: keyof MonitorFormValues) {
    return state.field === field ? state.message : undefined;
  }

  const numericFields = [
    {
      name: "timeout_s",
      label: "Timeout (seconds)",
      min: 1,
      max: 30,
    },
    {
      name: "expected_status",
      label: "Expected status",
      min: 100,
      max: 599,
    },
    {
      name: "failure_threshold",
      label: "Failures to alert",
      min: 1,
      max: 5,
    },
    {
      name: "recovery_threshold",
      label: "Successes to recover",
      min: 1,
      max: 5,
    },
  ] as const;

  return (
    <form action={formAction} className="space-y-5 px-5 pb-6 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MonitorTextField
          field="name"
          id={`${formId}-name`}
          label="Name"
          value={values.name}
          error={fieldError("name")}
          placeholder="e.g. Main website"
          wide
          onChange={(value) => update("name", value)}
        />
        <MonitorTextField
          field="url"
          id={`${formId}-url`}
          label="URL"
          value={values.url}
          error={fieldError("url")}
          type="url"
          placeholder="https://example.com"
          wide
          onChange={(value) => update("url", value)}
        />
        <MonitorSelectField
          field="method"
          id={`${formId}-method`}
          label="Method"
          value={values.method}
          error={fieldError("method")}
          options={[
            { value: "GET", label: "GET" },
            { value: "HEAD", label: "HEAD" },
          ]}
          onChange={(value) => update("method", value)}
        />
        <MonitorSelectField
          field="interval_s"
          id={`${formId}-interval`}
          label="Check every"
          value={values.interval_s}
          error={fieldError("interval_s")}
          options={[
            { value: "60", label: "1 minute" },
            { value: "300", label: "5 minutes" },
            { value: "900", label: "15 minutes" },
          ]}
          onChange={(value) => update("interval_s", value)}
        />
        {numericFields.map((field) => (
          <MonitorTextField
            field={field.name}
            id={`${formId}-${field.name}`}
            label={field.label}
            value={values[field.name]}
            error={fieldError(field.name)}
            type="number"
            min={field.min}
            max={field.max}
            onChange={(value) => update(field.name, value)}
            key={field.name}
          />
        ))}
      </div>

      {state.message && !state.field && (
        <Alert variant="destructive">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={pending}
          size="lg"
          className="bg-accent text-accent-foreground hover:bg-accent/85"
        >
          {pending ? "Saving…" : monitor ? "Save changes" : "Add monitor"}
        </Button>
      </div>
    </form>
  );
}
