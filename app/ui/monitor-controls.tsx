"use client";

import { useActionState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { deleteMonitorAction, setMonitorPausedAction } from "../actions";
import type { ActionState, Monitor } from "./types";
import { MonitorForm } from "./monitor-form";

export function MonitorControls({ monitor }: { monitor: Monitor }) {
  const initialState: ActionState = {};
  const [pauseState, pauseAction, pausePending] = useActionState(
    setMonitorPausedAction.bind(null, monitor.id, !monitor.paused),
    initialState,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteMonitorAction.bind(null, monitor.id),
    initialState,
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Dialog>
        <DialogTrigger asChild>
          <Button type="button" variant="outline">
            Edit
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Edit monitor</DialogTitle>
            <DialogDescription>
              Update the check configuration.
            </DialogDescription>
          </DialogHeader>
          <MonitorForm monitor={monitor} />
        </DialogContent>
      </Dialog>

      <form action={pauseAction}>
        <Button type="submit" variant="outline" disabled={pausePending}>
          {pausePending ? "Saving…" : monitor.paused ? "Resume" : "Pause"}
        </Button>
      </form>

      <form
        action={deleteAction}
        onSubmit={(event) => {
          if (!window.confirm(`Delete “${monitor.name}” and its history?`)) {
            event.preventDefault();
          }
        }}
      >
        <Button type="submit" variant="destructive" disabled={deletePending}>
          {deletePending ? "Deleting…" : "Delete"}
        </Button>
      </form>

      {(pauseState.message || deleteState.message) && (
        <Alert variant="destructive" className="basis-full">
          <AlertDescription>
            {pauseState.message || deleteState.message}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
