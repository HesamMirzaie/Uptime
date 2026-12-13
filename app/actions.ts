"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, requestApi } from "./ui/data";
import {
  emptyMonitorFormValues,
  type ActionState,
  type MonitorFormValues,
} from "./ui/types";

const formFields = [
  "name",
  "url",
  "method",
  "interval_s",
  "timeout_s",
  "expected_status",
  "failure_threshold",
  "recovery_threshold",
] as const;

function readFormValues(formData: FormData): MonitorFormValues {
  return Object.fromEntries(
    formFields.map((field) => [field, String(formData.get(field) ?? "")]),
  ) as MonitorFormValues;
}

function monitorInput(values: MonitorFormValues) {
  return {
    name: values.name,
    url: values.url,
    method: values.method,
    interval_s: Number(values.interval_s),
    timeout_s: Number(values.timeout_s),
    expected_status: Number(values.expected_status),
    failure_threshold: Number(values.failure_threshold),
    recovery_threshold: Number(values.recovery_threshold),
  };
}

function actionError(error: unknown, values?: MonitorFormValues): ActionState {
  if (error instanceof ApiError) {
    return { message: error.message, field: error.field, values };
  }

  return { message: "Could not connect. Try again.", values };
}

function refreshMonitorViews(id?: string) {
  revalidatePath("/");
  if (id) {
    revalidatePath(`/monitors/${id}`);
  }
}

export async function createMonitorAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = { ...emptyMonitorFormValues, ...readFormValues(formData) };

  try {
    await requestApi("/api/monitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(monitorInput(values)),
    });
  } catch (error) {
    return actionError(error, values);
  }

  refreshMonitorViews();
  redirect("/");
}

export async function updateMonitorAction(
  id: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = readFormValues(formData);

  try {
    await requestApi(`/api/monitors/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(monitorInput(values)),
    });
  } catch (error) {
    return actionError(error, values);
  }

  refreshMonitorViews(id);
  redirect(`/monitors/${encodeURIComponent(id)}`);
}

export async function setMonitorPausedAction(
  id: string,
  paused: boolean,
  _previous: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  try {
    await requestApi(`/api/monitors/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paused }),
    });
  } catch (error) {
    return actionError(error);
  }

  refreshMonitorViews(id);
  redirect(`/monitors/${encodeURIComponent(id)}`);
}

export async function deleteMonitorAction(
  id: string,
  _previous: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  try {
    await requestApi(`/api/monitors/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  } catch (error) {
    return actionError(error);
  }

  refreshMonitorViews(id);
  redirect("/");
}
