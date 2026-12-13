"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { createMonitorAction, updateMonitorAction } from "../actions";
import {
  emptyMonitorFormValues,
  type ActionState,
  type Monitor,
  type MonitorFormValues,
} from "./types";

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

  const fields = [
    {
      name: "timeout_s",
      label: "Timeout (seconds)",
      type: "number",
      min: 1,
      max: 30,
    },
    {
      name: "expected_status",
      label: "Expected status",
      type: "number",
      min: 100,
      max: 599,
    },
    {
      name: "failure_threshold",
      label: "Failures to alert",
      type: "number",
      min: 1,
      max: 5,
    },
    {
      name: "recovery_threshold",
      label: "Successes to recover",
      type: "number",
      min: 1,
      max: 5,
    },
  ] as const;

  return (
    <form action={formAction} className="space-y-5 px-5 pb-6 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label
          className="flex flex-col gap-2 text-sm font-medium sm:col-span-2"
          htmlFor={`${formId}-name`}
        >
          Name
          <Input
            id={`${formId}-name`}
            name="name"
            required
            maxLength={100}
            value={values.name}
            onChange={(event) => update("name", event.target.value)}
            placeholder="e.g. Main website"
            aria-invalid={Boolean(fieldError("name"))}
          />
          {fieldError("name") && (
            <span className="text-xs font-normal text-destructive">
              {fieldError("name")}
            </span>
          )}
        </label>

        <label
          className="flex flex-col gap-2 text-sm font-medium sm:col-span-2"
          htmlFor={`${formId}-url`}
        >
          URL
          <Input
            id={`${formId}-url`}
            name="url"
            type="url"
            required
            value={values.url}
            onChange={(event) => update("url", event.target.value)}
            placeholder="https://example.com"
            aria-invalid={Boolean(fieldError("url"))}
          />
          {fieldError("url") && (
            <span className="text-xs font-normal text-destructive">
              {fieldError("url")}
            </span>
          )}
        </label>

        <label
          className="flex flex-col gap-2 text-sm font-medium"
          htmlFor={`${formId}-method`}
        >
          Method
          <NativeSelect
            id={`${formId}-method`}
            name="method"
            className="w-full"
            value={values.method}
            onChange={(event) => update("method", event.target.value)}
            aria-invalid={Boolean(fieldError("method"))}
          >
            <NativeSelectOption value="GET">GET</NativeSelectOption>
            <NativeSelectOption value="HEAD">HEAD</NativeSelectOption>
          </NativeSelect>
          {fieldError("method") && (
            <span className="text-xs font-normal text-destructive">
              {fieldError("method")}
            </span>
          )}
        </label>

        <label
          className="flex flex-col gap-2 text-sm font-medium"
          htmlFor={`${formId}-interval`}
        >
          Check every
          <NativeSelect
            id={`${formId}-interval`}
            name="interval_s"
            className="w-full"
            value={values.interval_s}
            onChange={(event) => update("interval_s", event.target.value)}
            aria-invalid={Boolean(fieldError("interval_s"))}
          >
            <NativeSelectOption value="60">1 minute</NativeSelectOption>
            <NativeSelectOption value="300">5 minutes</NativeSelectOption>
            <NativeSelectOption value="900">15 minutes</NativeSelectOption>
          </NativeSelect>
          {fieldError("interval_s") && (
            <span className="text-xs font-normal text-destructive">
              {fieldError("interval_s")}
            </span>
          )}
        </label>

        {fields.map((field) => (
          <label
            className="flex flex-col gap-2 text-sm font-medium"
            htmlFor={`${formId}-${field.name}`}
            key={field.name}
          >
            {field.label}
            <Input
              id={`${formId}-${field.name}`}
              name={field.name}
              type={field.type}
              min={field.min}
              max={field.max}
              required
              value={values[field.name]}
              onChange={(event) => update(field.name, event.target.value)}
              aria-invalid={Boolean(fieldError(field.name))}
            />
            {fieldError(field.name) && (
              <span className="text-xs font-normal text-destructive">
                {fieldError(field.name)}
              </span>
            )}
          </label>
        ))}
      </div>

      {state.message && !state.field && (
        <Alert variant="destructive">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}

      <div className="flex justify-end">
          <Button type="submit" disabled={pending} size="lg" className="bg-accent text-accent-foreground hover:bg-accent/85">
          {pending ? "Saving…" : monitor ? "Save changes" : "Add monitor"}
        </Button>
      </div>
    </form>
  );
}
